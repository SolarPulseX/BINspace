import { useEffect, useMemo, useRef, useState } from 'react';
import { store } from '../store';
import { colorOf, fmtDuration, fmtSize, fmtViews, timeAgo } from '../utils';
import { IconDownload, IconEdit, IconLink, IconTrash, IconBack, Logo } from '../icons';
import { Thumb, shareUrl } from './VideoCard';
import { useToast } from './Toast';

const viewed = new Set();

export default function WatchPage({ video, loading, videos, categories, onEdit, onDelete }) {
  const toast = useToast();
  const [filter, setFilter] = useState('same');
  const [autoNext, setAutoNext] = useState(() => localStorage.getItem('vh-autonext') !== '0');
  const [expanded, setExpanded] = useState(false);
  const playerRef = useRef();

  useEffect(() => localStorage.setItem('vh-autonext', autoNext ? '1' : '0'), [autoNext]);
  useEffect(() => {
    if (video && !viewed.has(video.id)) {
      viewed.add(video.id);
      store.incrementViews(video.id).catch(() => {});
    }
  }, [video?.id]);

  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const category = video ? catMap[video.category_id] : null;

  const upNext = useMemo(() => {
    if (!video) return [];
    const others = videos.filter((v) => v.id !== video.id);
    const same = others.filter(
      (v) => (v.category_id || null) === (video.category_id || null) || (!catMap[v.category_id] && !category)
    );
    if (filter === 'same') return same;
    return others;
  }, [videos, video, filter, catMap, category]);

  if (!video)
    return (
      <div className="empty-card">
        {loading ? (
          <div className="spinner" />
        ) : (
          <>
            <div className="empty-logo-wrap">
              <Logo size={64} />
            </div>
            <h2>视频不存在或已被删除</h2>
            <p className="muted">该素材可能已被移除，请返回素材库查看其他内容。</p>
            <a className="btn accent" href="#/">
              <IconBack width="16" height="16" /> 返回全部视频
            </a>
          </>
        )}
      </div>
    );

  const catName = category?.name || '未分类';
  const onEnded = () => {
    if (autoNext && upNext[0]) location.hash = `#/watch/${upNext[0].id}`;
  };

  return (
    <div className="watch">
      <div className="watch-main">
        <div className="player-shell">
          <video
            ref={playerRef}
            src={video.video_url}
            poster={video.thumb_url || undefined}
            controls
            autoPlay
            playsInline
            onEnded={onEnded}
          />
        </div>

        <h1 className="watch-title">{video.title}</h1>

        <div className="watch-bar">
          <a className="channel" href={`#/c/${category?.id || 'none'}`}>
            <span className="avatar lg" style={{ '--dot': colorOf(catName) }}>
              {catName.slice(0, 1)}
            </span>
            <div>
              <b>{catName}</b>
              <small className="muted">查看同分类全部素材</small>
            </div>
          </a>

          <div className="watch-actions">
            <button
              className="pill"
              onClick={() => navigator.clipboard.writeText(shareUrl(video.id)).then(() => toast('分享链接已复制'))}
            >
              <IconLink width="16" height="16" /> 分享
            </button>
            <a className="pill" href={video.video_url} download={video.title} target="_blank" rel="noreferrer">
              <IconDownload width="16" height="16" /> 下载
            </a>
            <button className="pill" onClick={() => onEdit(video)}>
              <IconEdit width="16" height="16" /> 编辑
            </button>
            <button className="pill danger" onClick={() => onDelete(video)}>
              <IconTrash width="16" height="16" /> 删除
            </button>
          </div>
        </div>

        <div className={`desc ${expanded ? 'open' : ''}`} onClick={() => !expanded && setExpanded(true)}>
          <div className="desc-head">
            <b>{fmtViews(video.views)}</b>
            <span>·</span>
            <b>{timeAgo(video.created_at)}</b>
            <span className="tag">#{catName}</span>
            <button
              type="button"
              className="desc-toggle"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((x) => !x);
              }}
            >
              {expanded ? '收起参数' : '展开详情'}
            </button>
          </div>
          <p className="desc-text">{video.description || '暂无素材描述，点击上方「编辑」补充说明。'}</p>
          <div className="specs">
            <div>
              <span>时长</span>
              <strong>{fmtDuration(video.duration) || '-'}</strong>
            </div>
            <div>
              <span>分辨率</span>
              <strong>{video.width ? `${video.width} × ${video.height}` : '-'}</strong>
            </div>
            <div>
              <span>文件大小</span>
              <strong>{fmtSize(video.size)}</strong>
            </div>
            <div>
              <span>上传时间</span>
              <strong>{new Date(video.created_at).toLocaleString('zh-CN')}</strong>
            </div>
          </div>
        </div>
      </div>

      <aside className="watch-side">
        <div className="side-head">
          <div className="segmented" role="tablist">
            <button className={filter === 'same' ? 'active' : ''} onClick={() => setFilter('same')}>
              同分类 · {catName}
            </button>
            <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
              全部
            </button>
          </div>
          <label className="toggle" title="播放结束后自动播放下一个">
            <span>连播</span>
            <input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} />
            <i />
          </label>
        </div>

        {upNext.length === 0 && <p className="muted pad">该分类下暂无其他视频</p>}
        <div className="side-list">
          {upNext.map((v) => (
            <a key={v.id} className="side-item" href={`#/watch/${v.id}`}>
              <Thumb v={v} />
              <div className="side-text">
                <h4 title={v.title}>{v.title}</h4>
                <div className="sub">{catMap[v.category_id]?.name || '未分类'}</div>
                <div className="sub">
                  {fmtViews(v.views)} · {timeAgo(v.created_at)}
                </div>
              </div>
            </a>
          ))}
        </div>
      </aside>
    </div>
  );
}
