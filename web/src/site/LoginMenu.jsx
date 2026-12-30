// The one lime button of the public pages. Not logged in: two choices, officer or farmer. Logged in: the way back in.
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, ChevronDown, LogIn, Smartphone } from 'lucide-react';
import { useMe } from '../App.jsx';
import { useLang } from '../lib/lang.jsx';
import { useLeave } from '../leave.js';
import { dive, warm } from './dive.js';

const Farmer = createContext(false);

/** The farmer login is separate from the office login, so it is asked for once, apart. */
export function FarmerSide({ children }) {
  const [on, set] = useState(undefined);
  useEffect(() => {
    let live = true;
    fetch('/api/me', { headers: { 'X-Dastavez': '1', 'X-Side': 'farmer' }, credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => live && set(d?.role === 'farmer'))
      .catch(() => live && set(false));
    return () => {
      live = false;
    };
  }, []);
  return <Farmer.Provider value={on}>{children}</Farmer.Provider>;
}

function Choices({ id, way, children }) {
  return (
    <div className={`login-pick ${way}`} id={id} ref={useLeave('up', 180)}>
      {children}
    </div>
  );
}

/** `way` says where the two choices open: down or up. */
export default function LoginMenu({ big, way = 'down' }) {
  const { me } = useMe(),
    farmer = useContext(Farmer),
    { t, lang, setLang } = useLang(),
    nav = useNavigate(),
    [open, setOpen] = useState(false),
    box = useRef(null),
    id = useId(),
    kind = `btn main${big ? ' big' : ''}`;
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => {
      if (!box.current?.contains(e.target)) setOpen(false);
    };
    addEventListener('pointerdown', away);
    return () => removeEventListener('pointerdown', away);
  }, [open]);

  const office = { officer: '/officer', admin: '/admin' }[me?.role],
    words = t('Open my office', 'माझे कार्यालय उघडा', 'मेरा दफ़्तर खोलें');
  if (office)
    return (
      <Link className={kind} to={office}>
        <Building2 size={18} aria-hidden />
        <span>{words}</span>
      </Link>
    );
  if (farmer)
    return (
      <a className={kind} href="/farmer">
        <Smartphone size={18} aria-hidden />
        <span>{t('My claims', 'माझे दावे', 'मेरे दावे')}</span>
      </a>
    );
  const keys = (e) => {
    if (!open) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      setOpen(false);
      box.current.querySelector('button').focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const all = [...box.current.querySelectorAll('.login-pick:not(.leaving) a')],
        at = all.indexOf(document.activeElement);
      all[(at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + all.length) % all.length].focus();
    }
  };
  const officer = (e) => {
    setLang(lang); // the language that was read here goes along
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setOpen(false);
    dive(() => nav('/login'));
  };
  return (
    <div
      className={`login-menu${me === undefined || farmer === undefined ? ' wait-me' : ''}`}
      ref={box}
      onKeyDown={keys}
      onBlur={(e) => {
        if (e.relatedTarget && !box.current.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        className={kind}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          warm();
          setOpen(!open);
        }}
      >
        <LogIn size={18} aria-hidden />
        <span>{t('Log in', 'लॉग इन करा')}</span>
        <ChevronDown size={16} aria-hidden />
      </button>
      {open && (
        <Choices id={id} way={way}>
          <Link to="/login" onClick={officer}>
            <Building2 size={22} aria-hidden />
            <span>
              <b>{t('Officer', 'अधिकारी', 'अधिकारी')}</b>
              <small>
                {t('Main officer and village offices', 'मुख्य अधिकारी आणि गाव कार्यालये', 'मुख्य अधिकारी और गाँव कार्यालय')}
              </small>
            </span>
          </Link>
          <a href="/farmer" onClick={() => setLang(lang)}>
            <Smartphone size={22} aria-hidden />
            <span>
              <b>{t('Farmer', 'शेतकरी', 'किसान')}</b>
              <small>{t('See or make your own claim', 'तुमचा दावा पाहा किंवा करा', 'अपना दावा देखें या करें')}</small>
            </span>
          </a>
        </Choices>
      )}
    </div>
  );
}
