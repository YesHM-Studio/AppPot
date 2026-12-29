export const KIND = { web: '웹사이트', app: '앱', etc: '콘텐츠·채널' };
export const STATUS = { draft: '작성 중', pending: '확인 대기', live: '판매중', reserved: '예약중', sold: '판매완료', hidden: '숨김', rejected: '수정 필요', deleted: '삭제' };
export const DOMAIN = { include: '도메인 포함', exclude: '도메인 제외', none: '도메인 없음' };

export function won(n) {
  if (n === null || n === undefined) return '가격 제안';
  if (n === 0) return '무료 나눔';
  if (n % 10000) return n.toLocaleString() + '원';
  const eok = Math.floor(n / 1e8), man = (n % 1e8) / 1e4;
  return (eok ? `${eok.toLocaleString()}억` : '') + (eok && man ? ' ' : '') + (man ? `${man.toLocaleString()}만` : '') + '원';
}
export function ran(ym) {
  if (!ym) return null;
  const [y, m] = ym.split('-').map(Number), d = new Date(), n = (d.getFullYear() - y) * 12 + d.getMonth() + 1 - m;
  if (n < 1) return '1개월 미만';
  return [Math.floor(n / 12) && `${Math.floor(n / 12)}년`, n % 12 && `${n % 12}개월`].filter(Boolean).join(' ');
}
export function ago(iso) {
  if (!iso) return '';
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return '방금'; if (s < 3600) return `${Math.floor(s / 60)}분 전`; if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
  return day(iso);
}
export const day = (iso) => new Date(iso).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });
export const clock = (iso) => new Date(iso).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
export const num = (s) => String(s ?? '').replace(/[^0-9]/g, '');
export const comma = (s) => { const n = num(s); return n ? Number(n).toLocaleString() : ''; };

// 올리기 전에 사진을 가로·세로 1600px 이하로 줄인다.
export async function shrink(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('사진은 JPG·PNG·WEBP 파일만 올릴 수 있어요.');
  const img = await createImageBitmap(file).catch(() => { throw new Error('열 수 없는 사진이에요.'); });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  if (k === 1 && file.size < 900000) return file;
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  return new File([b], 'photo.jpg', { type: 'image/jpeg' });
}
