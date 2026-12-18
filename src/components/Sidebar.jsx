import { useState } from 'react';
import { IconHome, IconPlus, IconEdit, IconTrash, IconFolder, IconCloud, Logo, IconMenu } from '../icons';
import { colorOf } from '../utils';

function CatRow({ c, count, active, actions }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(c.name);
  if (editing)
    return (
      <form
        className="sb-input-row"
        onSubmit={(e) => {
          e.preventDefault();
          actions.renameCategory(c.id, name);
          setEditing(false);
        }}
      >
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => setEditing(false)}
          onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
          maxLength={20}
        />
      </form>
    );
  return (
    <a className={`sb-item cat ${active ? 'active' : ''}`} href={`#/c/${c.id}`} title={c.name}>
      <span className="cat-dot" style={{ '--dot': colorOf(c.name) }}>
        {c.name.slice(0, 1)}
      </span>
      <span className="sb-label">{c.name}</span>
      <span className="sb-count">{count || 0}</span>
      <span className="sb-actions" onClick={(e) => e.preventDefault()}>
        <button
          title="重命名"
          aria-label="重命名分类"
          onClick={() => {
            setName(c.name);
            setEditing(true);
          }}
        >
          <IconEdit width="14" height="14" />
        </button>
        <button title="删除分类" aria-label="删除分类" onClick={() => actions.deleteCategory(c)}>
          <IconTrash width="14" height="14" />
        </button>
      </span>
    </a>
  );
}

export default function Sidebar({ mode, open, onClose, categories, counts, active, actions, isCloud }) {
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  if (mode === 'mini')
    return (
      <nav className="rail" aria-label="分类导航">
        <a className={`rail-item ${active === 'all' ? 'active' : ''}`} href="#/" title="全部视频">
          <IconHome />
          <span>全部</span>
        </a>
        <div className="rail-cats">
          {categories.map((c) => (
            <a
              key={c.id}
              className={`rail-item ${active === c.id ? 'active' : ''}`}
              href={`#/c/${c.id}`}
              title={`${c.name} (${counts[c.id] || 0})`}
            >
              <span className="cat-dot lg" style={{ '--dot': colorOf(c.name) }}>
                {c.name.slice(0, 1)}
              </span>
              <span>{c.name}</span>
            </a>
          ))}
        </div>
      </nav>
    );

  const submitNew = async (e) => {
    e.preventDefault();
    if (newName.trim()) await actions.addCategory(newName);
    setNewName('');
    setAdding(false);
  };

  const body = (
    <nav className="sidebar" aria-label="侧边栏">
      {mode === 'drawer' && (
        <div className="drawer-head">
          <button className="icon-btn" onClick={onClose} aria-label="关闭侧边栏">
            <IconMenu />
          </button>
          <a className="logo" href="#/">
            <Logo size={26} />
            <span className="logo-word">BINspace</span>
          </a>
        </div>
      )}

      <div className="sb-section">
        <div className="sb-heading">探索</div>
        <a className={`sb-item ${active === 'all' ? 'active' : ''}`} href="#/">
          <IconHome width="18" height="18" />
          <span className="sb-label">全部视频</span>
          <span className="sb-count">{counts.all || 0}</span>
        </a>
        {counts.none > 0 && (
          <a className={`sb-item ${active === 'none' ? 'active' : ''}`} href="#/c/none">
            <IconFolder width="18" height="18" />
            <span className="sb-label">未分类</span>
            <span className="sb-count">{counts.none}</span>
          </a>
        )}
      </div>

      <div className="sb-section grow">
        <div className="sb-title">
          <span>素材分类</span>
          <button className="icon-btn xs" title="新建分类" aria-label="新建分类" onClick={() => setAdding(true)}>
            <IconPlus width="16" height="16" />
          </button>
        </div>
        <div className="sb-list">
          {categories.map((c) => (
            <CatRow key={c.id} c={c} count={counts[c.id]} active={active === c.id} actions={actions} />
          ))}
        </div>
        {adding ? (
          <form className="sb-input-row" onSubmit={submitNew}>
            <input
              autoFocus
              placeholder="输入分类名称，回车确认"
              value={newName}
              maxLength={20}
              onChange={(e) => setNewName(e.target.value)}
              onBlur={submitNew}
              onKeyDown={(e) => e.key === 'Escape' && (setNewName(''), setAdding(false))}
            />
          </form>
        ) : (
          <button className="sb-item add" onClick={() => setAdding(true)}>
            <IconPlus width="17" height="17" />
            <span className="sb-label">新建分类</span>
          </button>
        )}
      </div>

      <div className="sb-foot">
        <div className={`mode ${isCloud ? 'cloud' : 'local'}`}>
          <i />
          {isCloud ? (
            <>
              <IconCloud width="14" height="14" /> 云端实时同步
            </>
          ) : (
            '当前为本地浏览器存储'
          )}
        </div>
        <p>将视频拖入窗口任意处即可上传</p>
      </div>
    </nav>
  );

  if (mode === 'drawer')
    return (
      <>
        <div className={`scrim ${open ? 'show' : ''}`} onClick={onClose} />
        <div className={`drawer ${open ? 'open' : ''}`}>{body}</div>
      </>
    );
  return body;
}
