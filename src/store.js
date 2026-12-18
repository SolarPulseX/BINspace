// 数据层：优先使用 Supabase；其次使用内置共享服务（公网访客共享 + SSE 实时同步）；
// 仅在纯静态预览时降级为浏览器本地 IndexedDB 模式。
import { createClient } from '@supabase/supabase-js';

const SB_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const BUCKET = 'videos';

const isSupabase = Boolean(SB_URL && SB_KEY);
const isServer = Boolean(typeof window !== 'undefined' && window.__VH_SERVER__);
export const isCloud = isSupabase || isServer;
export const MAX_UPLOAD_MB = Number(
  import.meta.env.VITE_MAX_UPLOAD_MB ||
    (isServer ? window.__VH_MAX_MB__ || 500 : isSupabase ? 50 : 2048)
);

const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

const extOf = (name = '') => {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return m ? m[1].toLowerCase() : 'mp4';
};

/* ----------------------------- Cloud (Supabase) ----------------------------- */
function createCloudStore() {
  const sb = createClient(SB_URL, SB_KEY, { realtime: { params: { eventsPerSecond: 5 } } });
  const publicUrl = (path) => (path ? `${SB_URL}/storage/v1/object/public/${BUCKET}/${encodeURI(path)}` : null);

  const mapVideo = (v) => ({ ...v, video_url: publicUrl(v.video_path), thumb_url: publicUrl(v.thumb_path) });

  // 用 XHR 直传 Storage，以便拿到上传进度
  function xhrUpload(path, blob, contentType, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${SB_URL}/storage/v1/object/${BUCKET}/${encodeURI(path)}`);
      xhr.setRequestHeader('apikey', SB_KEY);
      if (SB_KEY.split('.').length === 3) {
        xhr.setRequestHeader('Authorization', `Bearer ${SB_KEY}`);
      }
      xhr.setRequestHeader('Content-Type', contentType || 'application/octet-stream');
      xhr.setRequestHeader('x-upsert', 'false');
      xhr.setRequestHeader('cache-control', 'max-age=31536000');
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) return resolve();
        let msg = `上传失败 (${xhr.status})`;
        try {
          const j = JSON.parse(xhr.responseText);
          msg = j.message || j.error || msg;
          if (/exceeded|too large|payload/i.test(msg)) msg = `文件超过云存储单文件大小限制：${msg}`;
        } catch {}
        reject(new Error(msg));
      };
      xhr.onerror = () => reject(new Error('网络错误，上传失败'));
      xhr.send(blob);
    });
  }

  const check = ({ data, error }) => {
    if (error) throw new Error(error.message);
    return data;
  };

  return {
    async listCategories() {
      return check(await sb.from('categories').select('*').order('created_at', { ascending: true }));
    },
    async listVideos() {
      const rows = check(await sb.from('videos').select('*').order('created_at', { ascending: false }));
      return rows.map(mapVideo);
    },
    async addCategory(name) {
      return check(await sb.from('categories').insert({ name }).select().single());
    },
    async renameCategory(id, name) {
      check(await sb.from('categories').update({ name }).eq('id', id));
    },
    async deleteCategory(id) {
      check(await sb.from('videos').update({ category_id: null }).eq('category_id', id));
      check(await sb.from('categories').delete().eq('id', id));
    },
    async uploadVideo(meta, onProgress) {
      const { file, thumbBlob, ...rest } = meta;
      const id = uid();
      const videoPath = `v/${id}.${extOf(file.name)}`;
      const thumbPath = thumbBlob ? `t/${id}.jpg` : null;
      await xhrUpload(videoPath, file, file.type || 'video/mp4', (p) => onProgress?.(p * 0.97));
      if (thumbBlob) {
        try {
          await xhrUpload(thumbPath, thumbBlob, 'image/jpeg');
        } catch {}
      }
      onProgress?.(1);
      const row = check(
        await sb
          .from('videos')
          .insert({ ...rest, id, video_path: videoPath, thumb_path: thumbPath, size: file.size })
          .select()
          .single()
      );
      return mapVideo(row);
    },
    async updateVideo(id, patch) {
      check(await sb.from('videos').update(patch).eq('id', id));
    },
    async deleteVideo(v) {
      check(await sb.from('videos').delete().eq('id', v.id));
      const paths = [v.video_path, v.thumb_path].filter(Boolean);
      if (paths.length) await sb.storage.from(BUCKET).remove(paths);
    },
    async incrementViews(id) {
      await sb.rpc('increment_views', { vid: id });
    },
    subscribe(onChange) {
      const ch = sb
        .channel('video-hub-db')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'videos' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, onChange)
        .subscribe();
      const poll = setInterval(() => {
        if (document.visibilityState === 'visible') onChange();
      }, 15000);
      return () => {
        clearInterval(poll);
        sb.removeChannel(ch);
      };
    },
  };
}

/* ------------------------- Local (IndexedDB fallback) ------------------------ */
function createLocalStore() {
  const DB = 'video-hub';
  let dbp;
  const db = () =>
    (dbp ||= new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('categories', { keyPath: 'id' });
        d.createObjectStore('videos', { keyPath: 'id' });
        d.createObjectStore('blobs');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  const tx = async (store, mode, fn) => {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const s = t.objectStore(store);
      const req = fn(s);
      t.oncomplete = () => res(req?.result);
      t.onerror = () => rej(t.error);
    });
  };
  const all = (store) => tx(store, 'readonly', (s) => s.getAll());
  const put = (store, val, key) => tx(store, 'readwrite', (s) => s.put(val, key));
  const del = (store, key) => tx(store, 'readwrite', (s) => s.delete(key));
  const get = (store, key) => tx(store, 'readonly', (s) => s.get(key));

  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('video-hub') : null;
  const listeners = new Set();
  const notify = () => {
    bc?.postMessage('change');
    listeners.forEach((f) => f());
  };
  if (bc) bc.onmessage = () => listeners.forEach((f) => f());

  const urlCache = new Map();
  const blobUrl = async (key) => {
    if (!key) return null;
    if (urlCache.has(key)) return urlCache.get(key);
    const b = await get('blobs', key);
    if (!b) return null;
    const u = URL.createObjectURL(b);
    urlCache.set(key, u);
    return u;
  };

  let seeded = false;
  return {
    async listCategories() {
      let cats = await all('categories');
      if (!cats.length && !seeded && !localStorage.getItem('vh-seeded')) {
        seeded = true;
        localStorage.setItem('vh-seeded', '1');
        const names = ['风景', '城市', '人物', '自然', '科技', '动画'];
        for (let i = 0; i < names.length; i++)
          await put('categories', { id: uid(), name: names[i], created_at: new Date(Date.now() + i).toISOString() });
        cats = await all('categories');
      }
      return cats.sort((a, b) => a.created_at.localeCompare(b.created_at));
    },
    async listVideos() {
      const vids = await all('videos');
      const out = await Promise.all(
        vids.map(async (v) => ({ ...v, video_url: await blobUrl(v.video_path), thumb_url: await blobUrl(v.thumb_path) }))
      );
      return out.sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async addCategory(name) {
      const cats = await all('categories');
      if (cats.some((c) => c.name === name)) throw new Error('分类已存在');
      const c = { id: uid(), name, created_at: new Date().toISOString() };
      await put('categories', c);
      notify();
      return c;
    },
    async renameCategory(id, name) {
      const c = await get('categories', id);
      await put('categories', { ...c, name });
      notify();
    },
    async deleteCategory(id) {
      for (const v of await all('videos')) if (v.category_id === id) await put('videos', { ...v, category_id: null });
      await del('categories', id);
      notify();
    },
    async uploadVideo(meta, onProgress) {
      const { file, thumbBlob, ...rest } = meta;
      const id = uid();
      onProgress?.(0.3);
      await put('blobs', file, `v/${id}`);
      if (thumbBlob) await put('blobs', thumbBlob, `t/${id}`);
      const row = {
        ...rest,
        id,
        video_path: `v/${id}`,
        thumb_path: thumbBlob ? `t/${id}` : null,
        size: file.size,
        views: 0,
        created_at: new Date().toISOString(),
      };
      await put('videos', row);
      onProgress?.(1);
      notify();
      return row;
    },
    async updateVideo(id, patch) {
      const v = await get('videos', id);
      await put('videos', { ...v, ...patch });
      notify();
    },
    async deleteVideo(v) {
      await del('videos', v.id);
      await del('blobs', v.video_path);
      if (v.thumb_path) await del('blobs', v.thumb_path);
      notify();
    },
    async incrementViews(id) {
      const v = await get('videos', id);
      if (v) await put('videos', { ...v, views: (v.views || 0) + 1 });
      notify();
    },
    subscribe(onChange) {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
  };
}

/* ---------------------- Shared Server (Self-hosted API) ---------------------- */
function createServerStore() {
  const CHUNK_SIZE = 8 * 1024 * 1024; // 8MB 分片，兼容大视频公网传输

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      ...opts,
      headers: {
        ...(opts.body && typeof opts.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
        ...(opts.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `请求失败 (${res.status})`);
    return data;
  }

  function postChunk(uploadId, blob, onChunkProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/upload/chunk?id=${encodeURIComponent(uploadId)}`);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.upload.onprogress = (e) => e.lengthComputable && onChunkProgress?.(e.loaded);
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) return resolve();
        let msg = `上传失败 (${xhr.status})`;
        try {
          msg = JSON.parse(xhr.responseText).error || msg;
        } catch {}
        reject(new Error(msg));
      };
      xhr.onerror = () => reject(new Error('网络错误，上传失败'));
      xhr.send(blob);
    });
  }

  async function uploadBlob(blob, kind, ext, onProgress) {
    const { uploadId, path } = await api('/api/upload/init', {
      method: 'POST',
      body: JSON.stringify({ kind, ext, size: blob.size }),
    });
    const total = Math.max(blob.size, 1);
    let offset = 0;
    while (offset < blob.size) {
      const slice = blob.slice(offset, offset + CHUNK_SIZE);
      const base = offset;
      await postChunk(uploadId, slice, (loaded) => onProgress?.(Math.min(1, (base + loaded) / total)));
      offset += slice.size;
      onProgress?.(Math.min(1, offset / total));
    }
    return path;
  }

  return {
    listCategories: () => api('/api/categories'),
    listVideos: () => api('/api/videos'),
    addCategory: (name) => api('/api/categories', { method: 'POST', body: JSON.stringify({ name }) }),
    renameCategory: (id, name) => api(`/api/categories/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
    deleteCategory: (id) => api(`/api/categories/${id}`, { method: 'DELETE' }),
    async uploadVideo(meta, onProgress) {
      const { file, thumbBlob, ...rest } = meta;
      const videoPath = await uploadBlob(file, 'video', extOf(file.name), (p) => onProgress?.(p * 0.96));
      let thumbPath = null;
      if (thumbBlob) {
        try {
          thumbPath = await uploadBlob(thumbBlob, 'thumb', 'jpg');
        } catch {}
      }
      onProgress?.(1);
      return api('/api/videos', {
        method: 'POST',
        body: JSON.stringify({ ...rest, video_path: videoPath, thumb_path: thumbPath }),
      });
    },
    updateVideo: (id, patch) => api(`/api/videos/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
    deleteVideo: (v) => api(`/api/videos/${v.id}`, { method: 'DELETE' }),
    incrementViews: (id) => api(`/api/videos/${id}/view`, { method: 'POST' }),
    subscribe(onChange) {
      if (typeof EventSource === 'undefined') return () => {};
      const es = new EventSource('/api/events');
      es.onmessage = () => onChange();
      return () => es.close();
    },
  };
}

export const store = isSupabase ? createCloudStore() : isServer ? createServerStore() : createLocalStore();
