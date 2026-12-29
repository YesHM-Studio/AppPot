import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon, { CAT_ICON } from './Icon';
import { KIND, STATUS, won, ran } from '../lib/format';

const Ctx = createContext(null);
export const useUI = () => useContext(Ctx);

// 알림(toast)과 확인창(ask)을 화면 어디서나 쓴다. ask 는 확인하면 true(입력칸이 있으면 적은 글), 취소하면 null.
export function UIProvider({ children }) {
  const [toastText, setToast] = useState(''), [on, setOn] = useState(false), [dlg, setDlg] = useState(null), t = useRef();
  const toast = useCallback((m) => { setToast(m); setOn(true); clearTimeout(t.current); t.current = setTimeout(() => setOn(false), 3200); }, []);
  const ask = useCallback((o) => new Promise((done) => setDlg({ ...o, done })), []);
  const v = useMemo(() => ({ toast, ask }), [toast, ask]);
  const close = (r) => { dlg.done(r); setDlg(null); };
  return <Ctx.Provider value={v}>{children}{dlg && <Dialog d={dlg} close={close} />}<div className="toast" role="status" data-on={on || undefined}>{toastText}</div></Ctx.Provider>;
}

function Dialog({ d, close }) {
  const ref = useRef(), [text, setText] = useState(''), [pick, setPick] = useState(d.choices?.[0]);
  useEffect(() => { ref.current.showModal(); }, []);
  const ok = (e) => { e.preventDefault(); if (d.input && d.required && !text.trim()) return; close(d.choices ? { pick, text: text.trim() } : d.input ? text.trim() || true : true); };
  return (
    <dialog ref={ref} className="dlg" aria-labelledby="dlg-t" onCancel={(e) => { e.preventDefault(); close(null); }} onClick={(e) => e.target === ref.current && close(null)}>
      <form onSubmit={ok}>
        <h2 id="dlg-t">{d.title}</h2>
        {d.body && <p>{d.body}</p>}
        {d.code && <output className="code">{d.code}</output>}
        {d.choices && <div className="radios">{d.choices.map((c) => <label key={c}><input type="radio" name="dlg-c" checked={pick === c} onChange={() => setPick(c)} />{c}</label>)}</div>}
        {d.input && (d.input === 'password'
          ? <input className="in" type="password" autoComplete="current-password" aria-label={d.label} placeholder={d.label} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          : <textarea className="in" rows={4} aria-label={d.label} placeholder={d.label} value={text} onChange={(e) => setText(e.target.value)} autoFocus={!d.choices} />)}
        <div className="row2">{!d.only && <button type="button" className="btn soft" onClick={() => close(null)}>취소</button>}<button className={'btn ' + (d.danger ? 'danger' : 'pri')}>{d.ok || '확인'}</button></div>
      </form>
    </dialog>
  );
}

// 사진을 자르지 않고 다 보여 준다. 남는 자리는 같은 사진을 흐리게 깔아 채운다.
export function Photo({ src, alt = '', eager }) {
  const loading = eager ? 'eager' : 'lazy';
  return <><img className="blur" src={src} alt="" aria-hidden="true" loading={loading} /><img className="full" src={src} alt={alt} loading={loading} /></>;
}

export function Cover({ item, eager }) {
  if (item.image) return <Photo src={item.image} eager={eager} />;
  return <span className={'cover k-' + item.kind}><Icon n={CAT_ICON[item.category] || 'more'} s={44} /><b>{item.category}</b></span>;
}

export function Card({ item }) {
  const off = item.status === 'reserved' || item.status === 'sold';
  const facts = [ran(item.started_ym) && `운영 ${ran(item.started_ym)}`, item.revenue ? `월 매출 ${won(item.revenue)}` : null, item.visitors ? `월 방문 ${item.visitors.toLocaleString()}명` : null, item.domain_mode === 'include' ? '도메인 포함' : null].filter(Boolean).slice(0, 3);
  return (
    <Link to={'/listing/' + item.id} className={'card' + (item.status === 'sold' ? ' sold' : '')}>
      <span className="thumb"><Cover item={item} />{off && <em className={'st ' + item.status}>{STATUS[item.status]}</em>}</span>
      <span className="cb">
        <small>{KIND[item.kind]} · {item.category}</small>
        <strong>{item.title}</strong>
        <span className="price">{won(item.price)}{item.price !== null && item.negotiable && <i>제안 가능</i>}</span>
        {facts.length > 0 && <span className="facts">{facts.map((f) => <span key={f}>{f}</span>)}</span>}
      </span>
    </Link>
  );
}
export const Grid = ({ items }) => <ul className="grid">{items.map((i) => <li key={i.id}><Card item={i} /></li>)}</ul>;
export const Empty = ({ icon = 'list', title, children }) => <div className="empty"><Icon n={icon} s={34} /><h2>{title}</h2>{children}</div>;
export const Loading = () => <div className="loading" role="status" aria-label="불러오는 중"><i /><i /><i /></div>;
export const Badge = ({ s }) => <em className={'badge b-' + s}>{STATUS[s]}</em>;
export function useTitle(t) { useEffect(() => { document.title = t ? `${t} - 앱팟` : '앱팟 - 중고 사이트·앱 거래'; }, [t]); }
