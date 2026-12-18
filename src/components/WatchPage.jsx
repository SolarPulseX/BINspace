import { useEffect, useMemo, useRef, useState } from 'react';
import { store } from '../store';
import { colorOf, fmtDuration, fmtSize, fmtViews, timeAgo } from '../utils';
import { IconDownload, IconEdit, IconLink, IconTrash, IconBack } from '../icons';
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
    const same = others.filter((v) => (v.category_id || null) === (video.category_id || null) || (!catMap[v.category_id] && !category));
    if (filter === 'same') return same;
    return others;
  }, [videos, video, filter, catMap, category]);

  if (!video)
    return (
      <div className="empty">
        {loading ? <div className="spinner" /> : (
          <>
            <div className="empty-art">🔍</div>
            <h2>视频不存在或已被删除</h2>
            <a className="btn" href="#/"><IconBack /> 返回首页</a>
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
        <div className="player">
          <video ref={playerRef} src={video.video_url} poster={video.thumb_url || undefined} controls autoPlay playsInline onEnded={onEnded} />
        </div>
        <h1 className="watch-title">{video.title}</h1>
        <div className="watch-bar">
          <a className="channel" href={`#/c/${category?.id || 'none'}`}>
            <span className="avatar lg" style={{ background: colorOf(catName) }}>{catName.slice(0, 1)}</span>
            <div>
              <b>{catName}</b>
              <small className="muted">分类 · 点击查看全部</small>
            </div>
          </a>
          <div className="watch-actions">
            <button className="pill" onClick={() => navigator.clipboard.writeText(shareUrl(video.id)).then(() => toast('分享链接已复制'))}>
              <IconLink /> 分享
            </button>
            <a className="pill" href={video.video_url} download={video.title} target="_blank" rel="noreferrer">
              <IconDownload /> 下载
            </a>
            <button className="pill" onClick={() => onEdit(video)}>
              <IconEdit /> 编辑
            </button>
            <button className="pill danger" onClick={() => onDelete(video)}>
              <IconTrash /> 删除
            </button>
          </div>
        </div>
        <div className={`desc ${expanded ? 'open' : ''}`} onClick={() => setExpanded(true)}>
          <div className="desc-head">
            <b>{fmtViews(video.views)}</b>
            <b>{timeAgo(video.created_at)}</b>
            <span className="tag">#{catName}</span>
          </div>
          <p className="desc-text">{video.description || '暂无描述'}</p>
          <div className="specs">
            <div><span>时长</span>{fmtDuration(video.duration) || '-'}</div>
            <div><span>分辨率</span>{video.width ? `${video.width} × ${video.height}` : '-'}</div>
            <div><span>文件大小</span>{fmtSize(video.size)}</div>
            <div><span>上传时间</span>{new Date(video.created_at).toLocaleString('zh-CN')}</div>
          </div>
          {expanded && (
            <button className="link" onClick={(e) => { e.stopPropagation(); setExpanded(false); }}>收起</button>
          )}
        </div>
      </div>

      <aside className="watch-side">
        <div className="side-head">
          <div className="chips small">
            <button className={`chip ${filter === 'same' ? 'active' : ''}`} onClick={() => setFilter('same')}>
              同分类 · {catName}
            </button>
            <button className={`chip ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
              全部
            </button>
          </div>
          <label className="toggle" title="播放结束后自动播放下一个">
            自动播放
            <input type="checkbox" checked={autoNext} onChange={(e) => setAutoNext(e.target.checked)} />
            <i />
          </label>
        </div>
        {upNext.length === 0 && <p className="muted pad">该分类下没有其他视频</p>}
        {upNext.map((v) => (
          <a key={v.id} className="side-item" href={`#/watch/${v.id}`}>
            <Thumb v={v} />
            <div className="side-text">
              <h4 title={v.title}>{v.title}</h4>
              <div className="sub">{catMap[v.category_id]?.name || '未分类'}</div>
              <div className="sub">{fmtViews(v.views)} · {timeAgo(v.created_at)}</div>
            </div>
          </a>
        ))}
      </aside>
    </div>
  );
}
