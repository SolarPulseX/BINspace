import { useMemo, useState } from 'react';
import { IconClose } from '../icons';
import CategorySelect from './CategorySelect';

export default function EditModal({ video, categories, onAddCategory, onClose, onSave }) {
  const kind = video.media_type === 'image' ? 'image' : 'video';
  const kindCats = useMemo(() => categories.filter((c) => c.kind === kind), [categories, kind]);
  const [title, setTitle] = useState(video.title);
  const [description, setDescription] = useState(video.description || '');
  const [catId, setCatId] = useState(kindCats.some((c) => c.id === video.category_id) ? video.category_id : '');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    await onSave(video.id, { title: title.trim(), description: description.trim(), category_id: catId || null });
    setSaving(false);
  };

  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="modal edit-modal" role="dialog" aria-modal="true" onSubmit={submit}>
        <div className="modal-head">
          <h2>编辑{kind === 'image' ? '图片' : '视频'}信息</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <IconClose />
          </button>
        </div>
        <div className="modal-body">
          {video.thumb_url && <img className="edit-thumb" src={video.thumb_url} alt="" />}
          <label>
            标题
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} required />
          </label>
          <label>
            {kind === 'image' ? '图片分类' : '视频分类'}
            <CategorySelect
              value={catId}
              onChange={setCatId}
              categories={kindCats}
              onAddCategory={(name) => onAddCategory(name, kind)}
            />
          </label>
          <label>
            描述
            <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
          </label>
        </div>
        <div className="modal-foot">
          <span />
          <div className="row">
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button className="btn accent" disabled={saving}>
              {saving ? '保存中…' : '保存更改'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
