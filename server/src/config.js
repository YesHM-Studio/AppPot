import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, '../.env') });

export const isProd = process.env.NODE_ENV === 'production';

// 회원·매물·사진이 저장되는 곳. 서버(Render)에서는 디스크 경로를 DATA_DIR 로 지정한다.
// 지정하지 않으면 재배포할 때마다 자료가 사라질 수 있다.
export const ROOT = path.resolve(process.env.DATA_DIR || path.join(here, '../data'));
export const DB_FILE = path.join(ROOT, 'market.db');
export const IMG_DIR = path.join(ROOT, 'uploads/listings');
export const CHAT_DIR = path.join(ROOT, 'uploads/chat');
export const PUBLIC_DIR = path.join(here, '../public');
export const DEMO_DIR = path.join(here, '../demo');   // 매물 미리보기로 보여 주는 사이트
export const SEED_DIR = path.join(here, '../seed');   // 첫 매물 사진
[ROOT, IMG_DIR, CHAT_DIR].forEach((p) => fs.mkdirSync(p, { recursive: true }));

// 로그인 토큰용 비밀값: 환경변수가 없으면 처음 한 번 무작위로 만들어 자료 폴더에 보관한다. 코드에는 적지 않는다.
function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const f = path.join(ROOT, 'token-secret');
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8').trim();
  const s = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(f, s, { mode: 0o600 });
  return s;
}
export const JWT_SECRET = loadSecret();

export const SITE_URL = (process.env.SITE_URL || 'https://appot.kr').replace(/\/$/, '');
export const PORT = parseInt(process.env.PORT || '3001', 10);
export const ADMIN_LOGIN = (process.env.ADMIN_LOGIN || '').trim();
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
