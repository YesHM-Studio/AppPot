import bcrypt from 'bcryptjs';
import fs from 'fs';
import path from 'path';
import { randomUUID as uuid } from 'crypto';
import db, { now } from './db/index.js';
import { ADMIN_LOGIN, ADMIN_PASSWORD, IMG_DIR, SEED_DIR } from './config.js';

// 관리자 계정은 환경변수(ADMIN_LOGIN, ADMIN_PASSWORD)로만 만든다. 코드에 비밀번호를 적지 않는다.
export function setup() {
  let ad = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get();
  if (ADMIN_LOGIN && ADMIN_PASSWORD.length >= 10) {
    if (!ad) {
      db.prepare("INSERT INTO users (id, login_id, password, name, role, created_at) VALUES (?,?,?,'앱팟','admin',?)").run(uuid(), ADMIN_LOGIN, bcrypt.hashSync(ADMIN_PASSWORD, 10), now());
      console.log('관리자 계정을 만들었습니다.');
    } else if (ad.login_id !== ADMIN_LOGIN || !bcrypt.compareSync(ADMIN_PASSWORD, ad.password)) {
      db.prepare('UPDATE users SET login_id = ?, password = ?, token_ver = token_ver + 1 WHERE id = ?').run(ADMIN_LOGIN, bcrypt.hashSync(ADMIN_PASSWORD, 10), ad.id);
      console.log('관리자 계정을 환경변수에 맞췄습니다.');
    }
    ad = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get();
  } else if (!ad) console.warn('관리자 계정이 없습니다. ADMIN_LOGIN 과 10자 이상의 ADMIN_PASSWORD 를 환경변수로 넣어 주세요.');
  if (ad) firstListing(ad.id);
}

// 앱팟이 직접 파는 첫 매물. 처음 켤 때 한 번만 넣고, 그 뒤에는 관리자 '내 매물'에서 고친다.
const TRUCK = {
  title: '화물차 매매 사이트 (상호 변경 가능)',
  summary: '트럭 매매하는 분이 쓰기 좋은 사이트입니다. 필요하면 사는 분 상호로 바꿔 드려요.',
  description: `화물차·특장차를 사고파는 분에게 맞춘 웹사이트입니다. PC와 휴대폰 화면을 모두 갖췄고, 이 화면의 ‘사이트 미리보기’에서 직접 눌러 볼 수 있습니다.

이름을 바꿔 드려요
필요하면 사이트 이름을 사는 분 상호로 바꿔 드립니다.

트럭이 아닌 업종이라면
하시는 일에 맞게 개조해 드립니다. 바꿀 범위와 기간, 비용은 문의할 때 함께 정합니다.

들어 있는 화면
- 첫 화면: 추천 차량, 차종별 대수, 새로 들어온 차
- 전체 매물: 차종 17가지, 가격·연식·주행거리로 고르기, 번호판 검색
- 매물 상세: 사진, 제원, 옵션, 연락받기 신청
- 안내: 판매·매입, 위탁판매, 특장차 수출, 구매 가이드
- 글 목록과 글 보기
- 직원 화면: 손님이 남긴 연락받기 신청을 모아 보고 연락 완료로 표시`,
  tech: 'HTML, CSS, JavaScript',
  caution: '화물차 매매상사에 제안하려고 만든 사이트입니다. 월 방문자 수는 대략의 숫자입니다. 미리보기에 나오는 상호, 차량, 가격, 연락처는 모두 예시입니다. 연락받기 신청을 저장하는 서버는 들어 있지 않아 사는 분 계정에 새로 연결해야 합니다. 차량 자료와 사진은 사는 분 것으로 채워 넣습니다.',
};
function firstListing(adminId) {
  if (db.prepare("SELECT 1 FROM meta WHERE key = 'first_listing'").get()) return;
  const t = now(), id = uuid(), dir = path.join(SEED_DIR, 'truck');
  db.transaction(() => {
    db.prepare(`INSERT INTO listings (id, no, seller_id, kind, category, title, summary, description, negotiable, visitors, tech, demo_url, includes, domain_mode, caution, status, owner_ok, created_at, updated_at, published_at)
      VALUES (?, 1001, ?, 'web', '쇼핑·판매', ?, ?, ?, 1, 100, ?, '/demo/truck/', ?, 'none', ?, 'live', 1, ?, ?, ?)`)
      .run(id, adminId, TRUCK.title, TRUCK.summary, TRUCK.description, TRUCK.tech, JSON.stringify(['소스코드']), TRUCK.caution, t, t, t);
    fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort().forEach((f, i) => {
      const file = uuid() + '.jpg'; fs.copyFileSync(path.join(dir, f), path.join(IMG_DIR, file));
      db.prepare('INSERT INTO images (id, listing_id, file, sort) VALUES (?,?,?,?)').run(uuid(), id, file, i);
    });
    db.prepare("INSERT INTO meta (key, value) VALUES ('first_listing', ?)").run(t);
  })();
}
