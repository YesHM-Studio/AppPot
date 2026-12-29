// 임시 폴더에 새 자료로 서버를 띄워 전체 흐름을 확인한다. 실행: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apppot-')), port = 34000 + Math.floor(Math.random() * 2000), base = `http://127.0.0.1:${port}`;
const adminPw = crypto.randomBytes(12).toString('hex');
let srv;
const call = async (m, p, body, token) => {
  const form = body instanceof FormData;
  const r = await fetch(base + p, { method: m, headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && !form && { 'Content-Type': 'application/json' }) }, body: form ? body : body && JSON.stringify(body) });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; }
  return { s: r.status, d };
};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const listing = (o = {}, files = []) => {
  const f = new FormData();
  Object.entries({ kind: 'web', category: '업무·관리', title: '시험용 예약 사이트', summary: '시험을 위해 만든 매물입니다', description: '자세한 설명을 서른 글자 이상 적어야 통과하는 시험용 설명입니다.', price: '1,500,000', includes: '["소스코드","이상한값"]', owner_ok: '1', submit: '1', ...o }).forEach(([k, v]) => f.append(k, v));
  files.forEach(([b, n]) => f.append('images', new Blob([b]), n)); return f;
};
const join = async (id) => (await call('POST', '/api/auth/register', { login_id: id, password: 'password-' + id, name: '회원' + id, email: id + '@example.com', agree: true })).d.token;

before(async () => {
  srv = spawn(process.execPath, ['src/index.js'], { env: { ...process.env, PORT: port, DATA_DIR: dir, ADMIN_LOGIN: 'boss', ADMIN_PASSWORD: adminPw, NODE_ENV: 'test' }, stdio: ['ignore', 'pipe', 'inherit'] });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + '/health')).ok) return; } catch { /* 아직 */ } await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('서버가 켜지지 않음');
});
after(() => { srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); });

