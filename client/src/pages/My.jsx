import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, token } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ago, won } from '../lib/format';
import { Badge, Cover, Empty, Grid, Loading, useTitle, useUI } from '../components/ui';

const TABS = [['', '내 매물'], ['fav', '찜한 매물'], ['me', '내 정보']];
export default function My() {
  const { user, leave } = useAuth(), [sp, setSp] = useSearchParams(), tab = sp.get('t') || '';
  useTitle('내 앱팟');
  return <div className="wrap page">
    <div className="me"><div><h1 className="pt">{user.name}</h1><p className="pd">{user.login_id}</p></div><div className="me-r">{user.role === 'admin' && <Link className="btn soft sm" to="/admin">관리자 화면</Link>}<button className="btn soft sm" onClick={leave}>로그아웃</button></div></div>
    <div className="tabl" role="tablist">{TABS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setSp(k ? { t: k } : {})}>{t}</button>)}</div>
    {tab === 'fav' ? <Favs /> : tab === 'me' ? <Info /> : <Mine />}
  </div>;
}

function Mine() {
  const { toast, ask } = useUI(), [d, setD] = useState(null), [err, setErr] = useState('');
  const load = () => api('/listings/mine').then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const move = async (l, status, q) => { if (q && !(await ask(q))) return; try { await api(`/listings/${l.id}/status`, { method: 'POST', body: { status } }); await load(); toast('바꿨어요.'); } catch (e) { toast(e.message); } };
  if (err) return <Empty icon="x" title="불러오지 못했어요"><p>{err}</p></Empty>;
  if (!d) return <Loading />;
  if (!d.length) return <Empty icon="web" title="올린 매물이 없어요"><p>운영하던 사이트나 앱을 올려 보세요. 등록은 무료예요.</p><Link className="btn pri" to="/sell">매물 올리기</Link></Empty>;
  const SOLD = { title: '판매완료로 바꿀까요?', body: '바꾼 뒤에는 되돌리거나 고칠 수 없어요.', ok: '판매완료' };
  return <ul className="mine">{d.map((l) => <li key={l.id} className="box">
    <Link to={'/listing/' + l.id} className="mi"><span className="thumb"><Cover item={l} /></span><span><Badge s={l.status} /><strong>{l.title}</strong><span className="price">{l.price === null && !l.negotiable ? '가격 미정' : won(l.price)}</span><small>본 횟수 {l.views} · 찜 {l.favorites} · 채팅 {l.chats} · {ago(l.updated_at)}</small></span></Link>
    {l.status === 'rejected' && l.review_note && <p className="tip"><b>수정할 점</b> {l.review_note}</p>}
    <div className="mb">
      {l.status !== 'sold' && <Link className="btn soft sm" to={'/sell/' + l.id}>{['draft', 'rejected'].includes(l.status) ? '이어서 적기' : '고치기'}</Link>}
      {l.status === 'live' && <button className="btn soft sm" onClick={() => move(l, 'reserved')}>예약중으로</button>}
      {l.status === 'reserved' && <button className="btn soft sm" onClick={() => move(l, 'live')}>판매중으로</button>}
      {['live', 'reserved'].includes(l.status) && <><button className="btn soft sm" onClick={() => move(l, 'sold', SOLD)}>판매완료</button><button className="btn soft sm" onClick={() => move(l, 'hidden')}>숨기기</button></>}
      {l.status === 'hidden' && <button className="btn soft sm" onClick={() => move(l, 'pending')}>다시 공개 신청</button>}
      {l.status === 'pending' && <button className="btn soft sm" onClick={() => move(l, 'draft')}>신청 취소</button>}
    </div></li>)}</ul>;
}
function Favs() {
  const [d, setD] = useState(null), [err, setErr] = useState('');
  useEffect(() => { api('/listings/favorites').then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <Empty icon="x" title="불러오지 못했어요"><p>{err}</p></Empty>;
  return !d ? <Loading /> : d.length ? <Grid items={d} /> : <Empty icon="heart" title="찜한 매물이 없어요"><Link className="btn pri" to="/listings">매물 보기</Link></Empty>;
}
function Info() {
  const { user, setUser, enter, leave } = useAuth(), { toast, ask } = useUI(), [f, setF] = useState({ name: user.name, email: user.email || '' }), [p, setP] = useState({ current: '', next: '' });
  const go = (fn) => async (e) => { e.preventDefault(); try { await fn(); } catch (x) { toast(x.message); } };
  return <div className="info">
    <form className="box" onSubmit={go(async () => { setUser(await api('/auth/me', { method: 'PATCH', body: f })); toast('저장했어요.'); })}><h2>내 정보</h2>
      <div className="fd"><label htmlFor="i-n">이름(별명)</label><input id="i-n" className="in" value={f.name} maxLength={20} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
      <div className="fd"><label htmlFor="i-e">이메일</label><input id="i-e" className="in" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div><button className="btn pri">저장</button></form>
    <form className="box" onSubmit={go(async () => { const d = await api('/auth/password', { method: 'POST', body: p }); enter({ token: d.token, user }); setP({ current: '', next: '' }); toast('비밀번호를 바꿨어요. 다른 기기에서는 다시 로그인해야 해요.'); })}><h2>비밀번호 바꾸기</h2>
      <input type="text" autoComplete="username" value={user.login_id} readOnly hidden />
      <div className="fd"><label htmlFor="i-c">지금 비밀번호</label><input id="i-c" className="in" type="password" autoComplete="current-password" value={p.current} onChange={(e) => setP({ ...p, current: e.target.value })} required /></div>
      <div className="fd"><label htmlFor="i-x">새 비밀번호 <small>8자 이상</small></label><input id="i-x" className="in" type="password" autoComplete="new-password" minLength={8} value={p.next} onChange={(e) => setP({ ...p, next: e.target.value })} required /></div><button className="btn pri">바꾸기</button></form>
    {user.role !== 'admin' && <button className="report" onClick={go(async () => { const pw = await ask({ title: '앱팟을 탈퇴할까요?', body: '매물은 모두 내려가고 개인정보는 지워져요. 되돌릴 수 없어요.', input: 'password', label: '비밀번호', required: true, ok: '탈퇴하기', danger: true }); if (!pw) return; await api('/auth/withdraw', { method: 'POST', body: { password: pw } }); leave(); toast('탈퇴했어요.'); })}>회원 탈퇴</button>}
  </div>;
}
