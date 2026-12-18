import { useMemo, useState } from 'react';
import VideoCard from './VideoCard';
import { IconUpload, Logo } from '../icons';
import { colorOf } from '../utils';

const VIDEO_SORTS = {
  new: ['最新上传', (a, b) => b.created_at.localeCompare(a.created_at)],
  old: ['最早上传', (a, b) => a.created_at.localeCompare(b.created_at)],
  views: ['最多播放', (a, b) => (b.views || 0) - (a.views || 0)],
  long: ['时长最长', (a, b) => (b.duration || 0) - (a.duration || 0)],
  short: ['时长最短', (a, b) => (a.duration || 0) - (b.duration || 0)],
};

const IMAGE_SORTS = {
  new: ['最新上传', (a, b) => b.created_at.localeCompare(a.created_at)],
  old: ['最早上传', (a, b) => a.created_at.localeCompare(b.created_at)],
  views: ['最多浏览', (a, b) => (b.views || 0) - (a.views || 0)],
  big: ['分辨率最高', (a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0)],
};

export default function HomePage({
  kind = 'video',
  loading,
  items,
  categories,
  counts,
  cat,
  q,
  clearSearch,
  onEdit,
  onDelete,
  onUpload,
}) {
  const isImg = kind === 'image';
  const SORTS = isImg ? IMAGE_SORTS : VIDEO_SORTS;
  const [sort, setSort] = useState('new');
  const activeSort = SORTS[sort] ? sort : 'new';

  const kindCats = useMemo(() => categories.filter((c) => c.kind === kind), [categories, kind]);
  const catMap = useMemo(() => Object.fromEntries(kindCats.map((c) => [c.id, c])), [kindCats]);
  const current = cat === 'all' ? null : cat === 'none' ? { id: 'none', name: '未分类' } : catMap[cat];

  const list = useMemo(() => {
    let l = items.filter((v) => (isImg ? v.media_type === 'image' : v.media_type !== 'image'));
    if (cat === 'none') l = l.filter((v) => !v.category_id || !catMap[v.category_id]);
    else if (cat !== 'all') l = l.filter((v) => v.category_id === cat);
    if (q) {
      const k = q.toLowerCase();
      l = l.filter((v) => `${v.title} ${v.description || ''} ${catMap[v.category_id]?.name || ''}`.toLowerCase().includes(k));
    }
    return [...l].sort(SORTS[activeSort][1]);
  }, [items, isImg, cat, q, activeSort, catMap, SORTS]);

  const base = isImg ? '#/images' : '#/videos';
  const kindCounts = counts[kind] || { all: 0, none: 0 };
  const chips = [
    { id: 'all', name: isImg ? '全部图片' : '全部视频' },
    ...kindCats,
    ...(kindCounts.none ? [{ id: 'none', name: '未分类' }] : []),
  ];

  const noun = isImg ? '图片' : '视频';

  return (
    <div className="home">
      <div className="chips-bar">
        <div className="chips">
          {chips.map((c) => (
            <a
              key={c.id}
              href={c.id === 'all' ? base : `${base}/${c.id}`}
              className={`chip ${cat === c.id ? 'active' : ''}`}
            >
              <span>{c.name}</span>
              <em>{kindCounts[c.id] || 0}</em>
            </a>
          ))}
        </div>
      </div>

      <div className="home-head">
        <div className="home-title-group">
          <h1>
            {current && (
              <span className="cat-dot xl" style={{ '--dot': colorOf(current.name) }}>
                {current.name.slice(0, 1)}
              </span>
            )}
            <span>{current ? current.name : cat === 'all' ? (isImg ? '图片类' : '视频类') : '分类不存在'}</span>
          </h1>
          <p className="muted">
            共 {list.length} {isImg ? '张图片' : '个视频'}
            {q && (
              <>
                {' '}· 搜索 “{q}”{' '}
                <button className="link" onClick={clearSearch}>
                  清除筛选
                </button>
              </>
            )}
          </p>
        </div>
        <label className="sort">
          <span>排序</span>
          <select value={activeSort} onChange={(e) => setSort(e.target.value)} aria-label="排序方式">
            {Object.entries(SORTS).map(([k, [label]]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <div className="grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div className="card skeleton" key={i}>
              <div className="thumb" />
              <div className="card-meta">
                <span className="avatar" />
                <div className="card-text">
                  <div className="line" />
                  <div className="line short" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : list.length ? (
        <div className="grid">
          {list.map((v) => (
            <VideoCard key={v.id} v={v} category={catMap[v.category_id]} onEdit={onEdit} onDelete={onDelete} />
          ))}
        </div>
      ) : (
        <div className="empty-card">
          <div className="empty-logo-wrap">
            <Logo size={72} />
          </div>
          <h2>{q ? `没有找到匹配的${noun}` : current ? `「${current.name}」暂无${noun}` : `还没有上传${noun}`}</h2>
          <p className="muted">
            {q
              ? '换个关键词试试，或清除筛选查看全部内容。'
              : isImg
              ? '上传本地高清图片（PNG / JPG / WebP / GIF / SVG），支持全屏放大与分类管理。'
              : '上传本地视频，自动生成封面与画质信息，支持悬停预览与实时分类管理。'}
          </p>
          {q ? (
            <button className="btn" onClick={clearSearch}>
              清除搜索
            </button>
          ) : (
            <div className="empty-actions">
              <button className="btn accent lg" onClick={() => onUpload(kind)}>
                <IconUpload width="17" height="17" />
                <span>
                  上传{noun}
                  {current && cat !== 'none' ? `到「${current.name}」` : ''}
                </span>
              </button>
              <span className="empty-tip">或直接拖拽本地{noun}文件到此窗口</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
