import { lazy, Suspense, useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import { Empty, Loading, useTitle } from './components/ui';
import { useAuth } from './lib/auth';
import Home from './pages/Home';
import Listings from './pages/Listings';
import Listing from './pages/Listing';
import { FindPassword, Login, Register } from './pages/Auth';
import { Guide, Privacy, Terms } from './pages/Docs';
const Sell = lazy(() => import('./pages/Sell')), My = lazy(() => import('./pages/My')), Chat = lazy(() => import('./pages/Chat')), Admin = lazy(() => import('./pages/Admin'));

function Need({ children, admin }) {
  const { user, ready } = useAuth(), loc = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

function NotFound() {
  useTitle('없는 화면');
  return <div className="wrap page"><Empty icon="search" title="없는 화면이에요"><p>주소가 바뀌었거나 지워진 화면이에요.</p><Link className="btn pri" to="/">첫 화면으로</Link></Empty></div>;
}

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => { if (!pathname.startsWith('/chat')) window.scrollTo(0, 0); }, [pathname]);
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="listings" element={<Listings />} />
          <Route path="listing/:id" element={<Listing />} />
          <Route path="sell" element={<Need><Sell key="new" /></Need>} />
          <Route path="sell/:id" element={<Need><Sell /></Need>} />
          <Route path="my" element={<Need><My /></Need>} />
          <Route path="chat" element={<Need><Chat /></Need>} />
          <Route path="chat/:id" element={<Need><Chat /></Need>} />
          <Route path="admin" element={<Need admin><Admin /></Need>} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="find-password" element={<FindPassword />} />
          <Route path="guide" element={<Guide />} />
          <Route path="terms" element={<Terms />} />
          <Route path="privacy" element={<Privacy />} />
          {/* 예전 주소로 들어온 손님 */}
          <Route path="service/used-webapp" element={<Navigate to="/listings" replace />} />
          <Route path="projects/new" element={<Navigate to="/sell" replace />} />
          <Route path="projects/*" element={<Navigate to="/listings" replace />} />
          <Route path="mypage" element={<Navigate to="/my" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
