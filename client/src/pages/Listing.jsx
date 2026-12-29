import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { DOMAIN, KIND, STATUS, ago, day, ran, won } from '../lib/format';
import Icon from '../components/Icon';
import { Badge, Cover, Empty, Loading, useTitle, useUI } from '../components/ui';

const ALL = ['소스코드', '디자인 원본', '데이터·콘텐츠', '회원 정보', '앱스토어 계정 이전', 'SNS·채널', '사용 설명서'];
const FIRST = '안녕하세요. 매물 보고 연락드립니다. 아직 판매 중인가요?';

export default function Listing() {
  const { id } = useParams(), { user } = useAuth(), { toast, ask } = useUI(), go = useNavigate(), loc = useLocation();
  const [l, setL] = useState(null), [err, setErr] = useState(''), [pic, setPic] = useState(0);
  useTitle(l?.title);
  useEffect(() => { setL(null); setErr(''); setPic(0); api('/listings/' + id).then(setL).catch((e) => setErr(e.message)); }, [id, user?.id]);
  if (err) return <div className="wrap page"><Empty icon="search" title="볼 수 없는 매물이에요"><p>{err}</p><Link className="btn pri" to="/listings">다른 매물 보기</Link></Empty></div>;
  if (!l) return <Loading />;

  const login = () => go('/login', { state: { from: loc.pathname } });
  const run = async (f) => { try { await f(); } catch (e) { toast(e.message); } };
  const fav = () => (user ? run(async () => { const r = await api(`/listings/${id}/favorite`, { method: 'PUT', body: { on: !l.favorite } }); setL({ ...l, ...r }); toast(r.favorite ? '찜한 매물에 담았어요.' : '찜을 풀었어요.'); }) : login());
  const talk = () => (user ? run(async () => {
    const rooms = await api('/chat/rooms'), old = rooms.find((r) => r.listing_id === l.id && r.buying);
    if (old) return go('/chat/' + old.id);
    const body = await ask({ title: '판매자에게 문의하기', body: '궁금한 점을 적어 보내면 채팅방이 열려요.', input: true, label: FIRST, ok: '보내기' });
    if (!body) return;
    const r = await api('/chat/rooms', { method: 'POST', body: { listing_id: l.id, body: body === true ? FIRST : body } }); go('/chat/' + r.id);
  }) : login());
  const report = () => (user ? run(async () => {
    const r = await ask({ title: '이 매물 신고하기', choices: ['팔 권리가 없는 매물 같아요', '내용이 사실과 달라요', '사기가 의심돼요', '기타'], input: true, label: '자세한 내용 (선택)', ok: '신고하기', danger: true });
    if (!r) return; await api(`/listings/${id}/report`, { method: 'POST', body: { reason: r.pick, detail: r.text } }); toast('신고를 받았어요. 확인하겠습니다.');
  }) : login());
  const share = async () => { try { if (navigator.share) await navigator.share({ title: l.title, url: location.href }); else { await navigator.clipboard.writeText(location.href); toast('주소를 복사했어요.'); } } catch { /* 취소 */ } };

  const canTalk = ['live', 'reserved'].includes(l.status) && !l.mine;
  const nums = [['운영 기간', ran(l.started_ym)], ['월 매출', l.revenue === null ? null : won(l.revenue).replace('무료 나눔', '0원')], ['월 유지비', l.cost === null ? null : won(l.cost).replace('무료 나눔', '0원')], ['월 방문자', l.visitors === null ? null : l.visitors.toLocaleString() + '명']];
  const acts = () => l.mine ? <Link className="btn pri" to={'/sell/' + l.id}>매물 고치기</Link>
    : <><button className={'btn soft heart' + (l.favorite ? ' on' : '')} onClick={fav} aria-pressed={l.favorite}><Icon n="heart" fill={l.favorite} />찜 {l.favorites > 0 && l.favorites}</button><button className="btn pri" onClick={talk} disabled={!canTalk}>{l.status === 'sold' ? '판매가 끝났어요' : '문의하기'}</button></>;
  return (
    <div className="wrap page item">
      {!['live', 'reserved', 'sold'].includes(l.status) && <p className="banner"><Badge s={l.status} />{l.status === 'pending' ? '확인이 끝나면 공개돼요. 지금은 나와 관리자만 볼 수 있어요.' : l.status === 'rejected' ? l.review_note : '지금은 나만 볼 수 있어요.'}</p>}
      <div className="item-l">
        <div className="gal">
          <div className="big">{l.images.length ? <img src={l.images[pic].url} alt={`${l.title} 화면 ${pic + 1}`} /> : <Cover item={l} eager />}
            {l.images.length > 1 && <><button className="gb l" aria-label="이전 사진" onClick={() => setPic((pic + l.images.length - 1) % l.images.length)}><Icon n="left" /></button><button className="gb r" aria-label="다음 사진" onClick={() => setPic((pic + 1) % l.images.length)}><Icon n="right" /></button><span className="gc">{pic + 1} / {l.images.length}</span></>}</div>
          {l.images.length > 1 && <div className="ths">{l.images.map((i, n) => <button key={i.id} aria-label={`사진 ${n + 1}`} aria-current={n === pic || undefined} onClick={() => setPic(n)}><img src={i.url} alt="" /></button>)}</div>}
        </div>
        <div className="only-s"><Head l={l} share={share} /></div>
        <section className="box"><h2>넘겨받는 것</h2>
          <ul className="inc">{[...ALL.map((x) => [x, l.includes.includes(x)]), [l.domain_mode === 'none' ? '도메인 (원래 없음)' : '도메인', l.domain_mode === 'include']].map(([t, on]) => <li key={t} className={on ? 'on' : ''}><Icon n={on ? 'check' : 'x'} s={18} />{t}<span className="vh">{on ? '포함' : '미포함'}</span></li>)}</ul>
          <p className="sub">{l.support_days > 0 ? `넘긴 뒤 ${l.support_days}일 동안 판매자가 도와줘요.` : '넘긴 뒤 도움 기간은 정해져 있지 않아요. 문의할 때 확인하세요.'}</p>
        </section>
        <section className="box"><h2>매물 설명</h2><p className="desc">{l.description || '아직 적지 않았어요.'}</p>
          {(l.tech || l.reason || l.demo_url) && <dl className="dl">{l.tech && <><dt>만든 기술</dt><dd>{l.tech}</dd></>}{l.reason && <><dt>파는 이유</dt><dd>{l.reason}</dd></>}{l.demo_url && <><dt>둘러보기</dt><dd><a href={l.demo_url} target="_blank" rel="noopener noreferrer nofollow">{l.demo_url.replace(/^https?:\/\//, '')} <Icon n="link" s={15} /></a></dd></>}</dl>}
        </section>
        {l.caution && <section className="box warn"><h2>알아 둘 점</h2><p className="desc">{l.caution}</p></section>}
        <section className="box"><h2>거래 전에 확인하세요</h2><ul className="tips"><li>매출과 방문자 수는 판매자가 적은 숫자예요. 관리자 화면이나 정산 내역을 보여 달라고 하세요.</li><li>돈을 보내기 전에 계약서를 쓰고, 큰 금액은 에스크로를 쓰세요.</li><li>회원 정보를 넘겨받는 거래는 회원에게 미리 알려야 해요.</li></ul><Link className="tlink" to="/guide">안전 거래 안내 보기</Link></section>
        {!l.mine && <button className="report" onClick={report}><Icon n="flag" s={16} />이 매물 신고하기</button>}
      </div>
      <aside className="item-r">
        <div className="box stick">
          <div className="only-l"><Head l={l} share={share} /></div>
          <dl className="nums">{nums.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className={v ? '' : 'no'}>{v || '적지 않음'}</dd></div>)}<div><dt>도메인</dt><dd>{DOMAIN[l.domain_mode]}</dd></div></dl>
          <div className="only-l acts">{acts()}</div>
          <p className="seller"><Icon n="user" s={20} /><span><b>{l.seller.name}</b>{day(l.seller.since)} 가입{l.seller.sold > 0 && ` · 판매완료 ${l.seller.sold}건`}</span></p>
        </div>
      </aside>
      <div className="buybar">{acts()}</div>
    </div>
  );
}
function Head({ l, share }) {
  return <div className="head"><small>{KIND[l.kind]} · {l.category} · No.{l.no}{l.published_at && ` · ${ago(l.published_at)}`}</small><h1>{l.title}</h1><p>{l.summary}</p>
    <div className="hp"><strong>{l.price === null && !l.negotiable ? '가격 미정' : won(l.price)}</strong>{l.negotiable && l.price !== null && <i>가격 제안 가능</i>}{['reserved', 'sold'].includes(l.status) && <em className={'badge b-' + l.status}>{STATUS[l.status]}</em>}<button className="shr" onClick={share}>공유</button></div></div>;
}
