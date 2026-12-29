import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { KIND, ago, day, won } from '../lib/format';
import { Badge, Cover, Empty, Loading, useTitle, useUI } from '../components/ui';

export default function Admin() {
  const [sp, setSp] = useSearchParams(), tab = sp.get('t') || 'pending', [s, setS] = useState(null), [rows, setRows] = useState(null), { toast, ask } = useUI();
  useTitle('관리자');
  const path = { pending: '/admin/listings?status=pending', all: '/admin/listings?status=all', users: '/admin/users', reports: '/admin/reports' }[tab];
  const load = () => Promise.all([api('/admin/summary'), api(path)]).then(([a, b]) => { setS(a); setRows(b); }).catch((e) => toast(e.message));
  useEffect(() => { setRows(null); load(); }, [tab]);
  const run = async (p, body, msg) => { try { const r = await api(p, { method: 'POST', body }); await load(); if (msg) toast(msg); return r; } catch (e) { toast(e.message); } };
  const reject = async (l) => { const note = await ask({ title: '수정을 요청할까요?', body: '적은 내용이 판매자에게 그대로 보여요.', input: true, required: true, label: '예: 화면 사진을 한 장 이상 넣어 주세요.', ok: '보내기' }); if (note) run('/admin/listings/' + l.id, { action: 'reject', note }, '수정을 요청했어요.'); };
  const temp = async (u) => { if (!(await ask({ title: `${u.name} 님의 임시 비밀번호를 만들까요?`, body: '먼저 본인인지 확인하세요. 지금 비밀번호는 더 못 써요.', ok: '만들기' }))) return; const r = await run(`/admin/users/${u.id}/temp-password`, {}); if (r) ask({ title: '임시 비밀번호', body: '이 창을 닫으면 다시 볼 수 없어요. 본인에게 전달하고 바꾸게 해 주세요.', code: r.password, only: true }); };
  const T = [['pending', '확인 대기', s?.pending], ['all', '전체 매물', s && s.live + s.sold], ['users', '회원', s?.members], ['reports', '신고', s?.reports]];
  return <div className="wrap page">
    <h1 className="pt">관리자</h1>
    <div className="tabl" role="tablist">{T.map(([k, t, n]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setSp({ t: k })}>{t}{n > 0 && <i>{n}</i>}</button>)}</div>
    {!rows ? <Loading /> : !rows.length ? <Empty icon="check" title={{ pending: '확인할 매물이 없어요', reports: '들어온 신고가 없어요' }[tab] || '아직 없어요'} />
      : tab === 'users' ? <ul className="rows">{rows.map((u) => <li key={u.id} className="box"><span><b>{u.name}</b> <small>{u.login_id}{u.role === 'admin' && ' · 관리자'}</small><small>{u.email || '이메일 없음'} · {day(u.created_at)} 가입 · 매물 {u.listings}개{u.status === 'suspended' && ' · 이용 정지'}</small></span>{u.role !== 'admin' && <span className="mb"><button className="btn soft sm" onClick={() => temp(u)}>임시 비밀번호</button><button className="btn soft sm" onClick={async () => { const on = u.status !== 'suspended'; if (on && !(await ask({ title: `${u.name} 님을 정지할까요?`, body: '로그인이 막히고 공개된 매물이 숨겨져요.', ok: '정지하기', danger: true }))) return; run(`/admin/users/${u.id}/suspend`, { on }, on ? '정지했어요.' : '정지를 풀었어요.'); }}>{u.status === 'suspended' ? '정지 풀기' : '정지'}</button></span>}</li>)}</ul>
        : tab === 'reports' ? <ul className="rows">{rows.map((r) => <li key={r.id} className="box"><span><Link to={'/listing/' + r.listing_id}><b>{r.title}</b></Link><small>{r.reason}{r.detail && ` — ${r.detail}`}</small><small>{r.reporter} · {ago(r.created_at)}</small></span>{r.status === 'open' ? <span className="mb"><button className="btn soft sm" onClick={() => run(`/admin/reports/${r.id}/done`, {}, '처리했어요.')}>처리 완료</button></span> : <em className="badge">처리됨</em>}</li>)}</ul>
          : <ul className="rows">{rows.map((l) => <li key={l.id} className="box"><Link to={'/listing/' + l.id} className="mi"><span className="thumb"><Cover item={l} /></span><span><Badge s={l.status} /><strong>{l.title}</strong><span className="price">{won(l.price)}</span><small>{KIND[l.kind]} · {l.category} · {l.seller_name}({l.seller_login}) · {ago(l.updated_at)}</small></span></Link><span className="mb">{['pending', 'rejected'].includes(l.status) && <button className="btn pri sm" onClick={() => run('/admin/listings/' + l.id, { action: 'approve' }, '공개했어요.')}>공개하기</button>}{l.status !== 'rejected' && l.status !== 'sold' && <button className="btn soft sm" onClick={() => reject(l)}>{l.status === 'pending' ? '수정 요청' : '내리고 수정 요청'}</button>}</span></li>)}</ul>}
  </div>;
}
