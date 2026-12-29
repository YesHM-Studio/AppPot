import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { randomUUID as uuid } from 'crypto';
import db, { now } from '../db/index.js';
import { member, optional } from '../middleware/auth.js';
import { IMG_DIR } from '../config.js';
import { Bad, h, str, money, limit, sniffImage, rm } from '../lib.js';
import { dropImages } from '../cleanup.js';

const r = Router();
export const CATEGORIES = ['쇼핑·판매', '예약·매장', '커뮤니티', '업무·관리', '콘텐츠·미디어', '교육', '생활·지역', '게임·취미', '기타'];
export const INCLUDES = ['소스코드', '디자인 원본', '데이터·콘텐츠', '회원 정보', '앱스토어 계정 이전', 'SNS·채널', '사용 설명서'];
const MAX_IMG = 8;
const PUBLIC = ['live', 'reserved', 'sold'];

const upload = multer({ dest: path.join(IMG_DIR, '../tmp'), limits: { fileSize: 6 * 1024 * 1024, files: MAX_IMG } });

const imgs = db.prepare('SELECT id, file FROM images WHERE listing_id = ? ORDER BY sort, rowid');
const one = db.prepare('SELECT l.*, u.name seller_name, u.role seller_role, u.created_at seller_since FROM listings l JOIN users u ON u.id = l.seller_id WHERE l.id = ?');
const favCount = db.prepare('SELECT COUNT(*) n FROM favorites WHERE listing_id = ?');
const isFav = db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND listing_id = ?');
const imgUrl = (f) => `/uploads/listings/${f}`;

const card = (l) => ({
  id: l.id, no: l.no, kind: l.kind, category: l.category, title: l.title, summary: l.summary, price: l.price, negotiable: !!l.negotiable,
  started_ym: l.started_ym, revenue: l.revenue, visitors: l.visitors, domain_mode: l.domain_mode, status: l.status, views: l.views,
  created_at: l.created_at, published_at: l.published_at, image: l.cover ? imgUrl(l.cover) : null, review_note: l.review_note,
});
const COVER = '(SELECT file FROM images i WHERE i.listing_id = l.id ORDER BY sort, rowid LIMIT 1) cover';

function full(l, user) {
  const mine = !!user && user.id === l.seller_id;
  const o = {
    ...card(l), description: l.description, cost: l.cost, tech: l.tech, demo_url: l.demo_url, includes: JSON.parse(l.includes),
    support_days: l.support_days, reason: l.reason, caution: l.caution, updated_at: l.updated_at, sold_at: l.sold_at,
    images: imgs.all(l.id).map((i) => ({ id: i.id, url: imgUrl(i.file) })),
    seller: { name: l.seller_name, official: l.seller_role === 'admin', since: l.seller_since, sold: db.prepare("SELECT COUNT(*) n FROM listings WHERE seller_id = ? AND status = 'sold'").get(l.seller_id).n },
    favorites: favCount.get(l.id).n, favorite: !!user && !!isFav.get(user.id, l.id), mine,
  };
  o.image = o.images[0]?.url || null;
  if (!mine && user?.role !== 'admin') delete o.review_note;
  else o.owner_ok = !!l.owner_ok;
  return o;
}

