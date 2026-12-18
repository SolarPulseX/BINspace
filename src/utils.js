// 读取本地视频元信息 + 截取封面帧
export function probeVideo(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    v.playsInline = true;
    v.src = url;
    let done = false;
    const finish = (res) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      resolve(res);
    };
    const timer = setTimeout(() => finish({ duration: 0, width: 0, height: 0, thumbBlob: null }), 15000);
    v.onerror = () => {
      clearTimeout(timer);
      finish({ duration: 0, width: 0, height: 0, thumbBlob: null });
    };
    v.onloadedmetadata = () => {
      const d = isFinite(v.duration) ? v.duration : 0;
      v.currentTime = Math.min(Math.max(d * 0.1, 0.1), 3);
    };
    v.onseeked = () => {
      clearTimeout(timer);
      const meta = { duration: isFinite(v.duration) ? v.duration : 0, width: v.videoWidth, height: v.videoHeight };
      try {
        const w = 640;
        const h = v.videoWidth ? Math.round((w * v.videoHeight) / v.videoWidth) : 360;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(v, 0, 0, w, h);
        c.toBlob((b) => finish({ ...meta, thumbBlob: b }), 'image/jpeg', 0.82);
      } catch {
        finish({ ...meta, thumbBlob: null });
      }
    };
  });
}

export function fmtDuration(s) {
  if (!s || !isFinite(s)) return '';
  s = Math.round(s);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

export function fmtSize(b) {
  if (!b) return '-';
  const u = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  while (b >= 1024 && i < u.length - 1) {
    b /= 1024;
    i++;
  }
  return `${b.toFixed(i ? 1 : 0)} ${u[i]}`;
}

export function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return '刚刚';
  const units = [
    [60 * 60 * 24 * 365, '年'],
    [60 * 60 * 24 * 30, '个月'],
    [60 * 60 * 24 * 7, '周'],
    [60 * 60 * 24, '天'],
    [60 * 60, '小时'],
    [60, '分钟'],
  ];
  for (const [sec, name] of units) if (diff >= sec) return `${Math.floor(diff / sec)} ${name}前`;
  return '刚刚';
}

export function fmtViews(n = 0) {
  if (n >= 1e8) return `${(n / 1e8).toFixed(1)}亿次观看`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(1)}万次观看`;
  return `${n} 次观看`;
}

const PALETTE = ['#ff4e45', '#ff9f1a', '#f6c445', '#3ecf8e', '#22b8cf', '#4c8dff', '#8b5cf6', '#e64980', '#20c997', '#fd7e14'];
export function colorOf(str = '') {
  let h = 0;
  for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export const stripExt = (name) => name.replace(/\.[^.]+$/, '');
