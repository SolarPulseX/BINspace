import { useMemo } from 'react';
import VideoCard from './VideoCard';
import { IconUpload, IconVideo, IconImage, IconArrowRight, Logo } from '../icons';

export default function BrandHome({
  loading,
  items,
  categories,
  counts,
  q,
  clearSearch,
  onEdit,
  onDelete,
  onUpload,
}) {
  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);
  const videoCats = useMemo(() => categories.filter((c) => c.kind === 'video'), [categories]);
  const imageCats = useMemo(() => categories.filter((c) => c.kind === 'image'), [categories]);

  const videos = useMemo(() => items.filter((v) => v.media_type !== 'image'), [items]);
  const images = useMemo(() => items.filter((v) => v.media_type === 'image'), [items]);

  const searchResults = useMemo(() => {
    if (!q) return null;
    const k = q.toLowerCase();
    return items.filter((v) =>
      `${v.title} ${v.description || ''} ${catMap[v.category_id]?.name || ''}`.toLowerCase().includes(k)
    );
  }, [items, q, catMap]);

  if (searchResults) {
    return (
      <div className="home">
        <div className="home-head">
          <div className="home-title-group">
            <h1>搜索结果</h1>
            <p className="muted">
              共找到 {searchResults.length} 个匹配 “{q}” 的素材 ·{' '}
              <button className="link" onClick={clearSearch}>
                清除搜索
              </button>
            </p>
          </div>
        </div>
        {searchResults.length ? (
          <div className="grid">
            {searchResults.map((v) => (
              <VideoCard key={v.id} v={v} category={catMap[v.category_id]} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </div>
        ) : (
          <div className="empty-card">
            <div className="empty-logo-wrap">
              <Logo size={68} />
            </div>
            <h2>没有找到匹配的素材</h2>
            <p className="muted">换个关键词试试，或返回品牌主页浏览视频与图片库。</p>
            <button className="btn accent" onClick={clearSearch}>
              返回品牌主页
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="brand-home">
      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-logo-box">
          <Logo size={82} className="hero-logo" />
        </div>
        <h1 className="hero-title">BINspace</h1>
        <p className="hero-desc">视频与图片素材的云端预览空间，支持实时上传、分类管理与在线流畅播放。</p>
        <div className="hero-actions">
          <button className="btn accent lg" onClick={() => onUpload('video')}>
            <IconUpload width="17" height="17" />
            <span>上传素材</span>
          </button>
          <a className="btn lg" href="#/videos">
            <IconVideo width="17" height="17" />
            <span>进入视频类</span>
          </a>
          <a className="btn lg" href="#/images">
            <IconImage width="17" height="17" />
            <span>进入图片类</span>
          </a>
        </div>
      </section>

      <section className="bento-grid" aria-label="两大素材分类入口">
        <div className="bento-card video-bento">
          <div className="bento-top">
            <div className="bento-badge video">
              <IconVideo width="20" height="20" />
            </div>
            <span className="bento-stat">
              {counts.video.all || 0} 个视频 · {videoCats.length} 个分类
            </span>
          </div>
          <h2>视频类</h2>
          <p className="muted">支持多视频拖拽上传、悬停静音预览、在线高清播放与同分类连播。</p>
          <div className="bento-tags">
            {videoCats.slice(0, 6).map((c) => (
              <a key={c.id} className="bento-tag" href={`#/videos/${c.id}`}>
                {c.name} <em>{counts.video[c.id] || 0}</em>
              </a>
            ))}
          </div>
          <div className="bento-foot">
            <a className="bento-cta" href="#/videos">
              浏览全部视频 <IconArrowRight width="16" height="16" />
            </a>
            <button className="btn sm" onClick={() => onUpload('video')}>
              <IconUpload width="14" height="14" /> 上传视频
            </button>
          </div>
        </div>

        <div className="bento-card image-bento">
          <div className="bento-top">
            <div className="bento-badge image">
              <IconImage width="20" height="20" />
            </div>
            <span className="bento-stat">
              {counts.image.all || 0} 张图片 · {imageCats.length} 个分类
            </span>
          </div>
          <h2>图片类</h2>
          <p className="muted">支持 PNG / JPG / WebP / GIF / SVG 高清上传、分类筛选、全屏放大预览与下载。</p>
          <div className="bento-tags">
            {imageCats.slice(0, 6).map((c) => (
              <a key={c.id} className="bento-tag" href={`#/images/${c.id}`}>
                {c.name} <em>{counts.image[c.id] || 0}</em>
              </a>
            ))}
          </div>
          <div className="bento-foot">
            <a className="bento-cta" href="#/images">
              浏览全部图片 <IconArrowRight width="16" height="16" />
            </a>
            <button className="btn sm" onClick={() => onUpload('image')}>
              <IconUpload width="14" height="14" /> 上传图片
            </button>
          </div>
        </div>
      </section>

      <section className="showcase-sec">
        <div className="sec-head">
          <div>
            <h2>最新视频</h2>
            <p className="muted">点击卡片即可在线流畅播放</p>
          </div>
          <a className="sec-more" href="#/videos">
            查看全部 ({videos.length}) <IconArrowRight width="15" height="15" />
          </a>
        </div>
        {loading ? (
          <div className="grid">
            {Array.from({ length: 4 }).map((_, i) => (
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
        ) : videos.length ? (
          <div className="grid">
            {videos.slice(0, 4).map((v) => (
              <VideoCard key={v.id} v={v} category={catMap[v.category_id]} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </div>
        ) : (
          <div className="mini-empty">
            <span>还没有上传视频素材</span>
            <button className="btn sm accent" onClick={() => onUpload('video')}>
              <IconUpload width="14" height="14" /> 上传第一个视频
            </button>
          </div>
        )}
      </section>

      <section className="showcase-sec">
        <div className="sec-head">
          <div>
            <h2>最新图片</h2>
            <p className="muted">支持原图高清查看、分类管理与快速下载</p>
          </div>
          <a className="sec-more" href="#/images">
            查看全部 ({images.length}) <IconArrowRight width="15" height="15" />
          </a>
        </div>
        {loading ? (
          <div className="grid">
            {Array.from({ length: 4 }).map((_, i) => (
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
        ) : images.length ? (
          <div className="grid">
            {images.slice(0, 4).map((v) => (
              <VideoCard key={v.id} v={v} category={catMap[v.category_id]} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </div>
        ) : (
          <div className="mini-empty">
            <span>还没有上传图片素材</span>
            <button className="btn sm accent" onClick={() => onUpload('image')}>
              <IconUpload width="14" height="14" /> 上传第一张图片
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
