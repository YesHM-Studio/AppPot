import jwt from 'jsonwebtoken';
import db from '../db/index.js';
import { JWT_SECRET } from '../config.js';

const getUser = db.prepare('SELECT id, login_id, name, email, role, status, token_ver, created_at FROM users WHERE id = ?');

export function userFromToken(token) {
  if (!token) return null;
  try {
    const d = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    const u = getUser.get(d.id);
    // 정지·탈퇴했거나 비밀번호를 바꾼 뒤의 옛 로그인은 인정하지 않는다.
    return u && u.status === 'active' && u.token_ver === d.v ? u : null;
  } catch { return null; }
}
const read = (req) => (req.headers.authorization || '').replace(/^Bearer /, '');

export function optional(req, res, next) { req.user = userFromToken(read(req)); next(); }
export function member(req, res, next) {
  req.user = userFromToken(read(req));
  if (!req.user) return res.status(401).json({ error: '로그인이 필요해요.' });
  next();
}
export function admin(req, res, next) {
  member(req, res, () => (req.user.role === 'admin' ? next() : res.status(403).json({ error: '관리자만 볼 수 있어요.' })));
}
export const createToken = (u) => jwt.sign({ id: u.id, v: u.token_ver }, JWT_SECRET, { expiresIn: '14d' });
export const publicUser = (u) => ({ id: u.id, login_id: u.login_id, name: u.name, email: u.email, role: u.role, created_at: u.created_at });
