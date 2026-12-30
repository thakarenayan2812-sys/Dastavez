import { useEffect, useRef, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  FilePlus2,
  FileText,
  Gauge,
  CloudRainWind,
  Globe,
  Inbox,
  LogOut,
  MapPinned,
  Menu as MenuIcon,
  Map as MapIcon,
  Route as RouteIcon,
  ChevronDown,
  Search,
  Settings as SettingsIcon,
  X,
} from 'lucide-react';
import { call, post, useApi, useLive } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { PanuProvider } from '../Panu.jsx';
import Lines from '../Lines.jsx';
import { useLeave } from '../leave.js';
import { Tabs } from '../Tabs.jsx';
import { LangSwitch, Logo } from '../ui.jsx';
import { BusyLine, toast, Toasts } from '../feedback.jsx';
import Finder, { openFinder } from './Finder.jsx';
import Home from './Home.jsx';
import Claim from './Claim.jsx';
import Disasters from './Disasters.jsx';
import NewClaim from './NewClaim.jsx';
import Visits from './Visits.jsx';
import Places from './Places.jsx';
import Report from './Report.jsx';
import Proof from './Proof.jsx';
import Requests from './Requests.jsx';
import Settings from './Settings.jsx';
import Packet from './Packet.jsx';
import Villages from './Villages.jsx';

export default function Shell() {
  const { t, p } = useLang(),
    { me, reload } = useMe(),
    nav = useNavigate(),
    asks = useApi('/data-requests'),
    open = asks.data?.filter((x) => !x.answered_at).length || 0;
  // another village, disaster or set of pictures: these pages start again
  const look = `${me.area?.code}-${me.area?.event?.id}-${me.area?.scene}-${me.area?.waiting}`;
  const links = [
    ['', MapIcon, t('Village', 'गाव')],
    ...(me.main ? [['villages', MapPinned, t('All villages', 'सर्व गावे')]] : []),
    ['disasters', CloudRainWind, t('Disasters', 'आपत्ती', 'आपदाएँ')],
    ['new', FilePlus2, t('New claim', 'नवीन दावा')],
    ['visits', RouteIcon, t('Field visits', 'शेत भेटी')],
    ['report', FileText, t('Report', 'अहवाल')],
    ['places', Globe, t('Any place', 'कोणतेही ठिकाण')],
    ['proof', Gauge, t('Checks', 'चाचण्या')],
    ['requests', Inbox, t('Requests', 'विनंत्या')],
  ];
  const { pathname } = useLocation(),
    part = pathname.split('/')[2] || '',
    here = part === 'claims' || part === 'packets' ? '' : part; // a claim belongs to its village
  const out = async () => {
    await post('/logout').catch(() => {});
    await reload();
    nav('/login');
  };
  /** Moving to another village can always be taken back. */
  const village = async (v) => {
    const old = me.area;
    if (v.code === old?.code) {
      nav('/officer');
      return;
    }
    await post(`/villages/${v.code}/go`);
    await reload();
    nav('/officer');
    toast(
      {
        en: `You are in ${v.name.en} now.`,
        mr: `आता तुम्ही ${v.name.mr} येथे आहात.`,
        hi: `अब आप ${v.name.hi || v.name.mr} में हैं।`,
      },
      {
        undo: async () => {
          await post(`/villages/${old.code}/go`);
          await reload();
        },
      },
    );
  };
  return (
    <PanuProvider>
      <a className="skip" href="#main">
        {t('Skip to the content', 'थेट मजकुराकडे जा')}
      </a>
      <Arrivals />
      <Toasts />
      <Finder links={links} onOut={out} onVillage={village} />
      <div className="shell">
        <header className="rail" data-g="rail">
          <Lines on="rail" />
          <Menu links={links} here={here} open={open} onOut={out} />
          <NavLink to="/officer" className="rail-logo" end>
            <Logo dark small />
          </NavLink>
          <button
            type="button"
            className="here"
            onClick={() => openFinder('towns')}
            disabled={!me.main}
            title={me.main ? t('Change the village', 'गाव बदला', 'गाँव बदलें') : undefined}
          >
            <MapPinned size={19} aria-hidden />
            <span>
              <b>{p(me.area?.name)}</b>
              <small>{p(me.area?.event?.name)}</small>
            </span>
            {me.main && <ChevronDown size={18} aria-hidden />}
          </button>
          <Tabs />
          <button type="button" className="find" onClick={() => openFinder()}>
            <Search size={18} aria-hidden />
            <span>{t('Find a name, claim or page', 'नाव, दावा किंवा पान शोधा', 'नाम, दावा या पन्ना खोजें')}</span>
            <kbd>Ctrl K</kbd>
          </button>
          <BusyLine />
        </header>
        <main id="main" tabIndex="-1">
          <Routes>
            <Route index element={<Home key={look} />} />
            <Route path="claims/:id" element={<Claim />} />
            <Route path="packets/:id" element={<Packet />} />
            <Route path="new" element={<NewClaim key={look} />} />
            <Route path="visits" element={<Visits key={look} />} />
            <Route path="report" element={<Report key={look} />} />
            <Route path="places" element={<Places />} />
            {me.main && <Route path="villages" element={<Villages />} />}
            <Route path="disasters" element={<Disasters />} />
            <Route path="proof" element={<Proof />} />
            <Route path="requests" element={<Requests onAnswered={asks.reload} />} />
            <Route path="settings" element={<Settings />} />
            <Route path="account" element={<Navigate to="/officer/settings" replace />} />
            <Route path="*" element={<Navigate to="/officer" replace />} />
          </Routes>
        </main>
      </div>
    </PanuProvider>
  );
}

