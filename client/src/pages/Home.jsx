import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import Icon, { CAT_ICON, CATEGORIES } from '../components/Icon';
import { Empty, Grid, Loading, useTitle } from '../components/ui';

export function SearchBar({ q = '', onGo }) {
  const [v, setV] = useState(q);
  useEffect(() => setV(q), [q]);
  return <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); onGo(v.trim()); }}>
    <Icon n="search" /><input type="search" aria-label="매물 검색" placeholder="예약, 쇼핑몰, 커뮤니티…" value={v} onChange={(e) => setV(e.target.value)} enterKeyHint="search" /><button className="btn pri sm">검색</button>
  </form>;
}

export default function Home() {
  const [d, setD] = useState(null), [err, setErr] = useState(''), go = useNavigate();
  useTitle('');
  useEffect(() => { api('/listings').then(setD).catch((e) => setErr(e.message)); }, []);
  return <>
    <section className="hero">
      <div className="wrap">
        <div>
          <h1>운영하던 사이트와 앱,<br />여기서 사고팝니다</h1>
          <p>소스코드부터 도메인까지, 무엇을 넘겨받는지 적힌 매물만 올라옵니다.</p>
          <SearchBar onGo={(q) => go('/listings' + (q ? '?q=' + encodeURIComponent(q) : ''))} />
        </div>
        <ul className="cats">{CATEGORIES.map((c) => <li key={c}><Link to={'/listings?category=' + encodeURIComponent(c)}><Icon n={CAT_ICON[c]} s={26} />{c}</Link></li>)}</ul>
      </div>
    </section>

    <section className="wrap sec">
      <div className="sec-h"><h2>새로 올라온 매물</h2>{d?.total > 0 && <Link to="/listings">전체 {d.total}개 보기</Link>}</div>
      {err ? <Empty icon="x" title="매물을 불러오지 못했어요"><p>{err}</p></Empty> : !d ? <Loading /> : d.items.length ? <Grid items={d.items.slice(0, 8)} />
        : <Empty icon="web" title="아직 공개된 매물이 없어요"><p>운영하던 사이트나 앱이 있다면 첫 매물로 올려 보세요.</p><Link className="btn pri" to="/sell">매물 올리기</Link></Empty>}
    </section>

    <section className="wrap sec">
      <div className="sec-h"><h2>거래는 이렇게 진행돼요</h2></div>
      <ol className="steps">
        <li><b>매물 확인</b><p>포함되는 것, 운영 기간, 주의할 점을 보고 고릅니다.</p></li>
        <li><b>채팅 문의</b><p>화면 공유나 매출 증빙을 판매자에게 직접 요청합니다.</p></li>
        <li><b>계약과 대금</b><p>계약서를 쓰고, 금액이 크면 에스크로를 씁니다.</p></li>
        <li><b>넘겨받기</b><p>소스코드·도메인·계정을 받고 작동을 확인합니다.</p></li>
      </ol>
      <p className="note">앱팟은 대금을 대신 받거나 보관하지 않습니다. <Link to="/guide">안전하게 거래하는 방법</Link>을 먼저 읽어 주세요.</p>
    </section>

    <section className="wrap sec">
      <div className="sellbox"><div><h2>안 쓰는 사이트, 그냥 닫지 마세요</h2><p>등록은 무료예요. 내용을 확인한 뒤 공개해 드립니다.</p></div><Link className="btn white" to="/sell">내 사이트 팔기</Link></div>
    </section>
  </>;
}
