import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { CATEGORIES } from '../components/Icon';
import { Empty, Grid, Loading, useTitle } from '../components/ui';
import { SearchBar } from './Home';

const KINDS = [['', '전체'], ['web', '웹사이트'], ['app', '앱'], ['etc', '콘텐츠·채널']];
const PRICES = [['', '가격 전체'], ['1000000', '100만원 이하'], ['5000000', '500만원 이하'], ['10000000', '1,000만원 이하'], ['50000000', '5,000만원 이하']];
const SORTS = [['', '최신순'], ['low', '낮은 가격순'], ['high', '높은 가격순'], ['views', '많이 본 순']];

export default function Listings() {
  const [sp, setSp] = useSearchParams(), [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const g = (k) => sp.get(k) || '', key = sp.toString();
  useTitle(g('q') ? `“${g('q')}” 매물` : '매물 보기');
  useEffect(() => {
    let on = true; setErr(''); setBusy(true);
    api('/listings?' + key).then((x) => on && setD(x)).catch((e) => on && setErr(e.message)).finally(() => on && setBusy(false));
    return () => { on = false; };
  }, [key]);
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); setSp(n); };
  const more = async () => { const p = d.page + 1; setBusy(true); try { const q = new URLSearchParams(sp); q.set('page', p); const x = await api('/listings?' + q); setD({ ...x, items: [...d.items, ...x.items] }); } catch (e) { setErr(e.message); } setBusy(false); };
  const sel = (k, label, opts) => <select aria-label={label} value={g(k)} onChange={(e) => set(k, e.target.value)} data-on={!!g(k) || undefined}>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
  const filtered = [...sp.keys()].some((k) => k !== 'sort');
  return (
    <div className="wrap page">
      <h1 className="pt">매물 보기</h1>
      <SearchBar q={g('q')} onGo={(q) => set('q', q)} />
      <div className="filters">
        <div className="seg" role="group" aria-label="종류">{KINDS.map(([v, t]) => <button key={v} aria-pressed={g('kind') === v} onClick={() => set('kind', v)}>{t}</button>)}</div>
        <div className="sels">
          {sel('category', '분야', [['', '분야 전체'], ...CATEGORIES.map((c) => [c, c])])}{sel('max', '가격', PRICES)}
          {sel('status', '판매 상태', [['', '판매중'], ['sold', '판매완료'], ['all', '모두 보기']])}{sel('sort', '정렬', SORTS)}
        </div>
      </div>
      {err ? <Empty icon="x" title="매물을 불러오지 못했어요"><p>{err}</p></Empty> : !d ? <Loading /> : d.items.length ? <>
        <p className="count" aria-live="polite">{d.total.toLocaleString()}개</p>
        <Grid items={d.items} />
        {d.items.length < d.total && <div className="more"><button className="btn soft" disabled={busy} onClick={more}>{busy ? '불러오는 중…' : '더 보기'}</button></div>}
      </> : filtered ? <Empty icon="search" title="맞는 매물이 없어요"><p>검색어나 조건을 줄여 보세요.</p><button className="btn soft" onClick={() => setSp({})}>조건 지우기</button></Empty>
        : <Empty icon="web" title="아직 공개된 매물이 없어요"><p>첫 매물을 올려 보세요.</p><Link className="btn pri" to="/sell">매물 올리기</Link></Empty>}
    </div>
  );
}
