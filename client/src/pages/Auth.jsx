import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTitle } from '../components/ui';

function Pw({ id, value, onChange, ...p }) {
  const [on, setOn] = useState(false);
  return <span className="pw"><input id={id} className="in" type={on ? 'text' : 'password'} value={value} onChange={onChange} required {...p} /><button type="button" aria-pressed={on} onClick={() => setOn(!on)}>{on ? '숨기기' : '보기'}</button></span>;
}
const from = (loc) => loc.state?.from || '/';

export function Login() {
  const { user, enter } = useAuth(), loc = useLocation(), [f, setF] = useState({ login_id: '', password: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useTitle('로그인');
  if (user) return <Navigate to={from(loc)} replace />;
  const go = async (e) => { e.preventDefault(); setErr(''); setBusy(true); try { enter(await api('/auth/login', { method: 'POST', body: f })); } catch (x) { setErr(x.message); setBusy(false); } };
  return <div className="auth"><form className="box" onSubmit={go}><h1>로그인</h1>
    <div className="fd"><label htmlFor="a-i">아이디</label><input id="a-i" className="in" autoComplete="username" autoCapitalize="none" value={f.login_id} onChange={(e) => setF({ ...f, login_id: e.target.value })} required /></div>
    <div className="fd"><label htmlFor="a-p">비밀번호</label><Pw id="a-p" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
    {err && <p className="err" role="alert">{err}</p>}<button className="btn pri" disabled={busy}>{busy ? '확인 중…' : '로그인'}</button>
    <p className="al"><Link to="/register" state={loc.state}>회원가입</Link><Link to="/find-password">비밀번호를 잊었어요</Link></p></form></div>;
}

export function Register() {
  const { user, enter } = useAuth(), loc = useLocation(), [f, setF] = useState({ login_id: '', password: '', name: '', email: '', agree: false }), [err, setErr] = useState(''), [idMsg, setIdMsg] = useState(null), [busy, setBusy] = useState(false);
  useTitle('회원가입');
  if (user) return <Navigate to={from(loc)} replace />;
  const T = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const check = async () => { if (!f.login_id) return setIdMsg(null); try { const r = await api('/auth/check-id/' + encodeURIComponent(f.login_id)); setIdMsg(r.available ? [true, '쓸 수 있는 아이디예요.'] : [false, '이미 사용 중인 아이디예요.']); } catch (x) { setIdMsg([false, x.message]); } };
  const go = async (e) => { e.preventDefault(); setErr(''); setBusy(true); try { enter(await api('/auth/register', { method: 'POST', body: f })); } catch (x) { setErr(x.message); setBusy(false); } };
  return <div className="auth"><form className="box" onSubmit={go}><h1>회원가입</h1>
    <div className="fd"><label htmlFor="r-i">아이디 <small>영문·숫자 4~20자</small></label><input id="r-i" className="in" autoComplete="username" autoCapitalize="none" maxLength={20} {...T('login_id')} onBlur={check} required />{idMsg && <p className={idMsg[0] ? 'okm' : 'err'} role="status">{idMsg[1]}</p>}</div>
    <div className="fd"><label htmlFor="r-p">비밀번호 <small>8자 이상</small></label><Pw id="r-p" autoComplete="new-password" minLength={8} {...T('password')} /></div>
    <div className="fd"><label htmlFor="r-n">이름(별명) <small>다른 회원에게 보여요</small></label><input id="r-n" className="in" autoComplete="nickname" maxLength={20} {...T('name')} required /></div>
    <div className="fd"><label htmlFor="r-e">이메일 <small>계정 확인용, 공개되지 않아요</small></label><input id="r-e" className="in" type="email" autoComplete="email" {...T('email')} required /></div>
    <label className="ck"><input type="checkbox" checked={f.agree} onChange={(e) => setF({ ...f, agree: e.target.checked })} required /><span><Link to="/terms" target="_blank">이용약관</Link>과 <Link to="/privacy" target="_blank">개인정보 수집·이용</Link>에 동의해요. (필수)</span></label>
    {err && <p className="err" role="alert">{err}</p>}<button className="btn pri" disabled={busy}>{busy ? '가입 중…' : '가입하기'}</button>
    <p className="al"><Link to="/login" state={loc.state}>이미 회원이에요</Link></p></form></div>;
}

export function FindPassword() {
  useTitle('비밀번호 찾기');
  return <div className="auth"><div className="box"><h1>비밀번호 찾기</h1><p className="desc">고객센터로 전화해 아이디와 가입한 이메일을 알려 주세요. 본인 확인 뒤 임시 비밀번호를 드려요.</p><a className="btn pri" href="tel:01044908305">010-4490-8305</a><p className="al"><Link to="/login">로그인으로 돌아가기</Link></p></div></div>;
}