// 등록·수정에서 받은 값을 확인한다. submit 이 아니면(임시 저장) 제목만 있어도 된다.
function parse(b, submit, admin) {
  const v = {
    kind: ['web', 'app', 'etc'].includes(b.kind) ? b.kind : 'web',
    category: CATEGORIES.includes(b.category) ? b.category : '기타',
    title: str(b.title, 60), summary: str(b.summary, 100), description: str(b.description, 5000),
    price: money(b.price, '가격'), negotiable: b.negotiable === '1' || b.negotiable === true ? 1 : 0,
    started_ym: /^20\d\d-(0[1-9]|1[0-2])$/.test(b.started_ym || '') ? b.started_ym : null,
    revenue: money(b.revenue, '월 매출'), cost: money(b.cost, '월 유지비'), visitors: money(b.visitors, '월 방문자'),
    tech: str(b.tech, 200), demo_url: str(b.demo_url, 300),
    domain_mode: ['include', 'exclude', 'none'].includes(b.domain_mode) ? b.domain_mode : 'none',
    support_days: Math.min(365, Math.max(0, parseInt(b.support_days, 10) || 0)),
    reason: str(b.reason, 200), caution: str(b.caution, 1000), owner_ok: b.owner_ok === '1' || b.owner_ok === true ? 1 : 0,
  };
  let inc = [];
  try { inc = JSON.parse(b.includes || '[]'); } catch { /* 빈 목록 */ }
  v.includes = JSON.stringify(INCLUDES.filter((x) => Array.isArray(inc) && inc.includes(x)));
  // /demo/ 는 우리 서버에 올려 둔 미리보기라서 관리자 매물에만 쓴다.
  if (v.demo_url && !/^https?:\/\/[^\s]+$/i.test(v.demo_url) && !(admin && /^\/demo\/[a-z0-9-]+\/$/.test(v.demo_url))) throw new Bad('둘러볼 주소는 https:// 로 시작하게 적어 주세요.');
  if (v.title.length < 2) throw new Bad('제목을 적어 주세요.');
  if (submit) {
    if (v.title.length < 5) throw new Bad('제목은 5자 이상으로 적어 주세요.');
    if (v.summary.length < 10) throw new Bad('한 줄 소개는 10자 이상으로 적어 주세요.');
    if (v.description.length < 30) throw new Bad('자세한 설명은 30자 이상으로 적어 주세요.');
    if (v.price === null && !v.negotiable) throw new Bad('가격을 적거나 “가격 제안 받기”를 선택해 주세요.');
    if (!JSON.parse(v.includes).length && v.domain_mode !== 'include') throw new Bad('무엇을 넘겨주는지 하나 이상 골라 주세요.');
    if (!v.owner_ok) throw new Bad('내가 팔 권리가 있는 사이트·앱인지 확인하고 체크해 주세요.');
  }
  return v;
}

function takeImages(files, listingId, start) {
  const ok = [];
  for (const f of files) {
    const ext = sniffImage(f.path);
    if (!ext) { files.forEach((x) => rm(x.path)); ok.forEach((x) => rm(path.join(IMG_DIR, x))); throw new Bad('사진은 JPG·PNG·WEBP 파일만 올릴 수 있어요.'); }
    const name = `${uuid()}.${ext}`;
    fs.renameSync(f.path, path.join(IMG_DIR, name)); ok.push(name);
  }
  ok.forEach((file, i) => db.prepare('INSERT INTO images (id, listing_id, file, sort) VALUES (?,?,?,?)').run(uuid(), listingId, file, start + i));
}
const nextNo = () => (db.prepare('SELECT MAX(no) n FROM listings').get().n || 1000) + 1;

r.get('/meta', (req, res) => res.json({ categories: CATEGORIES, includes: INCLUDES, max_images: MAX_IMG }));

