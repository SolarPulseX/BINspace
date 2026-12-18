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
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setEditing(false)} maxLength={20} />
      </form>
    );
  return (
    <a className={`sb-item cat ${active ? 'active' : ''}`} href={`#/c/${c.id}`} title={c.name}>
      <span className="cat-dot" style={{ background: colorOf(c.name) }}>{c.name.slice(0, 1)}</span>
      <span className="sb-label">{c.name}</span>
      <span className="sb-count">{count || 0}</span>
      <span className="sb-actions" onClick={(e) => e.preventDefault()}>
        <button title="重命名" onClick={() => { setName(c.name); setEditing(true); }}>
          <IconEdit />
        </button>
        <button title="删除分类" onClick={() => actions.deleteCategory(c)}>
          <IconTrash />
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
      <nav className="rail">
        <a className={`rail-item ${active === 'all' ? 'active' : ''}`} href="#/">
          <IconHome />
          <span>首页</span>
        </a>
        <div className="rail-cats">
          {categories.map((c) => (
            <a key={c.id} className={`rail-item ${active === c.id ? 'active' : ''}`} href={`#/c/${c.id}`} title={`${c.name} (${counts[c.id] || 0})`}>
              <span className="cat-dot lg" style={{ background: colorOf(c.name) }}>{c.name.slice(0, 1)}</span>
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
    <nav className="sidebar">
      {mode === 'drawer' && (
        <div className="drawer-head">
          <button className="icon-btn" onClick={onClose}>
            <IconMenu />
          </button>
          <a className="logo" href="#/">
            <Logo />
            <span>素材库</span>
          </a>
        </div>
      )}
      <div className="sb-section">
        <a className={`sb-item ${active === 'all' ? 'active' : ''}`} href="#/">
          <IconHome />
          <span className="sb-label">全部视频</span>
          <span className="sb-count">{counts.all || 0}</span>
        </a>
        {counts.none > 0 && (
          <a className={`sb-item ${active === 'none' ? 'active' : ''}`} href="#/c/none">
            <IconFolder />
            <span className="sb-label">未分类</span>
            <span className="sb-count">{counts.none}</span>
          </a>
        )}
      </div>
      <div className="sb-section">
        <div className="sb-title">
          <span>素材分类</span>
          <button className="icon-btn sm" title="新建分类" onClick={() => setAdding(true)}>
            <IconPlus />
          </button>
        </div>
        {categories.map((c) => (
          <CatRow key={c.id} c={c} count={counts[c.id]} active={active === c.id} actions={actions} />
        ))}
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
            <IconPlus />
            <span className="sb-label">新建分类</span>
          </button>
        )}
      </div>
      <div className="sb-foot">
        <div className={`mode ${isCloud ? 'cloud' : 'local'}`}>
          <i />
          {isCloud ? (
            <>
              <IconCloud /> 云端实时同步中
            </>
          ) : (
            '本地模式（仅本机可见）'
          )}
        </div>
        <p>拖拽视频到页面任意位置即可上传</p>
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
