import { useEffect, useRef, useState } from 'react';
import { store, MAX_UPLOAD_MB, isCloud } from '../store';
import { probeVideo, stripExt, fmtSize, fmtDuration } from '../utils';
import { IconClose, IconUpload, IconPlay } from '../icons';
import { useToast } from './Toast';
import CategorySelect from './CategorySelect';

let seq = 0;

export default function UploadModal({ initialFiles, categories, defaultCat, onAddCategory, onClose, onUploaded }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [catId, setCatId] = useState(() => (defaultCat && categories.some((c) => c.id === defaultCat) ? defaultCat : ''));
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef();
  const added = useRef(new Set());

  const patch = (key, p) => setItems((l) => l.map((it) => (it.key === key ? { ...it, ...p } : it)));

  const addFiles = (files) => {
    for (const file of files) {
      if (added.current.has(file)) continue;
      added.current.add(file);
      const key = ++seq;
      const tooBig = file.size > MAX_UPLOAD_MB * 1024 * 1024;
      setItems((l) => [
        ...l,
        {
          key,
          file,
          title: stripExt(file.name),
          status: tooBig ? 'error' : 'probing',
          error: tooBig ? `超过单文件 ${MAX_UPLOAD_MB}MB 上限` : '',
          progress: 0,
        },
      ]);
      if (!tooBig)
        probeVideo(file).then((meta) =>
          patch(key, { meta, thumb: meta.thumbBlob ? URL.createObjectURL(meta.thumbBlob) : null, status: 'ready' })
        );
    }
  };

  useEffect(() => {
    addFiles(initialFiles || []);
  }, [initialFiles]);

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [busy, onClose]);

  const ready = items.filter((i) => i.status === 'ready');
  const allDone = items.length > 0 && items.every((i) => i.status === 'done' || i.status === 'error');

  const start = async () => {
    if (!ready.length) return;
    setBusy(true);
    let ok = 0;
    for (const it of ready) {
      patch(it.key, { status: 'uploading', progress: 0 });
      try {
        await store.uploadVideo(
          {
            file: it.file,
            thumbBlob: it.meta?.thumbBlob,
            title: it.title.trim() || stripExt(it.file.name),
            description: desc.trim(),
            category_id: catId || null,
            duration: it.meta?.duration || 0,
            width: it.meta?.width || null,
            height: it.meta?.height || null,
          },
          (p) => patch(it.key, { progress: p })
        );
        patch(it.key, { status: 'done', progress: 1 });
        ok++;
        onUploaded?.();
      } catch (e) {
        patch(it.key, { status: 'error', error: e.message });
      }
    }
    setBusy(false);
    if (ok) toast(`成功上传 ${ok} 个视频`);
  };

  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal upload-modal" role="dialog" aria-modal="true">
        <div className="modal-head">
          <h2>上传视频</h2>
          <button className="icon-btn" onClick={onClose} disabled={busy}>
            <IconClose />
          </button>
        </div>

        <div className="modal-body">
          <div
            className="dropzone"
            onClick={() => inputRef.current.click()}
            onDragOver={(e) => e.preventDefault()}
          >
            <div className="dz-icon"><IconUpload /></div>
            <b>点击选择或拖拽视频文件到此处</b>
            <span className="muted">支持 MP4 / WebM / MOV 等，可多选 · 单个文件不超过 {MAX_UPLOAD_MB}MB</span>
            <input
              ref={inputRef}
              type="file"
              accept="video/*,.mkv,.mov,.m4v"
              multiple
              hidden
              onChange={(e) => {
                addFiles([...e.target.files]);
                e.target.value = '';
              }}
            />
          </div>

          {items.length > 0 && (
            <>
              <div className="form-row">
                <label>
                  分类
                  <CategorySelect value={catId} onChange={setCatId} categories={categories} onAddCategory={onAddCategory} disabled={busy} />
                </label>
                <label className="grow">
                  描述（可选，应用到本次所有视频）
                  <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="例如：4K 航拍，适合片头" disabled={busy} />
                </label>
              </div>

              <ul className="up-list">
                {items.map((it) => (
                  <li key={it.key} className={`up-item ${it.status}`}>
                    <div className="up-thumb">
                      {it.thumb ? <img src={it.thumb} alt="" /> : <IconPlay />}
                      {it.meta?.duration > 0 && <span className="duration">{fmtDuration(it.meta.duration)}</span>}
                    </div>
                    <div className="up-info">
                      <input
                        value={it.title}
                        onChange={(e) => patch(it.key, { title: e.target.value })}
                        disabled={busy || it.status === 'done'}
                        placeholder="视频标题"
                      />
                      <div className="up-sub">
                        <span>{fmtSize(it.file.size)}</span>
                        {it.meta?.width ? <span>{it.meta.width}×{it.meta.height}</span> : null}
                        <span className={`st ${it.status}`}>
                          {{ probing: '解析中…', ready: '待上传', uploading: `上传中 ${Math.round(it.progress * 100)}%`, done: '✓ 已完成', error: it.error }[it.status]}
                        </span>
                      </div>
                      {(it.status === 'uploading' || it.status === 'done') && (
                        <div className="progress"><i style={{ width: `${it.progress * 100}%` }} /></div>
                      )}
                    </div>
                    {!busy && it.status !== 'done' && (
                      <button className="icon-btn sm" title="移除" onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))}>
                        <IconClose />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {!isCloud && (
            <p className="hint">当前为本地模式：视频仅保存在本浏览器中。配置 Supabase 后即可云端共享。</p>
          )}
        </div>

        <div className="modal-foot">
          <span className="muted">{items.length ? `共 ${items.length} 个文件` : ''}</span>
          {allDone ? (
            <button className="btn primary" onClick={onClose}>完成</button>
          ) : (
            <button className="btn primary" disabled={busy || !ready.length} onClick={start}>
              {busy ? '上传中…' : ready.length ? `上传 ${ready.length} 个视频` : '上传视频'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
