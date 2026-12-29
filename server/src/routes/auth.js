import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { randomUUID as uuid } from 'crypto';
import db, { now } from '../db/index.js';
import { member, createToken, publicUser } from '../middleware/auth.js';
import { Bad, h, str, limit, unlimit } from '../lib.js';
import { dropImages, dropEmptyRooms } from '../cleanup.js';

const r = Router();
const ID = /^[a-zA-Z0-9_]{4,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const byLogin = db.prepare('SELECT * FROM users WHERE login_id = ?');
const byId = db.prepare('SELECT * FROM users WHERE id = ?');
const DUMMY = bcrypt.hashSync('no-such-user', 10);

const needId = (v) => { const s = str(v, 40); if (!ID.test(s)) throw new Bad('아이디는 영문·숫자·_ 로 4~20자예요.'); return s; };
const needPw = (v) => { const s = String(v ?? ''); if (s.length < 8 || s.length > 72) throw new Bad('비밀번호는 8~72자로 정해 주세요.'); return s; };
const needName = (v) => { const s = str(v, 20); if (s.length < 2) throw new Bad('이름(별명)은 2~20자로 적어 주세요.'); return s; };
const needEmail = (v) => { const s = str(v, 120); if (!EMAIL.test(s)) throw new Bad('이메일 주소를 확인해 주세요.'); return s; };

r.get('/check-id/:id', h((req, res) => {
  limit(`chk:${req.ip}`, 60, 600000);
  const id = needId(req.params.id);
  res.json({ available: !byLogin.get(id) });
}));

r.post('/register', h((req, res) => {
  limit(`reg:${req.ip}`, 10, 3600000, '가입 시도가 많아요. 한 시간 뒤에 다시 해 주세요.');
  const b = req.body || {};
  const login_id = needId(b.login_id), pw = needPw(b.password), name = needName(b.name), email = needEmail(b.email);
  if (b.agree !== true) throw new Bad('이용약관과 개인정보 수집에 동의해 주세요.');
  if (byLogin.get(login_id)) throw new Bad('이미 사용 중인 아이디예요.');
  const id = uuid();
  db.prepare('INSERT INTO users (id, login_id, password, name, email, created_at) VALUES (?,?,?,?,?,?)')
    .run(id, login_id, bcrypt.hashSync(pw, 10), name, email, now());
  const u = byId.get(id);
  res.json({ user: publicUser(u), token: createToken(u) });
}));

r.post('/login', h((req, res) => {
  const login_id = str(req.body?.login_id, 40), pw = String(req.body?.password ?? '');
  const key = `login:${login_id.toLowerCase()}`;
  limit(`loginip:${req.ip}`, 60, 600000);
  limit(key, 10, 600000, '로그인 시도가 많아요. 10분 뒤에 다시 해 주세요.');
  const u = byLogin.get(login_id);
  const ok = bcrypt.compareSync(pw, u?.password || DUMMY);
  if (!u || !ok || u.status === 'withdrawn') throw new Bad('아이디 또는 비밀번호가 맞지 않아요.', 401);
  if (u.status === 'suspended') throw new Bad('이용이 정지된 계정이에요. 고객센터로 문의해 주세요.', 403);
  unlimit(key);
  res.json({ user: publicUser(u), token: createToken(u) });
}));

r.get('/me', member, h((req, res) => res.json(publicUser(req.user))));

r.patch('/me', member, h((req, res) => {
  db.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?').run(needName(req.body?.name), needEmail(req.body?.email), req.user.id);
  res.json(publicUser(byId.get(req.user.id)));
}));

r.post('/password', member, h((req, res) => {
  limit(`pw:${req.user.id}`, 10, 600000);
  const u = byId.get(req.user.id);
  if (!bcrypt.compareSync(String(req.body?.current ?? ''), u.password)) throw new Bad('지금 비밀번호가 맞지 않아요.');
  db.prepare('UPDATE users SET password = ?, token_ver = token_ver + 1 WHERE id = ?').run(bcrypt.hashSync(needPw(req.body?.next), 10), u.id);
  res.json({ token: createToken(byId.get(u.id)) });
}));

// 탈퇴: 매물과 사진은 내리고, 개인정보는 지운다. 대화는 상대방을 위해 '탈퇴한 회원' 이름으로 남기고, 둘 다 탈퇴하면 지운다.
r.post('/withdraw', member, h((req, res) => {
  const u = byId.get(req.user.id);
  if (u.role === 'admin') throw new Bad('관리자 계정은 탈퇴할 수 없어요.');
  if (!bcrypt.compareSync(String(req.body?.password ?? ''), u.password)) throw new Bad('비밀번호가 맞지 않아요.');
  db.transaction(() => {
    db.prepare("UPDATE listings SET status = 'deleted', updated_at = ? WHERE seller_id = ?").run(now(), u.id);
    db.prepare('DELETE FROM favorites WHERE user_id = ?').run(u.id);
    db.prepare("UPDATE users SET login_id = ?, name = '탈퇴한 회원', email = NULL, password = '-', status = 'withdrawn', token_ver = token_ver + 1 WHERE id = ?")
      .run(`gone_${u.id}`, u.id);
  })();
  db.prepare('SELECT id FROM listings WHERE seller_id = ?').all(u.id).forEach((l) => dropImages(l.id));
  dropEmptyRooms();
  res.json({ ok: true });
}));

export default r;
