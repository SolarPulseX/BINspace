import { useEffect, useMemo, useRef, useState } from 'react';
import { store, MAX_UPLOAD_MB, isCloud } from '../store';
import { probeMedia, isImageFile, stripExt, fmtSize, fmtDuration } from '../utils';
import { IconClose, IconUpload, IconPlay, IconImage } from '../icons';
import { useToast } from './Toast';
import CategorySelect from './CategorySelect';

let seq = 0;

export default function UploadModal({
  initialFiles,
  initialKind = 'video',
  categories,
  defaultCat,
  onAddCategory,
  onClose,
  onUploaded,
}) {
  const toast = useToast();
  const inferredKind = useMemo(() => {
    if (initialFiles?.length) return isImageFile(initialFiles[0]) ? 'image' : 'video';
    return initialKind === 'image' ? 'image' : 'video';
  }, [initialFiles, initialKind]);

  const [kind, setKind] = useState(inferredKind);
  const [items, setItems] = useState([]);
  const kindCats = useMemo(() => categories.filter((c) => c.kind === kind), [categories, kind]);
  const [catId, setCatId] = useState(() =>
    defaultCat && categories.some((c) => c.id === defaultCat && c.kind === inferredKind) ? defaultCat : ''
  );
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef();
  const added = useRef(new Set());

  const isImg = kind === 'image';
  const noun = isImg ? '图片' : '视频';

  // 切换视频/图片大类时，若已选分类不属于新大类则重置为未分类
  useEffect(() => {
    if (catId && !kindCats.some((c) => c.id === catId)) setCatId('');
  }, [kind, kindCats, catId]);

  const patch = (key, p) => setItems((l) => l.map((it) => (it.key === key ? { ...it, ...p } : it)));

  const addFiles = (files) => {
    for (const file of files) {
      if (added.current.has(file)) continue;
      added.current.add(file);
      const key = ++seq;
      const fileKind = isImageFile(file) ? 'image' : 'video';
      const tooBig = file.size > MAX_UPLOAD_MB * 1024 * 1024;
      setItems((l) => [
        ...l,
        {
          key,
          file,
          mediaType: fileKind,
          title: stripExt(file.name),
          status: tooBig ? 'error' : 'probing',
          error: tooBig ? `超过单文件 ${MAX_UPLOAD_MB}MB 上限` : '',
          progress: 0,
        },
      ]);
      if (!tooBig) {
        probeMedia(file).then((meta) => {
          const thumb = meta.thumbBlob
            ? URL.createObjectURL(meta.thumbBlob)
            : fileKind === 'image'
            ? URL.createObjectURL(file)
            : null;
          patch(key, { meta, thumb, status: 'ready' });
        });
      }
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
      const effectiveCat = it.mediaType === kind ? catId || null : null;
      try {
        await store.uploadVideo(
          {
            file: it.file,
            thumbBlob: it.meta?.thumbBlob,
            media_type: it.mediaType,
            title: it.title.trim() || stripExt(it.file.name),
            description: desc.trim(),
            category_id: effectiveCat,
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
    if (ok) toast(`成功上传 ${ok} 个素材`);
  };

  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="modal upload-modal" role="dialog" aria-modal="true" aria-label="上传素材">
        <div className="modal-head">
          <h2>上传素材</h2>
          <div className="segmented" role="tablist">
            <button
              type="button"
              className={!isImg ? 'active' : ''}
              disabled={busy}
              onClick={() => setKind('video')}
            >
              视频类
            </button>
            <button
              type="button"
              className={isImg ? 'active' : ''}
              disabled={busy}
              onClick={() => setKind('image')}
            >
              图片类
            </button>
          </div>
          <button className="icon-btn" onClick={onClose} disabled={busy} aria-label="关闭">
            <IconClose />
          </button>
        </div>

        <div className="modal-body">
          <div className="dropzone" onClick={() => inputRef.current.click()} onDragOver={(e) => e.preventDefault()}>
            <div className="dz-icon">
              <IconUpload />
            </div>
            <b>点击选择或拖拽{noun}文件到此处</b>
            <span className="muted">
              {isImg
                ? `支持 PNG / JPG / WebP / GIF / SVG，可多选 · 单文件不超过 ${MAX_UPLOAD_MB}MB`
                : `支持 MP4 / WebM / MOV 等，可多选 · 单文件不超过 ${MAX_UPLOAD_MB}MB`}
            </span>
            <input
              ref={inputRef}
              type="file"
              accept={isImg ? 'image/*' : 'video/*,.mkv,.mov,.m4v'}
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
                  {noun}分类
                  <CategorySelect
                    value={catId}
                    onChange={setCatId}
                    categories={kindCats}
                    onAddCategory={(name) => onAddCategory(name, kind)}
                    disabled={busy}
                  />
                </label>
                <label className="grow">
                  描述（可选，应用到本次所有素材）
                  <input
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder={isImg ? '例如：透明背景 Logo、4K 壁纸' : '例如：4K 航拍，适合片头'}
                    disabled={busy}
                  />
                </label>
              </div>

              <ul className="up-list">
                {items.map((it) => (
                  <li key={it.key} className={`up-item ${it.status}`}>
                    <div className="up-thumb">
                      {it.thumb ? (
                        <img src={it.thumb} alt="" />
                      ) : it.mediaType === 'image' ? (
                        <IconImage />
                      ) : (
                        <IconPlay />
                      )}
                      {it.mediaType === 'video' && it.meta?.duration > 0 && (
                        <span className="duration">{fmtDuration(it.meta.duration)}</span>
                      )}
                      {it.mediaType === 'image' && <span className="duration">图片</span>}
                    </div>
                    <div className="up-info">
                      <input
                        value={it.title}
                        onChange={(e) => patch(it.key, { title: e.target.value })}
                        disabled={busy || it.status === 'done'}
                        placeholder="素材标题"
                      />
                      <div className="up-sub">
                        <span>{fmtSize(it.file.size)}</span>
                        {it.meta?.width ? (
                          <span>
                            {it.meta.width}×{it.meta.height}
                          </span>
                        ) : null}
                        <span className={`st ${it.status}`}>
                          {
                            {
                              probing: '解析中…',
                              ready: '待上传',
                              uploading: `上传中 ${Math.round(it.progress * 100)}%`,
                              done: '✓ 已完成',
                              error: it.error,
                            }[it.status]
                          }
                        </span>
                      </div>
                      {(it.status === 'uploading' || it.status === 'done') && (
                        <div className="progress">
                          <i style={{ width: `${it.progress * 100}%` }} />
                        </div>
                      )}
                    </div>
                    {!busy && it.status !== 'done' && (
                      <button
                        className="icon-btn sm"
                        title="移除"
                        onClick={() => setItems((l) => l.filter((x) => x.key !== it.key))}
                      >
                        <IconClose />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
          {!isCloud && <p className="hint">当前为浏览器本地模式：素材保存在本机浏览器。</p>}
        </div>

        <div className="modal-foot">
          <span className="muted">{items.length ? `共 ${items.length} 个文件` : ''}</span>
          {allDone ? (
            <button className="btn accent" onClick={onClose}>
              完成
            </button>
          ) : (
            <button className="btn accent" disabled={busy || !ready.length} onClick={start}>
              {busy ? '上传中…' : ready.length ? `上传 ${ready.length} 个${noun}` : `上传${noun}`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
