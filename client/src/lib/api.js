const KEY = 'apppot_token';
export const token = {
  get: () => { try { return localStorage.getItem(KEY); } catch { return null; } },
  set: (t) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* 저장 불가 */ } },
};

export async function api(path, { method = 'GET', body, raw } = {}) {
  const t = token.get(), form = body instanceof FormData;
  let r;
  try {
    r = await fetch('/api' + path, {
      method, body: form ? body : body && JSON.stringify(body),
      headers: { ...(t && { Authorization: `Bearer ${t}` }), ...(body && !form && { 'Content-Type': 'application/json' }) },
    });
  } catch { throw new Error('인터넷 연결을 확인하고 다시 시도해 주세요.'); }
  if (raw && r.ok) return r;
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || '문제가 생겼어요. 잠시 후 다시 시도해 주세요.'); e.status = r.status; throw e; }
  return d;
}
