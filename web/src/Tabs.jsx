// The same tabs on every screen: the public pages, the login, the office and the farmer's side. Home is always first.
// On a wide window they stand in the bar, on a small one they are behind one button.
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Building2, House, LogIn, Menu, X } from 'lucide-react';
import { useMe } from './App.jsx';
import { useLang } from './lib/lang.jsx';
import { useLeave } from './leave.js';
import Lines from './Lines.jsx';
import { tide } from './tide.js';
import { LangSwitch, Logo } from './ui.jsx';
import './tabs.css';
import './bars.css';

export function usePages() {
  const { t } = useLang();
  return [
    ['/how', t('How it works', 'हे कसे चालते', 'यह कैसे काम करता है')],
    ['/guide', t('How to use', 'कसे वापरावे', 'कैसे इस्तेमाल करें')],
    ['/evidence', t('The evidence', 'पुरावे', 'सबूत')],
    ['/offices', t('For offices', 'कार्यालयांसाठी', 'दफ़्तरों के लिए')],
    ['/business', t('Business case', 'व्यवसाय योजना', 'व्यवसाय योजना')],
    ['/about', t('About', 'आमच्याबद्दल', 'हमारे बारे में')],
    ['/verify', t('Check a claim file', 'दावा फाइल तपासा')],
  ];
}

/** `keep` is for a screen with a half-filled form: the page opens in a new tab and nothing typed is lost. */
export function Tabs({ keep, onPick }) {
  const { t, lang, setLang } = useLang(),
    pages = usePages(),
    nav = useNavigate(),
    { pathname } = useLocation(),
    pick = (e) => {
      const to = e.currentTarget.getAttribute('href');
      setLang(lang); // the language that was read here goes along
      onPick?.();
      if (keep || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (to === pathname) window.scrollTo({ top: 0, behavior: 'smooth' });
      else tide(() => nav(to));
    },
    more = keep ? { target: '_blank' } : {};
  return (
    <nav className="tabs" aria-label={t('Website pages', 'वेबसाइटची पाने', 'वेबसाइट के पन्ने')}>
      <NavLink to="/" end onClick={pick} {...more}>
        <House size={18} aria-hidden />
        {t('Home', 'मुख्यपृष्ठ', 'होम')}
      </NavLink>
      {pages.map(([to, name]) => (
        <NavLink key={to} to={to} onClick={pick} {...more}>
          {name}
        </NavLink>
      ))}
    </nav>
  );
}

function Panel({ children }) {
  return (
    <div className="tabs-panel" id="tabs-panel" ref={useLeave('up', 200)}>
      {children}
    </div>
  );
}

/** The one button of a small window. */
export function TabsButton({ keep, langs }) {
  const { t } = useLang(),
    [open, setOpen] = useState(false),
    box = useRef(null),
    btn = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => {
      if (e.type === 'keydown' ? e.key !== 'Escape' : box.current?.contains(e.target)) return;
      setOpen(false);
      if (e.type === 'keydown') btn.current?.focus();
    };
    addEventListener('pointerdown', away);
    addEventListener('keydown', away);
    return () => {
      removeEventListener('pointerdown', away);
      removeEventListener('keydown', away);
    };
  }, [open]);
  return (
    <div className="tabs-more" ref={box}>
      <button
        type="button"
        ref={btn}
        aria-expanded={open}
        aria-controls={open ? 'tabs-panel' : undefined}
        aria-label={open ? t('Close the menu', 'मेनू बंद करा', 'मेन्यू बंद करें') : t('Open the menu', 'मेनू उघडा', 'मेन्यू खोलें')}
        onClick={() => setOpen(!open)}
      >
        {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
      </button>
      {open && (
        <Panel>
          <Tabs keep={keep} onPick={() => setOpen(false)} />
          {langs && <LangSwitch dark />}
        </Panel>
      )}
    </div>
  );
}

/** The bar on top. What a screen needs besides the tabs, such as its login button, comes as children. */
export function TopBar({ keep, children }) {
  const { t } = useLang();
  return (
    <header className="rail top-bar">
      <Lines on="rail" />
      <Link
        to="/"
        className="top-logo"
        aria-label={t('Dastavez, home page', 'दस्तावेज़, मुख्य पान', 'दस्तावेज़, मुख्य पन्ना')}
        {...(keep ? { target: '_blank' } : {})}
      >
        <Logo dark small />
      </Link>
      <div className="top-wide">
        <Tabs keep={keep} />
        <LangSwitch dark />
      </div>
      {children}
      <TabsButton keep={keep} langs />
    </header>
  );
}

/** Into the office: the login, or the own screen of a person who is logged in. */
export function WayIn() {
  const { t } = useLang(),
    { me } = useMe(),
    to = { officer: '/officer', admin: '/admin' }[me?.role];
  return (
    <Link to={to || '/login'} className="btn main">
      {to ? <Building2 size={18} aria-hidden /> : <LogIn size={18} aria-hidden />}
      <span>{to ? t('Open my office', 'माझे कार्यालय उघडा', 'मेरा दफ़्तर खोलें') : t('Log in', 'लॉग इन करा')}</span>
    </Link>
  );
}