r.get('/', h((req, res) => {
  const q = str(req.query.q, 60), where = [], p = [];
  const st = req.query.status === 'sold' ? ['sold'] : req.query.status === 'all' ? PUBLIC : ['live', 'reserved'];
  where.push(`l.status IN (${st.map(() => '?').join(',')})`); p.push(...st);
  if (['web', 'app', 'etc'].includes(req.query.kind)) { where.push('l.kind = ?'); p.push(req.query.kind); }
  if (CATEGORIES.includes(req.query.category)) { where.push('l.category = ?'); p.push(req.query.category); }
  const max = parseInt(req.query.max, 10); if (max > 0) { where.push('l.price IS NOT NULL AND l.price <= ?'); p.push(max); }
  q.split(/\s+/).filter(Boolean).slice(0, 5).forEach((w) => {
    const like = `%${w.replace(/[\\%_]/g, '\\$&')}%`;
    where.push("(l.title LIKE ? ESCAPE '\\' OR l.summary LIKE ? ESCAPE '\\' OR l.tech LIKE ? ESCAPE '\\' OR l.category LIKE ? ESCAPE '\\')"); p.push(like, like, like, like);
  });
  const order = { low: 'l.price IS NULL, l.price ASC', high: 'l.price IS NULL, l.price DESC', views: 'l.views DESC' }[req.query.sort] || 'l.published_at DESC';
  const size = 24, page = Math.max(1, parseInt(req.query.page, 10) || 1), w = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) n FROM listings l WHERE ${w}`).get(...p).n;
  const rows = db.prepare(`SELECT l.*, ${COVER} FROM listings l WHERE ${w} ORDER BY ${order}, l.no DESC LIMIT ${size} OFFSET ?`).all(...p, (page - 1) * size);
  res.json({ total, page, size, items: rows.map((l) => { const c = card(l); delete c.review_note; return c; }) });
}));

r.get('/mine', member, h((req, res) => {
  const rows = db.prepare(`SELECT l.*, ${COVER}, (SELECT COUNT(*) FROM rooms r WHERE r.listing_id = l.id) chats, (SELECT COUNT(*) FROM favorites f WHERE f.listing_id = l.id) favs
    FROM listings l WHERE l.seller_id = ? AND l.status <> 'deleted' ORDER BY l.updated_at DESC`).all(req.user.id);
  res.json(rows.map((l) => ({ ...card(l), updated_at: l.updated_at, chats: l.chats, favorites: l.favs })));
}));

r.get('/favorites', member, h((req, res) => {
  const rows = db.prepare(`SELECT l.*, ${COVER} FROM favorites f JOIN listings l ON l.id = f.listing_id WHERE f.user_id = ? AND l.status IN ('live','reserved','sold') ORDER BY f.created_at DESC`).all(req.user.id);
  res.json(rows.map((l) => { const c = card(l); delete c.review_note; return c; }));
}));

const seen = new Map();
r.get('/:id', optional, h((req, res) => {
  const l = one.get(req.params.id);
  const mine = req.user && l && (req.user.id === l.seller_id || req.user.role === 'admin');
  if (!l || l.status === 'deleted' || (!PUBLIC.includes(l.status) && !mine)) throw new Bad('없는 매물이거나 지금은 볼 수 없는 매물이에요.', 404);
  if (!mine && PUBLIC.includes(l.status)) {
    const k = `${req.ip}|${l.id}`, t = Date.now();
    if (!(t - (seen.get(k) || 0) < 3600000)) { seen.set(k, t); db.prepare('UPDATE listings SET views = views + 1 WHERE id = ?').run(l.id); l.views += 1; }
    if (seen.size > 20000) seen.clear();
  }
  res.json(full(l, req.user));
}));

const mineOr404 = (req) => {
  const l = one.get(req.params.id);
  if (!l || l.status === 'deleted' || l.seller_id !== req.user.id) throw new Bad('내 매물이 아니거나 없는 매물이에요.', 404);
  return l;
};

r.post('/', member, upload.array('images', MAX_IMG), h((req, res) => {
  const files = req.files || [];
  try {
    limit(`new:${req.user.id}`, 20, 3600000, '한 시간에 올릴 수 있는 매물 수를 넘었어요.');
    const submit = req.body.submit === '1', v = parse(req.body, submit, req.user.role === 'admin'), id = uuid(), t = now();
    db.transaction(() => {
      const cols = Object.keys(v);
      db.prepare(`INSERT INTO listings (id, no, seller_id, status, created_at, updated_at, ${cols.join(',')}) VALUES (?,?,?,?,?,?,${cols.map(() => '?').join(',')})`)
        .run(id, nextNo(), req.user.id, submit ? 'pending' : 'draft', t, t, ...Object.values(v));
      takeImages(files, id, 0);
    })();
    res.json(full(one.get(id), req.user));
  } catch (e) { files.forEach((f) => rm(f.path)); throw e; }
}));

r.put('/:id', member, upload.array('images', MAX_IMG), h((req, res) => {
  const files = req.files || [];
  try {
    const l = mineOr404(req);
    if (l.status === 'sold') throw new Bad('판매가 끝난 매물은 고칠 수 없어요.');
    const live = ['live', 'reserved', 'pending'].includes(l.status), submit = req.body.submit === '1' || live;
    const v = parse(req.body, submit, req.user.role === 'admin');
    let keep = null; try { keep = JSON.parse(req.body.keep || 'null'); } catch { /* 그대로 */ }
    const cur = imgs.all(l.id), left = Array.isArray(keep) ? keep.map((k) => cur.find((i) => i.id === k)).filter(Boolean) : cur;
    if (left.length + files.length > MAX_IMG) throw new Bad(`사진은 ${MAX_IMG}장까지 올릴 수 있어요.`);
    const gone = cur.filter((i) => !left.includes(i));
    // 공개 중인 매물에서 가격만 바꾸면 바로 반영하고, 내용이 바뀌면 다시 확인을 받는다.
    const onlyPrice = !files.length && !gone.length && Object.keys(v).every((k) => ['price', 'negotiable'].includes(k) || v[k] === l[k]);
    const status = !submit ? (l.status === 'rejected' || l.status === 'hidden' ? l.status : 'draft') : (['live', 'reserved'].includes(l.status) && onlyPrice ? l.status : 'pending');
    db.transaction(() => {
      const cols = Object.keys(v);
      db.prepare(`UPDATE listings SET ${cols.map((c) => `${c} = ?`).join(', ')}, status = ?, review_note = ?, updated_at = ? WHERE id = ?`)
        .run(...Object.values(v), status, status === 'pending' ? '' : l.review_note, now(), l.id);
      gone.forEach((i) => db.prepare('DELETE FROM images WHERE id = ?').run(i.id));
      left.forEach((i, n) => db.prepare('UPDATE images SET sort = ? WHERE id = ?').run(n, i.id));
      takeImages(files, l.id, left.length);
    })();
    gone.forEach((i) => rm(path.join(IMG_DIR, i.file)));
    res.json(full(one.get(l.id), req.user));
  } catch (e) { files.forEach((f) => rm(f.path)); throw e; }
}));

// 판매자가 직접 바꿀 수 있는 상태
const MOVE = { live: ['reserved', 'sold', 'hidden'], reserved: ['live', 'sold', 'hidden'], hidden: ['pending'], pending: ['draft'] };
r.post('/:id/status', member, h((req, res) => {
  const l = mineOr404(req), to = req.body?.status;
  if (!(MOVE[l.status] || []).includes(to)) throw new Bad('지금 상태에서는 그렇게 바꿀 수 없어요.');
  if (to === 'pending') parse({ ...l, includes: l.includes, negotiable: !!l.negotiable, owner_ok: !!l.owner_ok }, true, req.user.role === 'admin');
  db.prepare('UPDATE listings SET status = ?, updated_at = ?, sold_at = ? WHERE id = ?').run(to, now(), to === 'sold' ? now() : null, l.id);
  res.json(full(one.get(l.id), req.user));
}));

r.delete('/:id', member, h((req, res) => {
  const l = mineOr404(req);
  db.prepare("UPDATE listings SET status = 'deleted', updated_at = ? WHERE id = ?").run(now(), l.id);
  dropImages(l.id);
  res.json({ ok: true });
}));

const openListing = (id) => { const l = one.get(id); if (!l || !PUBLIC.includes(l.status)) throw new Bad('지금은 볼 수 없는 매물이에요.', 404); return l; };
r.put('/:id/favorite', member, h((req, res) => {
  const l = openListing(req.params.id);
  if (req.body?.on) db.prepare('INSERT OR IGNORE INTO favorites (user_id, listing_id, created_at) VALUES (?,?,?)').run(req.user.id, l.id, now());
  else db.prepare('DELETE FROM favorites WHERE user_id = ? AND listing_id = ?').run(req.user.id, l.id);
  res.json({ favorite: !!isFav.get(req.user.id, l.id), favorites: favCount.get(l.id).n });
}));

r.post('/:id/report', member, h((req, res) => {
  limit(`rep:${req.user.id}`, 10, 86400000, '오늘은 신고를 더 할 수 없어요.');
  const l = openListing(req.params.id), reason = str(req.body?.reason, 40);
  if (!reason) throw new Bad('신고 이유를 골라 주세요.');
  if (l.seller_id === req.user.id) throw new Bad('내 매물은 신고할 수 없어요.');
  const i = db.prepare('INSERT OR IGNORE INTO reports (id, listing_id, reporter_id, reason, detail, created_at) VALUES (?,?,?,?,?,?)').run(uuid(), l.id, req.user.id, reason, str(req.body?.detail, 500), now());
  if (!i.changes) throw new Bad('이미 신고한 매물이에요.');
  res.json({ ok: true });
}));

export { one, full };
export default r;
