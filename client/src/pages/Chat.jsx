import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { STATUS, ago, clock, day, won } from '../lib/format';
import Icon from '../components/Icon';
import { Empty, Loading, useTitle, useUI } from '../components/ui';

export default function Chat() {
  const { id } = useParams(), { onMessage, refreshUnread } = useAuth(), [rooms, setRooms] = useState(null), [err, setErr] = useState('');
  useTitle('채팅');
  const load = () => api('/chat/rooms').then(setRooms).catch((e) => setErr(e.message));
  useEffect(() => { load(); return onMessage(load); }, [onMessage]);
  if (err) return <div className="wrap page"><Empty icon="x" title="채팅을 불러오지 못했어요"><p>{err}</p></Empty></div>;
  if (!rooms) return <Loading />;
  if (!rooms.length) return <div className="wrap page"><h1 className="pt">채팅</h1><Empty icon="chat" title="나눈 대화가 없어요"><p>마음에 드는 매물에서 “문의하기”를 누르면 대화가 시작돼요.</p><Link className="btn pri" to="/listings">매물 보기</Link></Empty></div>;
  const cur = rooms.find((r) => r.id === id);
  return <div className={'wrap chat' + (id ? ' open' : '')}>
    <section className="rooms" aria-label="대화 목록"><h1>채팅</h1><ul>{rooms.map((r) => <li key={r.id}><Link to={'/chat/' + r.id} aria-current={r.id === id || undefined}><span><b>{r.other}</b><small>{ago(r.last_at)}</small></span><span className="rt">{r.title}</span><span><em>{r.last}</em>{r.unread > 0 && r.id !== id && <i className="n">{r.unread}</i>}</span></Link></li>)}</ul></section>
    <section className="room">{!id ? <Empty icon="chat" title="대화를 골라 주세요" /> : !cur ? <Empty icon="x" title="대화를 찾을 수 없어요" /> : <Room key={id} r={cur} after={() => { load(); refreshUnread(); }} />}</section>
  </div>;
}

function Room({ r, after }) {
  const { user, onMessage } = useAuth(), { toast } = useUI(), go = useNavigate(), [ms, setMs] = useState(null), [t, setT] = useState(''), [busy, setBusy] = useState(false), box = useRef(), file = useRef(), area = useRef();
  const push = (m) => setMs((x) => (x && !x.some((y) => y.id === m.id) ? [...x, m] : x));
  useEffect(() => { api(`/chat/rooms/${r.id}/messages`).then((d) => { setMs(d); after(); }).catch((e) => toast(e.message)); return onMessage((m) => { if (m.room_id !== r.id) return; push(m); if (m.sender_id !== user.id && !document.hidden) api(`/chat/rooms/${r.id}/read`, { method: 'POST' }).then(after).catch(() => {}); }); }, [r.id]);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [ms]);
  const send = async (e) => { e?.preventDefault(); const body = t.trim(); if (!body || busy) return; setBusy(true); try { push(await api(`/chat/rooms/${r.id}/messages`, { method: 'POST', body: { body } })); setT(''); area.current.style.height = ''; } catch (x) { toast(x.message); } setBusy(false); area.current?.focus(); };
  const attach = async (f) => { if (!f) return; if (f.size > 20 * 1024 * 1024) return toast('파일은 20MB까지 보낼 수 있어요.'); setBusy(true); try { const b = new FormData(); b.append('file', f); push(await api(`/chat/rooms/${r.id}/files`, { method: 'POST', body: b })); } catch (x) { toast(x.message); } setBusy(false); file.current.value = ''; };
  const get = async (m) => { try { const b = await (await api(`/chat/rooms/${r.id}/files/${m.id}`, { raw: true })).blob(), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = m.file_name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } catch (x) { toast(x.message); } };
  let last = '';
  return <>
    <header className="rh"><button className="ib back" aria-label="대화 목록으로" onClick={() => go('/chat')}><Icon n="left" /></button><Link to={'/listing/' + r.listing_id}><b>{r.other}</b><small>{r.title} · {won(r.price)}{r.status !== 'live' && ` · ${STATUS[r.status]}`}</small></Link></header>
    <div className="msgs" ref={box} aria-live="polite">
      <p className="safe">다른 메신저로 옮기자고 하거나 돈을 먼저 보내라고 하면 조심하세요. <Link to="/guide">안전 거래 안내</Link></p>
      {!ms ? <Loading /> : ms.map((m) => { const d = day(m.created_at), nd = d !== last; last = d; return <div key={m.id}>{nd && <p className="dday">{d}</p>}<div className={'m' + (m.sender_id === user.id ? ' me' : '')}>{m.file_name ? <button className="bub file" onClick={() => get(m)}><Icon n="clip" s={18} />{m.file_name}</button> : <p className="bub">{m.body}</p>}<time>{clock(m.created_at)}</time></div></div>; })}
    </div>
    <form className="mf" onSubmit={send}><button type="button" className="ib" aria-label="파일 보내기" disabled={busy} onClick={() => file.current.click()}><Icon n="clip" /></button><input ref={file} type="file" hidden onChange={(e) => attach(e.target.files[0])} /><textarea ref={area} rows={1} aria-label="메시지" placeholder="메시지 보내기" maxLength={2000} value={t} onChange={(e) => { setT(e.target.value); e.target.style.height = ''; e.target.style.height = Math.min(120, e.target.scrollHeight) + 'px'; }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); send(); } }} /><button className="ib go" aria-label="보내기" disabled={!t.trim() || busy}><Icon n="send" /></button></form>
  </>;
}