test('가입 → 등록 → 승인 → 문의 → 판매완료', async () => {
  const seller = await join('seller1'), buyer = await join('buyer1'), other = await join('other1');
  const boss = (await call('POST', '/api/auth/login', { login_id: 'boss', password: adminPw })).d.token;
  assert.ok(seller && buyer && boss);

  // 첫 매물은 관리자가 파는 매물로 공개되고, 미리보기가 열린다
  const first = (await call('GET', '/api/listings')).d;
  assert.equal(first.total, 1); assert.equal(first.items[0].visitors, 100); assert.equal(first.items[0].price, null);
  const truck = (await call('GET', '/api/listings/' + first.items[0].id)).d;
  assert.equal(truck.seller.official, true); assert.ok(truck.images.length >= 5); assert.equal(truck.revenue, null);
  assert.equal((await fetch(base + truck.images[0].url)).status, 200);
  const demo = await fetch(base + truck.demo_url); assert.equal(demo.status, 200); assert.equal(demo.headers.get('x-robots-tag'), 'noindex');
  assert.equal((await fetch(base + '/demo/none.html')).status, 404);
  assert.equal((await call('POST', '/api/listings', listing({ demo_url: '/demo/truck/' }), seller)).s, 400);
  const same = { kind: 'web', category: truck.category, title: truck.title, summary: truck.summary, description: truck.description, tech: truck.tech, demo_url: truck.demo_url, includes: JSON.stringify(truck.includes), visitors: '100', caution: truck.caution, price: '3,000,000' };
  assert.equal((await call('PUT', '/api/listings/' + truck.id, listing(same), boss)).d.status, 'live');   // 가격만 정하면 바로 반영
  assert.equal((await call('POST', `/api/listings/${truck.id}/status`, { status: 'hidden' }, boss)).d.status, 'hidden');
  assert.equal((await call('GET', '/api/listings')).d.total, 0);

  // 등록 규칙
  assert.equal((await call('POST', '/api/listings', listing())).s, 401);
  assert.equal((await call('POST', '/api/listings', listing({ owner_ok: '0' }), seller)).s, 400);
  assert.equal((await call('POST', '/api/listings', listing({ price: '' }), seller)).s, 400);
  assert.equal((await call('POST', '/api/listings', listing({ demo_url: 'javascript:alert(1)' }), seller)).s, 400);
  assert.equal((await call('POST', '/api/listings', listing({}, [['<script>', 'a.png']]), seller)).s, 400);
  const made = await call('POST', '/api/listings', listing({}, [[PNG, 'a.png'], [PNG, 'b.png']]), seller), id = made.d.id;
  assert.equal(made.s, 200); assert.equal(made.d.status, 'pending'); assert.equal(made.d.price, 1500000);
  assert.deepEqual(made.d.includes, ['소스코드']); assert.equal(made.d.images.length, 2);
  assert.equal((await fetch(base + made.d.images[0].url)).status, 200);

  // 승인 전에는 남이 못 본다
  assert.equal((await call('GET', '/api/listings/' + id, null, buyer)).s, 404);
  assert.equal((await call('POST', '/api/admin/listings/' + id, { action: 'approve' }, seller)).s, 403);
  assert.equal((await call('POST', '/api/admin/listings/' + id, { action: 'reject' }, boss)).s, 400);
  assert.equal((await call('POST', '/api/admin/listings/' + id, { action: 'approve' }, boss)).s, 200);
  assert.equal((await call('GET', '/api/listings?q=' + encodeURIComponent('예약 시험용'))).d.total, 1);
  assert.equal((await call('GET', '/api/listings?q=' + encodeURIComponent('%'))).d.total, 0);
  assert.equal((await call('GET', '/api/listings?max=1000000')).d.total, 0);
  const pub = (await call('GET', '/api/listings/' + id)).d;
  assert.equal(pub.mine, false); assert.ok(!('review_note' in pub) && !JSON.stringify(pub).includes('example.com'));

  // 찜·신고·문의
  assert.equal((await call('PUT', `/api/listings/${id}/favorite`, { on: true }, buyer)).d.favorites, 1);
  assert.equal((await call('POST', `/api/listings/${id}/report`, { reason: '허위' }, buyer)).s, 200);
  assert.equal((await call('POST', `/api/listings/${id}/report`, { reason: '허위' }, buyer)).s, 400);
  assert.equal((await call('POST', '/api/chat/rooms', { listing_id: id, body: '내 것' }, seller)).s, 400);
  const room = (await call('POST', '/api/chat/rooms', { listing_id: id, body: '안녕하세요' }, buyer)).d.id;
  assert.equal((await call('POST', '/api/chat/rooms', { listing_id: id }, buyer)).d.id, room);
  assert.equal((await call('GET', '/api/chat/rooms', null, seller)).d[0].unread, 1);
  assert.equal((await call('GET', `/api/chat/rooms/${room}/messages`, null, other)).s, 404);
  assert.equal((await call('GET', `/api/chat/rooms/${room}/messages`, null, boss)).s, 404);
  assert.equal((await call('GET', `/api/chat/rooms/${room}/messages`, null, seller)).d.length, 1);
  assert.equal((await call('GET', '/api/chat/rooms', null, seller)).d[0].unread, 0);
  const f = new FormData(); f.append('file', new Blob(['x']), '계약 초안.pdf');
  const m = (await call('POST', `/api/chat/rooms/${room}/files`, f, seller)).d;
  assert.equal(m.file_name, '계약 초안.pdf');
  assert.equal((await call('GET', `/api/chat/rooms/${room}/files/${m.id}`, null, other)).s, 404);
  assert.equal((await call('GET', `/api/chat/rooms/${room}/files/${m.id}`, null, buyer)).s, 200);
  const bad = new FormData(); bad.append('file', new Blob(['x']), 'a.html');
  assert.equal((await call('POST', `/api/chat/rooms/${room}/files`, bad, seller)).s, 400);

  // 가격만 바꾸면 그대로 공개, 내용을 바꾸면 다시 확인
  assert.equal((await call('PUT', '/api/listings/' + id, listing({ price: '1200000' }), buyer)).s, 404);
  assert.equal((await call('PUT', '/api/listings/' + id, listing({ price: '1200000' }), seller)).d.status, 'live');
  assert.equal((await call('PUT', '/api/listings/' + id, listing({ price: '1200000', title: '바꾼 예약 사이트' }), seller)).d.status, 'pending');
  await call('POST', '/api/admin/listings/' + id, { action: 'approve' }, boss);
  const keep = JSON.stringify([pub.images[1].id]);
  assert.equal((await call('PUT', '/api/listings/' + id, listing({ keep }), seller)).d.images.length, 1);
  await call('POST', '/api/admin/listings/' + id, { action: 'approve' }, boss);
  assert.equal((await call('POST', `/api/listings/${id}/status`, { status: 'sold' }, seller)).d.status, 'sold');
  assert.equal((await call('POST', '/api/chat/rooms', { listing_id: id, body: 'x' }, other)).s, 400);
  assert.equal((await call('GET', '/api/listings')).d.total, 0);
  assert.equal((await call('GET', '/api/listings?status=sold')).d.total, 1);

  // 탈퇴하면 매물·사진이 내려가고, 두 사람 모두 탈퇴하면 대화와 파일도 지워진다
  const left = (await call('GET', '/api/listings/' + id)).d.images[0].url;
  assert.equal((await fetch(base + left)).status, 200);
  assert.equal((await call('POST', '/api/auth/withdraw', { password: 'password-seller1' }, seller)).s, 200);
  assert.equal((await call('GET', '/api/listings/' + id)).s, 404);
  assert.notEqual((await fetch(base + left)).headers.get('content-type'), 'image/png');
  assert.equal((await call('GET', '/api/chat/rooms', null, buyer)).d[0].other, '탈퇴한 회원');
  assert.equal(fs.readdirSync(path.join(dir, 'uploads/chat')).length, 1);
  assert.equal((await call('POST', '/api/auth/withdraw', { password: 'password-buyer1' }, buyer)).s, 200);
  assert.equal(fs.readdirSync(path.join(dir, 'uploads/chat')).length, 0);
});

