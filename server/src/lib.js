import fs from 'fs';

export class Bad extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

// 비동기 함수의 오류까지 공통 오류 처리로 넘긴다.
export const h = (fn) => (req, res, next) => Promise.resolve().then(() => fn(req, res, next)).catch(next);

export const str = (v, max = 200) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);

export function money(v, label, max = 100000000000) {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const n = Number(String(v).replace(/[,\s원]/g, ''));
  if (!Number.isInteger(n) || n < 0 || n > max) throw new Bad(`${label}은(는) 0 이상의 숫자로 적어 주세요.`);
  return n;
}

// 간단한 횟수 제한 (서버 한 대 기준). key 별로 windowMs 안에 max 번까지.
const hits = new Map();
export function limit(key, max, windowMs, message = '잠시 후 다시 시도해 주세요.') {
  const t = Date.now();
  const arr = (hits.get(key) || []).filter((x) => t - x < windowMs);
  if (arr.length >= max) throw new Bad(message, 429);
  arr.push(t); hits.set(key, arr);
}
export const unlimit = (key) => hits.delete(key);
setInterval(() => {
  const t = Date.now();
  for (const [k, a] of hits) if (!a.some((x) => t - x < 3600000)) hits.delete(k);
}, 600000).unref();

// 파일 앞부분을 읽어 진짜 이미지인지 확인한다 (확장자만 바꾼 파일을 막는다).
export function sniffImage(file) {
  const b = Buffer.alloc(12);
  const fd = fs.openSync(file, 'r');
  try { fs.readSync(fd, b, 0, 12, 0); } finally { fs.closeSync(fd); }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}
export const rm = (f) => { try { fs.unlinkSync(f); } catch { /* 이미 없음 */ } };
