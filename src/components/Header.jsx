import { useEffect, useState } from 'react';
import { IconMenu, IconSearch, IconUpload, IconSun, IconMoon, IconClose, Logo } from '../icons';

export default function Header({ q, onSearch, onMenu, onUpload, theme, onTheme }) {
  const [val, setVal] = useState(q);
  useEffect(() => setVal(q), [q]);
  const submit = (e) => {
    e.preventDefault();
    onSearch(val.trim());
  };
  return (
    <header className="header">
      <div className="h-left">
        <button className="icon-btn" onClick={onMenu} title="菜单">
          <IconMenu />
        </button>
        <a className="logo" href="#/" onClick={() => onSearch('')}>
          <Logo />
          <span>素材库</span>
          <sup>STUDIO</sup>
        </a>
      </div>
      <form className="search" onSubmit={submit}>
        <div className="search-box">
          <input value={val} onChange={(e) => setVal(e.target.value)} placeholder="搜索视频素材标题 / 描述" />
          {val && (
            <button type="button" className="icon-btn sm" onClick={() => { setVal(''); onSearch(''); }} title="清除">
              <IconClose />
            </button>
          )}
        </div>
        <button className="search-btn" type="submit" title="搜索">
          <IconSearch />
        </button>
      </form>
      <div className="h-right">
        <button className="icon-btn" onClick={onTheme} title={theme === 'dark' ? '浅色模式' : '深色模式'}>
          {theme === 'dark' ? <IconSun /> : <IconMoon />}
        </button>
        <button className="btn upload-btn" onClick={onUpload}>
          <IconUpload />
          <span>上传</span>
        </button>
      </div>
    </header>
  );
}