test('계정 보호', async () => {
  const t = await join('guard1'), boss = (await call('POST', '/api/auth/login', { login_id: 'boss', password: adminPw })).d.token;
  assert.equal((await call('GET', '/api/admin/users', null, t)).s, 403);
  assert.equal((await call('POST', '/api/auth/register', { login_id: 'GUARD1', password: 'password1', name: '중복', email: 'a@b.co', agree: true })).s, 400);
  const next = (await call('POST', '/api/auth/password', { current: 'password-guard1', next: 'new-password-9' }, t)).d.token;
  assert.equal((await call('GET', '/api/auth/me', null, t)).s, 401);       // 비밀번호를 바꾸면 옛 로그인은 끊긴다
  assert.equal((await call('GET', '/api/auth/me', null, next)).s, 200);
  const u = (await call('GET', '/api/admin/users', null, boss)).d.find((x) => x.login_id === 'guard1');
  assert.ok(!('password' in u));
  await call('POST', `/api/admin/users/${u.id}/suspend`, { on: true }, boss);
  assert.equal((await call('GET', '/api/auth/me', null, next)).s, 401);
  assert.equal((await call('POST', '/api/auth/login', { login_id: 'guard1', password: 'new-password-9' })).s, 403);
  await call('POST', `/api/admin/users/${u.id}/suspend`, { on: false }, boss);
  const tmp = (await call('POST', `/api/admin/users/${u.id}/temp-password`, {}, boss)).d.password;
  const again = (await call('POST', '/api/auth/login', { login_id: 'guard1', password: tmp })).d.token;
  assert.equal((await call('POST', '/api/auth/withdraw', { password: tmp }, again)).s, 200);
  assert.equal((await call('POST', '/api/auth/login', { login_id: 'guard1', password: tmp })).s, 401);
  let last; for (let i = 0; i < 12; i++) last = await call('POST', '/api/auth/login', { login_id: 'boss', password: 'wrong' });
  assert.equal(last.s, 429);
});
