import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { comma, num, shrink } from '../lib/format';
import Icon, { CATEGORIES } from '../components/Icon';
import { Badge, Empty, Loading, useTitle, useUI } from '../components/ui';

const INCLUDES = ['소스코드', '디자인 원본', '데이터·콘텐츠', '회원 정보', '앱스토어 계정 이전', 'SNS·채널', '사용 설명서'];
const EMPTY = { kind: 'web', category: '쇼핑·판매', title: '', summary: '', description: '', price: '', negotiable: false, started_ym: '', revenue: '', cost: '', visitors: '', tech: '', demo_url: '', includes: ['소스코드'], domain_mode: 'include', support_days: '0', reason: '', caution: '', owner_ok: false };
const MAX = 8;

export default function Sell() {
  const { id } = useParams(), go = useNavigate(), { toast, ask } = useUI();
  const [f, setF] = useState(id ? null : EMPTY), [status, setStatus] = useState(null), [note, setNote] = useState(''), [pics, setPics] = useState([]), [err, setErr] = useState(''), [load, setLoad] = useState(''), [busy, setBusy] = useState(''), dirty = useRef(false), file = useRef();
  useTitle(id ? '매물 고치기' : '매물 올리기');

  useEffect(() => {
    if (!id) return;
    api('/listings/' + id).then((l) => {
      if (!l.mine) throw new Error('내 매물만 고칠 수 있어요.');
      setF({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, l[k] ?? EMPTY[k]])), price: comma(l.price), revenue: l.revenue === null ? '' : comma(l.revenue) || '0', cost: l.cost === null ? '' : comma(l.cost) || '0', visitors: l.visitors === null ? '' : comma(l.visitors) || '0', started_ym: l.started_ym || '', support_days: String(l.support_days) });
      setStatus(l.status); setNote(l.review_note || ''); setPics(l.images.map((i) => ({ key: i.id, id: i.id, url: i.url })));
    }).catch((e) => setLoad(e.message));
  }, [id]);
  useEffect(() => { const h = (e) => { if (dirty.current) e.preventDefault(); }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h); }, []);

  if (load) return <div className="wrap page"><Empty icon="x" title="매물을 열 수 없어요"><p>{load}</p></Empty></div>;
  if (!f) return <Loading />;
  if (status === 'sold') return <div className="wrap page"><Empty icon="check" title="판매가 끝난 매물이에요"><p>판매완료된 매물은 고칠 수 없어요.</p></Empty></div>;

  const set = (k, v) => { dirty.current = true; setF((x) => ({ ...x, [k]: v })); };
  const T = (k) => ({ id: 'f-' + k, value: f[k], onChange: (e) => set(k, e.target.value) }), N = (k) => ({ id: 'f-' + k, inputMode: 'numeric', value: f[k], onChange: (e) => { const n = num(e.target.value); set(k, n === '' ? '' : Number(n).toLocaleString()); } });

  const add = async (list) => {
    const room = MAX - pics.length, fs = [...list].slice(0, room); if (list.length > room) toast(`사진은 ${MAX}장까지 올릴 수 있어요.`);
    for (const x of fs) { try { const s = await shrink(x); dirty.current = true; setPics((p) => [...p, { key: Math.random().toString(36), file: s, url: URL.createObjectURL(s) }]); } catch (e) { toast(e.message); } }
    file.current.value = '';
  };
  const drop = (k) => { dirty.current = true; setPics((p) => p.filter((x) => x.key !== k)); };
  // 저장된 사진은 새 사진보다 앞에 온다. 대표 사진은 저장된 사진끼리, 새 사진끼리 바꿀 수 있다.
  const first = (k) => { dirty.current = true; setPics((p) => { const x = p.find((y) => y.key === k), rest = p.filter((y) => y.key !== k); return [x, ...rest]; }); };
  const canFirst = (p, i) => i > 0 && (!!p.id || !pics.some((x) => x.id));

  const open = ['live', 'reserved', 'pending'].includes(status);
  const save = async (submit) => {
    setErr(''); setBusy(submit ? 's' : 'd');
    try {
      const b = new FormData();
      Object.entries(f).forEach(([k, v]) => b.append(k, k === 'includes' ? JSON.stringify(v) : typeof v === 'boolean' ? (v ? '1' : '0') : v));
      if (submit) b.append('submit', '1');
      if (id) b.append('keep', JSON.stringify(pics.filter((p) => p.id).map((p) => p.id)));
      pics.filter((p) => p.file).forEach((p) => b.append('images', p.file));
      const l = await api('/listings' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body: b });
      dirty.current = false;
      toast(l.status === 'pending' ? '보냈어요. 확인이 끝나면 공개돼요.' : l.status === 'draft' || l.status === 'rejected' || l.status === 'hidden' ? '저장했어요. 아직 공개되지 않았어요.' : '바꾼 가격을 반영했어요.');
      go(submit ? '/listing/' + l.id : '/my', { replace: true });
    } catch (e) { setErr(e.message); toast(e.message); }
    setBusy('');
  };
  const del = async () => { if (!(await ask({ title: '이 매물을 지울까요?', body: '지우면 되돌릴 수 없어요. 나눈 채팅은 남아요.', ok: '지우기', danger: true }))) return; try { await api('/listings/' + id, { method: 'DELETE' }); dirty.current = false; toast('매물을 지웠어요.'); go('/my', { replace: true }); } catch (e) { toast(e.message); } };

  return (
    <form className="wrap page sell" onSubmit={(e) => { e.preventDefault(); save(true); }} noValidate>
      <h1 className="pt">{id ? '매물 고치기' : '매물 올리기'}{status && <Badge s={status} />}</h1>
      <p className="pd">{open ? '내용을 바꾸면 다시 확인을 받아요. 가격만 바꾸면 바로 반영돼요.' : '확인이 끝나면 공개돼요. 다 못 적었으면 임시 저장해 두세요.'}</p>
      {note && <p className="banner"><b>수정할 점</b>{note}</p>}

      <fieldset className="box"><legend>무엇을 파나요?</legend>
        <div className="seg wide" role="radiogroup" aria-label="종류">{[['web', '웹사이트'], ['app', '앱'], ['etc', '콘텐츠·채널']].map(([v, t]) => <label key={v}><input type="radio" name="kind" checked={f.kind === v} onChange={() => set('kind', v)} /><span>{t}</span></label>)}</div>
        <Field id="category" label="분야"><select className="in" {...T('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field id="title" label="제목" hint={`${f.title.length}/60`}><input className="in" maxLength={60} placeholder="예: 동네 미용실 예약 사이트" {...T('title')} /></Field>
        <Field id="summary" label="한 줄 소개" hint={`${f.summary.length}/100`}><input className="in" maxLength={100} placeholder="누가 무엇에 쓰는 사이트인지 적어 주세요" {...T('summary')} /></Field>
        <Field id="description" label="자세한 설명" hint={`${f.description.length}/5,000`}><textarea className="in" rows={9} maxLength={5000} placeholder={'주요 화면과 기능, 지금 운영 상태, 넘겨주는 방법을 적어 주세요.'} {...T('description')} /></Field>
      </fieldset>

      <fieldset className="box"><legend>화면 사진</legend>
        <p className="sub">맨 앞 사진이 대표 사진이에요. 회원 이름이나 전화번호가 보이면 가리고 올려 주세요.</p>
        <div className="pics">
          {pics.map((p, i) => <div key={p.key} className="pic"><img src={p.url} alt={`사진 ${i + 1}`} />{i === 0 && <em>대표</em>}<button type="button" className="px" aria-label={`사진 ${i + 1} 빼기`} onClick={() => drop(p.key)}><Icon n="x" s={16} /></button>{canFirst(p, i) && <button type="button" className="pf" onClick={() => first(p.key)}>대표로</button>}</div>)}
          {pics.length < MAX && <button type="button" className="padd" onClick={() => file.current.click()}><Icon n="camera" s={26} />사진 넣기<small>{pics.length}/{MAX}</small></button>}
        </div>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => add(e.target.files)} />
      </fieldset>

      <fieldset className="box"><legend>넘겨주는 것</legend>
        <div className="chips">{INCLUDES.map((x) => <label key={x}><input type="checkbox" checked={f.includes.includes(x)} onChange={(e) => set('includes', e.target.checked ? [...f.includes, x] : f.includes.filter((y) => y !== x))} /><span>{x}</span></label>)}</div>
        {f.includes.includes('회원 정보') && <p className="tip">회원 정보를 넘기려면 회원에게 미리 알리고, 원하지 않는 회원은 빼야 해요.</p>}
        <h3>도메인(인터넷 주소)</h3>
        <div className="seg wide" role="radiogroup" aria-label="도메인">{[['include', '함께 넘김'], ['exclude', '내가 계속 씀'], ['none', '없음']].map(([v, t]) => <label key={v}><input type="radio" name="dm" checked={f.domain_mode === v} onChange={() => set('domain_mode', v)} /><span>{t}</span></label>)}</div>
        <Field id="support_days" label="넘긴 뒤 도와주는 기간"><select className="in" {...T('support_days')}>{[['0', '정하지 않음'], ['7', '7일'], ['14', '14일'], ['30', '30일'], ['60', '60일'], ['90', '90일']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Field>
      </fieldset>

      <fieldset className="box"><legend>가격</legend>
        <Field id="price" label="파는 가격"><span className="unit"><input className="in" placeholder="0" {...N('price')} /><i>원</i></span></Field>
        <label className="ck"><input type="checkbox" checked={f.negotiable} onChange={(e) => set('negotiable', e.target.checked)} />가격 제안 받기</label>
      </fieldset>

      <fieldset className="box"><legend>운영 정보 <small>선택</small></legend>
        <p className="sub">증빙할 수 있는 숫자만 적어 주세요. 구매자가 자료를 요청할 수 있어요.</p>
        <div className="two">
          <Field id="started_ym" label="운영 시작"><input className="in" type="month" min="2000-01" max={new Date().toISOString().slice(0, 7)} {...T('started_ym')} /></Field>
          <Field id="revenue" label="월 매출"><span className="unit"><input className="in" {...N('revenue')} /><i>원</i></span></Field>
          <Field id="cost" label="월 유지비"><span className="unit"><input className="in" {...N('cost')} /><i>원</i></span></Field>
          <Field id="visitors" label="월 방문자"><span className="unit"><input className="in" {...N('visitors')} /><i>명</i></span></Field>
        </div>
        <Field id="demo_url" label="둘러볼 주소"><input className="in" inputMode="url" placeholder="https://" {...T('demo_url')} /></Field>
        <Field id="tech" label="만든 기술"><input className="in" maxLength={200} placeholder="예: 카페24, 워드프레스, React" {...T('tech')} /></Field>
        <Field id="reason" label="파는 이유"><input className="in" maxLength={200} {...T('reason')} /></Field>
        <Field id="caution" label="구매자가 알아야 할 점"><textarea className="in" rows={3} maxLength={1000} placeholder="고장 난 기능, 밀린 비용, 이용 중인 유료 서비스 등" {...T('caution')} /></Field>
      </fieldset>

      <label className="ck own"><input type="checkbox" checked={f.owner_ok} onChange={(e) => set('owner_ok', e.target.checked)} /><span>내가 팔 권리가 있는 사이트·앱이에요. 다른 회사의 상호·로고·사진·자료를 허락 없이 넣지 않았어요.</span></label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="sellbar"><div className="wrap">{id && <button type="button" className="btn ghost" onClick={del}>지우기</button>}{!open && <button type="button" className="btn soft" disabled={!!busy} onClick={() => save(false)}>{busy === 'd' ? '저장 중…' : '임시 저장'}</button>}<button className="btn pri" disabled={!!busy}>{busy === 's' ? '보내는 중…' : open ? '저장하기' : '공개 신청하기'}</button></div></div>
    </form>
  );
}
const Field = ({ id, label, hint, children }) => <div className="fd"><label htmlFor={'f-' + id}>{label}{hint && <small>{hint}</small>}</label>{children}</div>;