/** Every page, the language and the account live behind this one button. It always names the page you are on. */
function Menu({ links, here, open, onOut }) {
  const { t } = useLang(),
    { me } = useMe(),
    { pathname } = useLocation(),
    [on, setOn] = useState(false),
    box = useRef(null),
    btn = useRef(null),
    set = pathname.startsWith('/officer/settings'),
    [, Now, page] = links.find(([to]) => to === here) || links[0],
    name = set ? t('Settings', 'सेटिंग्ज', 'सेटिंग') : page;
  useEffect(() => {
    setOn(false);
  }, [pathname]);
  useEffect(() => {
    if (!on) return undefined;
    const away = (e) => {
      if (!box.current?.contains(e.target)) setOn(false);
    };
    const esc = (e) => {
      if (e.key !== 'Escape') return;
      setOn(false);
      btn.current?.focus();
    };
    addEventListener('pointerdown', away);
    addEventListener('keydown', esc);
    return () => {
      removeEventListener('pointerdown', away);
      removeEventListener('keydown', esc);
    };
  }, [on]);
  return (
    <div className="menu" ref={box}>
      <button
        type="button"
        ref={btn}
        className="menu-btn"
        aria-expanded={on}
        aria-controls="menu"
        aria-label={`${t('Main menu', 'मुख्य मेनू')}, ${name}`}
        onClick={() => setOn(!on)}
      >
        {on ? <X size={21} aria-hidden /> : <MenuIcon size={21} aria-hidden />}
        <span>{name}</span>
        {open > 0 && !on && <b className="dot-n">{open}</b>}
      </button>
      {on && (
        <MenuBox>
          <nav aria-label={t('Main menu', 'मुख्य मेनू')}>
            {links.map(([to, Icon, n]) => (
              <NavLink
                key={to}
                to={to ? `/officer/${to}` : '/officer'}
                end={!to}
                className={Icon === Now && !set ? 'active' : ''}
                onClick={() => setOn(false)}
              >
                <Icon size={21} aria-hidden />
                <span>{n}</span>
                {to === 'requests' && open > 0 && <b className="dot-n">{open}</b>}
              </NavLink>
            ))}
          </nav>
          <Tabs onPick={() => setOn(false)} />
          <div className="menu-end">
            <LangSwitch />
            <NavLink to="/officer/settings" className="who" onClick={() => setOn(false)}>
              <SettingsIcon size={19} aria-hidden />
              <span>
                {t('Settings', 'सेटिंग्ज', 'सेटिंग')}
                <small>{me.officer?.name || me.name}</small>
              </span>
            </NavLink>
            <a href="/guide#officer" className="who">
              <BookOpen size={18} aria-hidden />
              <span>{t('Guide', 'मार्गदर्शक', 'गाइड')}</span>
            </a>
            <button type="button" className="who" onClick={onOut}>
              <LogOut size={18} aria-hidden />
              <span>{t('Log out', 'बाहेर पडा')}</span>
            </button>
          </div>
        </MenuBox>
      )}
    </div>
  );
}

function MenuBox({ children }) {
  return (
    <div className="menu-box" id="menu" ref={useLeave('up', 220)}>
      {children}
    </div>
  );
}

/** One announcement. It slides away when it is closed. */
function Note({ children }) {
  return <div ref={useLeave('right')}>{children}</div>;
}

/** A new claim from a farmer is announced on every page, in whichever village it was made. */
function Arrivals() {
  const { t, p } = useLang(),
    { me, reload } = useMe(),
    nav = useNavigate(),
    [list, setList] = useState([]);
  useLive(async (e) => {
    if ((e.kind === 'pictures' || e.kind === 'disaster') && e.area === me.area?.code) reload();
    if (e.kind !== 'claim_started' || list.some((x) => x.claim === e.claim)) return;
    const mine = e.area === me.area?.code,
      where = mine ? null : (await call('/villages/opened').catch(() => [])).find((v) => v.code === e.area);
    if (!mine && !where) return;
    setList((L) => [{ claim: e.claim, area: e.area, mine, name: where?.name }, ...L].slice(0, 3));
  });
  const drop = (c) => setList((L) => L.filter((x) => x.claim !== c));
  const open = async (x) => {
    await post(`/claims/${x.claim}/go`); // its village and its disaster
    await reload();
    drop(x.claim);
    nav(`/officer/claims/${x.claim}`);
  };
  return (
    <div className="arrivals" role="status">
      {list.map((x) => (
        <Note key={x.claim}>
          <span>
            <b>{t('A new claim has arrived', 'नवीन दावा आला आहे')}</b>
            {x.claim}
            {x.name && `, ${p(x.name)}`}
          </span>
          <button type="button" className="btn main small" onClick={() => open(x)}>
            {t('Open', 'उघडा')}
          </button>
          <button type="button" className="icon" aria-label={t('Close', 'बंद करा')} onClick={() => drop(x.claim)}>
            <X size={18} />
          </button>
        </Note>
      ))}
    </div>
  );
}
