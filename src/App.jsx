import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { store, isCloud } from './store';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import HomePage from './components/HomePage';
import WatchPage from './components/WatchPage';
import UploadModal from './components/UploadModal';
import EditModal from './components/EditModal';
import { useToast } from './components/Toast';

function parseHash(h) {
  const p = h.replace(/^#\/?/, '').split('/').map((s) => decodeURIComponent(s));
  if (p[0] === 'watch' && p[1]) return { page: 'watch', id: p[1] };
  if (p[0] === 'c' && p[1]) return { page: 'home', cat: p[1] };
  return { page: 'home', cat: 'all' };
}

function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const f = () => setHash(location.hash);
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return useMemo(() => parseHash(hash), [hash]);
}

function useWide() {
  const [wide, setWide] = useState(() => window.innerWidth >= 1080);
  useEffect(() => {
    const f = () => setWide(window.innerWidth >= 1080);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return wide;
}

export default function App() {
  const toast = useToast();
  const route = useRoute();
  const wide = useWide();
  const [categories, setCategories] = useState([]);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [q, setQ] = useState('');
  const [railFull, setRailFull] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [upload, setUpload] = useState(null);
  const [editing, setEditing] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('vh-theme-v2') || 'light');
  const [lastCat, setLastCat] = useState('all');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('vh-theme-v2', theme);
  }, [theme]);

  const refresh = useCallback(async () => {
    try {
      const [c, v] = await Promise.all([store.listCategories(), store.listVideos()]);
      setCategories(c);
      setVideos(v);
      setLoadError('');
    } catch (e) {
      setLoadError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  // 初始加载 + 实时订阅 + 切回标签页自动同步
  useEffect(() => {
    refresh();
    let t;
    const debounced = () => {
      clearTimeout(t);
      t = setTimeout(refresh, 250);
    };
    const unsub = store.subscribe(debounced);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(t);
      unsub();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);

  useEffect(() => {
    if (route.page === 'home') setLastCat(route.cat);
    setDrawer(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [route.page, route.cat, route.id]);

  // 全局拖拽上传
  const dragDepth = useRef(0);
  useEffect(() => {
    const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
    const enter = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current++;
      setDragging(true);
    };
    const over = (e) => hasFiles(e) && e.preventDefault();
    const leave = (e) => {
      if (!hasFiles(e)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (!dragDepth.current) setDragging(false);
    };
    const drop = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const files = [...e.dataTransfer.files].filter(
        (f) => f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|m4v|ogv)$/i.test(f.name)
      );
      if (!files.length) return toast('请拖入视频文件', 'error');
      setUpload((u) => ({ files: [...(u?.files || []), ...files] }));
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [toast]);

  const counts = useMemo(() => {
    const m = { all: videos.length, none: 0 };
    for (const v of videos) {
      const k = v.category_id && categories.some((c) => c.id === v.category_id) ? v.category_id : 'none';
      m[k] = (m[k] || 0) + 1;
    }
    return m;
  }, [videos, categories]);

  const actions = {
    async addCategory(name) {
      name = name.trim();
      if (!name) return null;
      try {
        const c = await store.addCategory(name);
        toast(`已创建分类「${name}」`);
        refresh();
        return c;
      } catch (e) {
        toast(/duplicate|unique/i.test(e.message) ? '分类已存在' : e.message, 'error');
        return null;
      }
    },
    async renameCategory(id, name) {
      name = name.trim();
      if (!name) return;
      try {
        await store.renameCategory(id, name);
        refresh();
      } catch (e) {
        toast(e.message, 'error');
      }
    },
    async deleteCategory(c) {
      if (!confirm(`删除分类「${c.name}」？\n该分类下的视频不会被删除，将移至「未分类」。`)) return;
      try {
        await store.deleteCategory(c.id);
        if (route.cat === c.id) location.hash = '#/';
        toast('分类已删除');
        refresh();
      } catch (e) {
        toast(e.message, 'error');
      }
    },
    async deleteVideo(v) {
      if (!confirm(`确定删除视频「${v.title}」？此操作不可恢复。`)) return;
      try {
        await store.deleteVideo(v);
        if (route.page === 'watch' && route.id === v.id) {
          location.hash = lastCat === 'all' ? '#/' : `#/c/${lastCat}`;
        }
        toast('视频已删除');
        refresh();
      } catch (e) {
        toast(e.message, 'error');
      }
    },
    async saveVideo(id, patch) {
      try {
        await store.updateVideo(id, patch);
        toast('更改已保存');
        setEditing(null);
        refresh();
      } catch (e) {
        toast(e.message, 'error');
      }
    },
  };

  const isWatch = route.page === 'watch';
  const sidebarMode = isWatch || !wide ? 'drawer' : railFull ? 'full' : 'mini';
  const currentVideo = isWatch ? videos.find((v) => v.id === route.id) : null;
  const activeCat = isWatch ? currentVideo?.category_id || 'none' : route.cat;

  const onMenu = () => (sidebarMode === 'drawer' ? setDrawer((d) => !d) : setRailFull((f) => !f));
  const onSearch = (val, submit = false) => {
    setQ(val);
    if (submit && isWatch) location.hash = '#/';
  };

  return (
    <div className={`app sb-${sidebarMode}`}>
      <Header
        q={q}
        onSearch={onSearch}
        onMenu={onMenu}
        onUpload={() => setUpload({ files: [] })}
        theme={theme}
        onTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />
      <Sidebar
        mode={sidebarMode}
        open={drawer}
        onClose={() => setDrawer(false)}
        categories={categories}
        counts={counts}
        active={activeCat}
        actions={actions}
        isCloud={isCloud}
      />
      <main className="main">
        {loadError && (
          <div className="banner error">
            数据加载失败：{loadError}
            <button className="btn sm" onClick={refresh}>重试</button>
          </div>
        )}
        {isWatch ? (
          <WatchPage
            key={route.id}
            video={currentVideo}
            loading={loading}
            videos={videos}
            categories={categories}
            onEdit={setEditing}
            onDelete={actions.deleteVideo}
          />
        ) : (
          <HomePage
            loading={loading}
            videos={videos}
            categories={categories}
            counts={counts}
            cat={route.cat}
            q={q}
            clearSearch={() => setQ('')}
            onEdit={setEditing}
            onDelete={actions.deleteVideo}
            onUpload={() => setUpload({ files: [] })}
          />
        )}
      </main>

      {upload && (
        <UploadModal
          initialFiles={upload.files}
          categories={categories}
          defaultCat={isWatch ? currentVideo?.category_id : route.cat}
          onAddCategory={actions.addCategory}
          onClose={() => setUpload(null)}
          onUploaded={refresh}
        />
      )}
      {editing && (
        <EditModal
          video={editing}
          categories={categories}
          onAddCategory={actions.addCategory}
          onClose={() => setEditing(null)}
          onSave={actions.saveVideo}
        />
      )}
      {dragging && (
        <div className="drop-overlay">
          <div className="drop-box">
            <img src="./logo.png?v=2" alt="" width="56" height="56" className="drop-logo" />
            <strong>松开即可上传视频</strong>
            <span>支持 MP4、MOV、WebM 等多文件同时拖入</span>
          </div>
        </div>
      )}
    </div>
  );
}
