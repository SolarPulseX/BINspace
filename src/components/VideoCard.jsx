import { useEffect, useRef, useState } from 'react';
import { IconMore, IconEdit, IconTrash, IconDownload, IconLink, IconPlay } from '../icons';
import { colorOf, fmtDuration, fmtViews, timeAgo } from '../utils';
import { useToast } from './Toast';

export function shareUrl(id) {
  return `${location.origin}${location.pathname}#/watch/${id}`;
}

export function Thumb({ v, hoverPlay = true }) {
  const [hover, setHover] = useState(false);
  const [playing, setPlaying] = useState(false);
  const timer = useRef();
  const vidRef = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const enter = () => {
    if (!hoverPlay) return;
    timer.current = setTimeout(() => setHover(true), 450);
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
  return (
    <div className="thumb" onMouseEnter={enter} onMouseLeave={leave}>
      {v.thumb_url ? (
        <img src={v.thumb_url} alt="" loading="lazy" />
      ) : (
        <div className="thumb-fallback" style={{ '--c': colorOf(v.title) }}>
          <IconPlay />
        </div>
      )}
      {hover && v.video_url && (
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
      {playing && <div className="preview-bar" />}
      {v.duration > 0 && <span className="duration">{fmtDuration(v.duration)}</span>}
    </div>
  );
}

export function VideoMenu({ v, onEdit, onDelete, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const ref = useRef();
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
    <div className="menu-wrap" ref={ref} onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <button className="icon-btn sm more" onClick={() => setOpen((o) => !o)} title="更多操作">
        <IconMore />
      </button>
      {open && (
        <div className={`menu ${align}`}>
          <button onClick={act(() => navigator.clipboard.writeText(shareUrl(v.id)).then(() => toast('链接已复制')))}>
            <IconLink /> 复制分享链接
          </button>
          <a href={v.video_url} download={v.title} target="_blank" rel="noreferrer" onClick={(e) => { e.stopPropagation(); setOpen(false); }}>
            <IconDownload /> 下载原视频
          </a>
          <button onClick={act(() => onEdit(v))}>
            <IconEdit /> 编辑信息 / 分类
          </button>
          <button className="danger" onClick={act(() => onDelete(v))}>
            <IconTrash /> 删除
          </button>
        </div>
      )}
    </div>
  );
}

export default function VideoCard({ v, category, onEdit, onDelete }) {
  const catName = category?.name || '未分类';
  return (
    <a className="card" href={`#/watch/${v.id}`}>
      <Thumb v={v} />
      <div className="card-meta">
        <span className="avatar" style={{ background: colorOf(catName) }}>{catName.slice(0, 1)}</span>
        <div className="card-text">
          <h3 title={v.title}>{v.title}</h3>
          <div className="sub">
            <span
              className="cat-link"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                location.hash = `#/c/${category?.id || 'none'}`;
              }}
            >
              {catName}
            </span>
          </div>
          <div className="sub">
            {fmtViews(v.views)} · {timeAgo(v.created_at)}
          </div>
        </div>
        <VideoMenu v={v} onEdit={onEdit} onDelete={onDelete} />
      </div>
    </a>
  );
}
