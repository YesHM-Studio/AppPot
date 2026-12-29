import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, token } from './api';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null), [ready, setReady] = useState(!token.get()), [unread, setUnread] = useState(0);
  const sock = useRef(null), subs = useRef(new Set());

  useEffect(() => {
    if (!token.get()) return;
    api('/auth/me').then(setUser).catch((e) => { if (e.status === 401) token.set(null); }).finally(() => setReady(true));
  }, []);

  const refreshUnread = useCallback(() => {
    if (!token.get()) return setUnread(0);
    api('/chat/rooms').then((rs) => setUnread(rs.reduce((n, r) => n + r.unread, 0))).catch(() => {});
  }, []);

  // 로그인한 동안 새 메시지를 바로 받는다.
  useEffect(() => {
    if (!user) { setUnread(0); return; }
    refreshUnread();
    const s = io({ auth: { token: token.get() } }); sock.current = s;
    s.on('message', (m) => { subs.current.forEach((f) => f(m)); refreshUnread(); });
    return () => s.disconnect();
  }, [user?.id, refreshUnread]);

  const v = useMemo(() => ({
    user, ready, unread, refreshUnread, setUser,
    enter: (d) => { token.set(d.token); setUser(d.user); },
    leave: () => { token.set(null); setUser(null); },
    onMessage: (f) => { subs.current.add(f); return () => subs.current.delete(f); },
  }), [user, ready, unread, refreshUnread]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
