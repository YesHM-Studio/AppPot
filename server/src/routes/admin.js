import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import db, { now } from '../db/index.js';
import { admin } from '../middleware/auth.js';
import { Bad, h, str } from '../lib.js';

const r = Router();
r.use(admin);
const count = (sql, ...p) => db.prepare(sql).get(...p).n;

r.get('/summary', h((req, res) => res.json({
  pending: count("SELECT COUNT(*) n FROM listings WHERE status = 'pending'"),
  live: count("SELECT COUNT(*) n FROM listings WHERE status IN ('live','reserved')"),
  sold: count("SELECT COUNT(*) n FROM listings WHERE status = 'sold'"),
  members: count("SELECT COUNT(*) n FROM users WHERE status = 'active' AND role = 'member'"),
  reports: count("SELECT COUNT(*) n FROM reports WHERE status = 'open'"),
})));

r.get('/listings', h((req, res) => {
  const st = str(req.query.status, 20) || 'pending';
  res.json(db.prepare(`SELECT l.id, l.no, l.title, l.summary, l.kind, l.category, l.price, l.negotiable, l.status, l.review_note, l.updated_at, u.name seller_name, u.login_id seller_login,
    (SELECT file FROM images i WHERE i.listing_id = l.id ORDER BY sort, rowid LIMIT 1) cover
    FROM listings l JOIN users u ON u.id = l.seller_id WHERE ${st === 'all' ? "l.status NOT IN ('draft','deleted')" : 'l.status = ?'} ORDER BY l.updated_at ${st === 'pending' ? 'ASC' : 'DESC'} LIMIT 300`)
    .all(...(st === 'all' ? [] : [st])).map(({ cover, ...l }) => ({ ...l, image: cover ? `/uploads/listings/${cover}` : null })));
}));

r.post('/listings/:id', h((req, res) => {
  const l = db.prepare("SELECT * FROM listings WHERE id = ? AND status NOT IN ('deleted','draft')").get(req.params.id), act = req.body?.action, note = str(req.body?.note, 500);
  if (!l) throw new Bad('없는 매물이에요.', 404);
  if (act === 'approve') {
    if (!['pending', 'rejected'].includes(l.status)) throw new Bad('확인을 기다리는 매물만 공개할 수 있어요.');
    db.prepare("UPDATE listings SET status = 'live', review_note = '', published_at = COALESCE(published_at, ?), updated_at = ? WHERE id = ?").run(now(), now(), l.id);
  } else if (act === 'reject') {
    if (!note) throw new Bad('돌려보내는 이유를 적어 주세요. 판매자에게 그대로 보여요.');
    db.prepare("UPDATE listings SET status = 'rejected', review_note = ?, updated_at = ? WHERE id = ?").run(note, now(), l.id);
  } else throw new Bad('알 수 없는 요청이에요.');
  res.json({ ok: true });
}));

r.get('/users', h((req, res) => res.json(db.prepare(`SELECT u.id, u.login_id, u.name, u.email, u.role, u.status, u.created_at,
  (SELECT COUNT(*) FROM listings l WHERE l.seller_id = u.id AND l.status NOT IN ('deleted','draft')) listings FROM users u WHERE u.status <> 'withdrawn' ORDER BY u.created_at DESC LIMIT 500`).all())));

const target = (id) => { const u = db.prepare("SELECT * FROM users WHERE id = ? AND status <> 'withdrawn'").get(id); if (!u) throw new Bad('없는 회원이에요.', 404); if (u.role === 'admin') throw new Bad('관리자 계정은 여기서 바꿀 수 없어요.'); return u; };
r.post('/users/:id/suspend', h((req, res) => {
  const u = target(req.params.id), on = !!req.body?.on;
  db.transaction(() => {
    db.prepare('UPDATE users SET status = ?, token_ver = token_ver + 1 WHERE id = ?').run(on ? 'suspended' : 'active', u.id);
    if (on) db.prepare("UPDATE listings SET status = 'hidden', updated_at = ? WHERE seller_id = ? AND status IN ('live','reserved','pending')").run(now(), u.id);
  })();
  res.json({ ok: true });
}));
// 비밀번호를 잊은 회원: 본인 확인 후 임시 비밀번호를 만들어 전달한다.
r.post('/users/:id/temp-password', h((req, res) => {
  const u = target(req.params.id), pw = crypto.randomBytes(9).toString('base64url');
  db.prepare('UPDATE users SET password = ?, token_ver = token_ver + 1 WHERE id = ?').run(bcrypt.hashSync(pw, 10), u.id);
  res.json({ password: pw });
}));

r.get('/reports', h((req, res) => res.json(db.prepare(`SELECT p.*, l.title, l.no, l.status listing_status, u.name reporter FROM reports p JOIN listings l ON l.id = p.listing_id JOIN users u ON u.id = p.reporter_id ORDER BY p.status = 'done', p.created_at DESC LIMIT 300`).all())));
r.post('/reports/:id/done', h((req, res) => { db.prepare("UPDATE reports SET status = 'done' WHERE id = ?").run(req.params.id); res.json({ ok: true }); }));

export default r;
