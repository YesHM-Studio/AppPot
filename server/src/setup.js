import bcrypt from 'bcryptjs';
import { randomUUID as uuid } from 'crypto';
import db, { now } from './db/index.js';
import { ADMIN_LOGIN, ADMIN_PASSWORD } from './config.js';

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
  if (ad) firstDraft(ad.id);
}

// 첫 매물 초안 (비공개). 관리자 '내 매물'에만 보이고, 가격과 권리 확인을 채워야 공개할 수 있다.
function firstDraft(adminId) {
  if (db.prepare("SELECT 1 FROM meta WHERE key = 'first_draft'").get()) return;
  const t = now();
  db.transaction(() => {
    db.prepare(`INSERT INTO listings (id, no, seller_id, kind, category, title, summary, description, tech, includes, domain_mode, caution, status, created_at, updated_at)
      VALUES (?, 1001, ?, 'web', '쇼핑·판매', ?, ?, ?, ?, ?, 'none', ?, 'draft', ?, ?)`).run(uuid(), adminId,
      '중고 화물차 매매 사이트',
      '차종별 매물 검색부터 상담 신청 접수까지, 화물차 매매상사가 쓰는 화면 10개',
      `화물차·특장차를 사고파는 매매상사용 웹사이트입니다. PC와 휴대폰 화면을 모두 갖췄습니다.

들어 있는 화면
- 첫 화면: 추천 차량 배너, 차종별 대수, 새로 들어온 차
- 전체 매물: 차종·톤수·번호판으로 찾기
- 매물 상세: 사진, 연식, 주행거리, 가격
- 판매·매입 안내, 위탁판매, 특장차 수출, 구매 가이드
- 글 목록과 글 보기
- 직원 전용 화면: 손님이 남긴 연락받기 신청을 한곳에서 확인

상호·로고·사진·차량 자료는 포함되지 않습니다. 사는 분의 상호와 차량으로 바꿔 넣는 구조입니다.`,
      'HTML, CSS, JavaScript', JSON.stringify(['소스코드']),
      '제안용으로 만든 초안이라 실제로 운영한 적은 없고, 매출과 방문자 기록도 없습니다. 연락받기 신청을 저장하는 서버는 사는 분 계정에 새로 연결해야 합니다.', t, t);
    db.prepare("INSERT INTO meta (key, value) VALUES ('first_draft', ?)").run(t);
  })();
}
