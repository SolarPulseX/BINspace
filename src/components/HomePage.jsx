import { useMemo, useState } from 'react';
import VideoCard from './VideoCard';
import { IconUpload, Logo } from '../icons';
import { colorOf } from '../utils';

const SORTS = {
  new: ['最新上传', (a, b) => b.created_at.localeCompare(a.created_at)],
  old: ['最早上传', (a, b) => a.created_at.localeCompare(b.created_at)],
  views: ['最多播放', (a, b) => (b.views || 0) - (a.views || 0)],
  long: ['时长最长', (a, b) => (b.duration || 0) - (a.duration || 0)],
  short: ['时长最短', (a, b) => (a.duration || 0) - (b.duration || 0)],
};

export default function HomePage({ loading, videos, categories, counts, cat, q, clearSearch, onEdit, onDelete, onUpload }) {
  const [sort, setSort] = useState('new');
  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const current = cat === 'all' ? null : cat === 'none' ? { id: 'none', name: '未分类' } : catMap[cat];

  const list = useMemo(() => {
    let l = videos;
    if (cat === 'none') l = l.filter((v) => !v.category_id || !catMap[v.category_id]);
    else if (cat !== 'all') l = l.filter((v) => v.category_id === cat);
    if (q) {
      const k = q.toLowerCase();
      l = l.filter((v) => `${v.title} ${v.description || ''} ${catMap[v.category_id]?.name || ''}`.toLowerCase().includes(k));
    }
    return [...l].sort(SORTS[sort][1]);
  }, [videos, cat, q, sort, catMap]);

  const chips = [{ id: 'all', name: '全部' }, ...categories, ...(counts.none ? [{ id: 'none', name: '未分类' }] : [])];

  return (
    <div className="home">
      <div className="chips-bar">
        <div className="chips">
          {chips.map((c) => (
            <a key={c.id} href={c.id === 'all' ? '#/' : `#/c/${c.id}`} className={`chip ${cat === c.id ? 'active' : ''}`}>
              <span>{c.name}</span>
              <em>{counts[c.id] || 0}</em>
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
            <span>{current ? current.name : cat === 'all' ? '全部视频' : '分类不存在'}</span>
          </h1>
          <p className="muted">
            共 {list.length} 个素材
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
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="视频排序">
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
          <h2>{q ? '没有找到匹配的视频素材' : current ? `「${current.name}」暂无视频` : '欢迎来到 BINspace 素材库'}</h2>
          <p className="muted">
            {q
              ? '换个关键词试试，或清除筛选查看全部内容。'
              : '上传本地视频，自动生成封面与画质信息，支持悬停预览与实时分类管理。'}
          </p>
          {q ? (
            <button className="btn" onClick={clearSearch}>
              清除搜索
            </button>
          ) : (
            <div className="empty-actions">
              <button className="btn accent lg" onClick={onUpload}>
                <IconUpload width="17" height="17" />
                <span>上传视频{current && cat !== 'none' ? `到「${current.name}」` : ''}</span>
              </button>
              <span className="empty-tip">或直接拖拽本地视频文件到此窗口</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
