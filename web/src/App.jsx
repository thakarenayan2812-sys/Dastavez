import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { call, side } from './lib/api.js';
import { useLang } from './lib/lang.jsx';
import { Problem, Safe, Wait } from './ui.jsx';
import Lines from './Lines.jsx';
import Login from './open/Login.jsx';
import Invite from './open/Invite.jsx';
import Verify from './open/Verify.jsx';
import Privacy from './open/Privacy.jsx';
import HearForm from './open/HearForm.jsx';
import Witness from './village/Witness.jsx';

const Officer = lazy(() => import('./officer/Shell.jsx'));
const Admin = lazy(() => import('./officer/Admin.jsx'));
const Farmer = lazy(() => import('./village/Farmer.jsx'));
// The public website is loaded only by those who open it. If it cannot be loaded, the login page is shown instead.
const orLogin = () => ({ default: () => <Navigate to="/login" replace /> });
const Site = lazy(() => import('./site/SiteHome.jsx').catch(orLogin));
const SiteGuide = lazy(() => import('./site/SiteGuide.jsx').catch(orLogin));
const SiteEvidence = lazy(() => import('./site/SiteEvidence.jsx').catch(orLogin));
const SiteHow = lazy(() => import('./site/SiteHow.jsx').catch(orLogin));
const SiteOffices = lazy(() => import('./site/SiteOffices.jsx').catch(orLogin));
const SiteBusiness = lazy(() => import('./site/SiteBusiness.jsx').catch(orLogin));
const SiteAbout = lazy(() => import('./site/SiteAbout.jsx').catch(orLogin));

const Me = createContext(null);
export const useMe = () => useContext(Me);

export default function App() {
  const [me, setMe] = useState(undefined),
    [error, setError] = useState(null),
    { t } = useLang();
  const { pathname } = useLocation(),
    who = side(); // the farmer side and the officer side have separate logins
  const load = useCallback(async () => {
    try {
      setMe({ ...(await call('/me')), side: side() });
      setError(null);
    } catch (e) {
      setError(e);
      setMe((m) => (m?.side === side() ? m : { role: null, side: side() }));
    }
  }, []);
  useEffect(() => {
    load();
    const out = () => setMe({ role: null, ended: true, side: side() });
    window.addEventListener('dastavez:out', out);
    return () => window.removeEventListener('dastavez:out', out);
  }, [load, who]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  const only = (role, el) =>
    me === undefined || me.side !== who ? (
      <Wait>{t('Opening', 'उघडत आहे')}</Wait>
    ) : me.role === role ? (
      el
    ) : (
      <Navigate to="/login" replace state={{ from: pathname + window.location.search, ended: me.ended }} />
    );
  return (
    <Me.Provider value={{ me, reload: load }}>
      <Lines />
      {error?.code === 'offline' &&
        !pathname.startsWith('/w/') &&
        !pathname.startsWith('/f/') &&
        !pathname.startsWith('/farmer') && <Problem error={error} />}
      <Suspense fallback={<Wait>{t('Opening', 'उघडत आहे')}</Wait>}>
        <Safe at={pathname}>
          <Routes>
            <Route path="/" element={<Site />} />
            <Route path="/guide" element={<SiteGuide />} />
            <Route path="/evidence" element={<SiteEvidence />} />
            <Route path="/how" element={<SiteHow />} />
            <Route path="/offices" element={<SiteOffices />} />
            <Route path="/business" element={<SiteBusiness />} />
            <Route path="/about" element={<SiteAbout />} />
            <Route path="/login" element={<Login />} />
            <Route path="/invite/:token" element={<Invite />} />
            <Route path="/officer/*" element={only('officer', <Officer />)} />
            <Route path="/admin" element={only('admin', <Admin />)} />
            <Route path="/farmer/*" element={<Farmer />} />
            <Route path="/f/:no" element={<HearForm />} />
            <Route path="/w/:token" element={<Witness />} />
            <Route path="/verify/:id?" element={<Verify />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route
              path="*"
              element={
                me === undefined ? (
                  <Wait>{t('Opening', 'उघडत आहे')}</Wait>
                ) : (
                  <Navigate to={{ officer: '/officer', admin: '/admin', farmer: '/farmer' }[me.role] || '/'} replace />
                )
              }
            />
          </Routes>
        </Safe>
      </Suspense>
    </Me.Provider>
  );
}
