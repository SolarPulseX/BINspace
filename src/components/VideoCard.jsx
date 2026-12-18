import { useEffect, useRef, useState } from 'react';
import { IconMore, IconEdit, IconTrash, IconDownload, IconLink, IconPlay, IconImage } from '../icons';
import { colorOf, extLabel, fmtDuration, fmtViews, timeAgo } from '../utils';
import { useToast } from './Toast';

export function shareUrl(id) {
  return `${location.origin}${location.pathname}#/watch/${id}`;
}

export function Thumb({ v, hoverPlay = true }) {
  const isImg = v.media_type === 'image';
  const [hover, setHover] = useState(false);
  const [playing, setPlaying] = useState(false);
  const timer = useRef();
  const vidRef = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const enter = () => {
    if (isImg || !hoverPlay) return;
    timer.current = setTimeout(() => setHover(true), 380);
  };
  const leave = () => {
    clearTimeout(timer.current);
    setHover(false);
    setPlaying(false);
  };
  const progress = () => {
    const el = vidRef.current;
    if (el?.duration) el.parentElement.style.setProperty('--p', `${(el.currentTime / el.duration) * 100}%`);
  };

  const imgBadge = isImg ? (v.width && v.height ? `${v.width}×${v.height}` : extLabel(v.video_path)) : '';

  return (
    <div className={`thumb ${isImg ? 'is-image' : ''}`} onMouseEnter={enter} onMouseLeave={leave}>
      {v.thumb_url ? (
        <img src={v.thumb_url} alt="" loading="lazy" />
      ) : (
        <div className="thumb-fallback" style={{ '--c': colorOf(v.title) }}>
          {isImg ? <IconImage width="38" height="38" /> : <IconPlay width="40" height="40" />}
        </div>
      )}
      {!isImg && hover && v.video_url && (
        <video
          ref={vidRef}
          className={`preview ${playing ? 'on' : ''}`}
          src={v.video_url}
          muted
          autoPlay
          loop
          playsInline
          onPlaying={() => setPlaying(true)}
          onTimeUpdate={progress}
        />
      )}
      {!isImg && playing && (
        <div className="preview-track">
          <div className="preview-bar" />
        </div>
      )}
      {!isImg && v.duration > 0 && <span className="duration">{fmtDuration(v.duration)}</span>}
      {isImg && imgBadge && <span className="duration">{imgBadge}</span>}
    </div>
  );
}

export function VideoMenu({ v, onEdit, onDelete, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const ref = useRef();
  const isImg = v.media_type === 'image';

  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const act = (fn) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(false);
    fn();
  };

  return (
    <div
      className="menu-wrap"
      ref={ref}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <button className="icon-btn sm more" onClick={() => setOpen((o) => !o)} title="更多操作" aria-label="更多操作">
        <IconMore width="18" height="18" />
      </button>
      {open && (
        <div className={`menu ${align}`}>
          <button onClick={act(() => navigator.clipboard.writeText(shareUrl(v.id)).then(() => toast('分享链接已复制')))}>
            <IconLink width="16" height="16" /> 复制分享链接
          </button>
          <a
            href={v.video_url}
            download={v.title}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          >
            <IconDownload width="16" height="16" /> {isImg ? '下载原图' : '下载原视频'}
          </a>
          <button onClick={act(() => onEdit(v))}>
            <IconEdit width="16" height="16" /> 编辑信息 / 分类
          </button>
          <div className="menu-sep" />
          <button className="danger" onClick={act(() => onDelete(v))}>
            <IconTrash width="16" height="16" /> 删除素材
          </button>
        </div>
      )}
    </div>
  );
}

export default function VideoCard({ v, category, onEdit, onDelete }) {
  const isImg = v.media_type === 'image';
  const catName = category?.name || '未分类';
  const base = isImg ? '#/images' : '#/videos';
  return (
    <a className="card" href={`#/watch/${v.id}`}>
      <Thumb v={v} />
      <div className="card-meta">
        <span className="avatar" style={{ '--dot': colorOf(catName) }}>
          {catName.slice(0, 1)}
        </span>
        <div className="card-text">
          <h3 title={v.title}>{v.title}</h3>
          <div className="card-foot">
            <span
              className="cat-pill"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                location.hash = `${base}/${category?.id || 'none'}`;
              }}
            >
              {catName}
            </span>
            <span className="sub">
              {fmtViews(v.views, v.media_type)} · {timeAgo(v.created_at)}
            </span>
          </div>
        </div>
        <VideoMenu v={v} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </a>
  );
}
