import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { useAuth } from '../lib/auth';

const Logo = () => <Link to="/" className="logo" aria-label="앱팟 첫 화면"><svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M5 12h22l-2 13.500a3.500 3.500 0 0 1-3.500 3H10.500a3.500 3.500 0 0 1-3.500-3z" fill="#3182F6" /><path d="M10.500 12V9.500a5.500 5.500 0 0 1 11 0V12" fill="none" stroke="#1B64DA" strokeWidth="2.800" strokeLinecap="round" /><path d="M12.500 21.500 15.200 24l4.800-5.200" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" /></svg><b>앱팟</b></Link>;

export default function Layout() {
  const { user, unread } = useAuth(), { pathname } = useLocation();
  const inRoom = /^\/chat\/./.test(pathname), inSell = pathname.startsWith('/sell'), inItem = pathname.startsWith('/listing/');
  const n = unread > 99 ? '99+' : unread;
  return (
    <div className={'app' + (inRoom ? ' in-room' : '') + (inSell || inItem ? ' no-tab' : '')}>
      <a className="skip" href="#main">본문으로 건너뛰기</a>
      <header className="top">
        <div className="wrap">
          <Logo />
          <nav aria-label="주 메뉴"><NavLink to="/listings">매물 보기</NavLink><NavLink to="/guide">안전 거래 안내</NavLink>{user?.role === 'admin' && <NavLink to="/admin">관리자</NavLink>}</nav>
          <div className="top-r">
            {user ? <><NavLink to="/chat" className="tl">채팅{unread > 0 && <i className="n" aria-label={`새 메시지 ${n}개`}>{n}</i>}</NavLink><NavLink to="/my" className="tl">내 앱팟</NavLink></>
              : <><Link to="/login" className="tl">로그인</Link><Link to="/register" className="tl hide-s">회원가입</Link></>}
            <Link to="/sell" className="btn pri sm hide-s">내 사이트 팔기</Link>
          </div>
        </div>
      </header>
      <main id="main"><Outlet /></main>
      <footer className="foot">
        <div className="wrap">
          <nav aria-label="하단 메뉴"><Link to="/guide">안전 거래 안내</Link><Link to="/terms">이용약관</Link><Link to="/privacy"><b>개인정보처리방침</b></Link></nav>
          <p>앱팟은 통신판매중개자로, 회원이 올린 매물의 거래 당사자가 아닙니다. 그 매물과 거래에 대한 책임은 판매자와 구매자에게 있습니다. ‘앱팟 직접 판매’라고 적힌 매물은 앱팟이 판매자입니다.</p>
          <p>PixelStudio · 대표 강숙희 · 사업자등록번호 424-11-02587 · 통신판매업신고 제 2023-대전유성-1254호 · 고객센터 <a href="tel:01044908305">010-4490-8305</a></p>
          <p>© AppPot</p>
        </div>
      </footer>
      <nav className="tabs" aria-label="바로가기">
        <NavLink to="/" end><Icon n="home" />홈</NavLink>
        <NavLink to="/listings"><Icon n="search" />매물</NavLink>
        <NavLink to="/sell" className="mid"><span><Icon n="plus" s={24} /></span>팔기</NavLink>
        <NavLink to="/chat"><Icon n="chat" />채팅{unread > 0 && <i className="n">{n}</i>}</NavLink>
        <NavLink to={user ? '/my' : '/login'}><Icon n="user" />{user ? '내 앱팟' : '로그인'}</NavLink>
      </nav>
    </div>
  );
}
