// Small shared parts: buttons, status words, messages, dialogs.
import { Component, useEffect, useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CircleDashed,
  CircleHelp,
  Languages,
  LoaderCircle,
  Moon,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import { errorPair } from './lib/api.js';
import { useLeave } from './leave.js';
import { LANGS, useLang } from './lib/lang.jsx';
import { setDark, useDark } from './lib/theme.js';
import { canSpeak, say } from './lib/voice.js';

export const STATUS = {
  verified: { en: 'Verified', mr: 'पडताळले', Icon: Check, color: '#3E7C38' },
  partial: { en: 'Partial', mr: 'अंशतः', Icon: CircleDashed, color: '#EFA823' },
  conflict: { en: 'Conflict', mr: 'विसंगती', Icon: AlertTriangle, color: '#B8432F' },
  missing: { en: 'Missing', mr: 'पुरावा नाही', Icon: CircleHelp, color: '#7C8398' },
};
export const statusOrder = ['conflict', 'missing', 'partial', 'verified'];

export function Status({ s, big }) {
  const { p } = useLang(),
    x = STATUS[s];
  return (
    <span className={`status is-${s}${big ? ' stamp' : ''}`}>
      {!big && <x.Icon size={15} strokeWidth={2.6} aria-hidden />}
      {p(x)}
    </span>
  );
}

export function Btn({ kind = 'quiet', Icon, busy, children, className = '', ...rest }) {
  return (
    <button type="button" {...rest} disabled={rest.disabled || busy} className={`btn ${kind} ${className}`}>
      {busy ? <LoaderCircle className="spin" size={18} aria-hidden /> : Icon && <Icon size={18} aria-hidden />}
      {children && <span>{children}</span>}
    </button>
  );
}

export function Problem({ error }) {
  const { p } = useLang();
  if (!error) return null;
  const [en, mr, hi] = errorPair(error.code || error);
  return (
    <p className="problem" role="alert">
      <AlertTriangle size={18} aria-hidden />
      {p({ en, mr, hi })}
    </p>
  );
}
export function Wait({ children }) {
  return (
    <p className="wait" role="status">
      <LoaderCircle className="spin" size={20} aria-hidden />
      {children}
    </p>
  );
}

/** Runs a server action, shows it is busy, and keeps the error. */
export function useAct() {
  const [busy, setBusy] = useState(null),
    [error, setError] = useState(null);
  const run = async (name, f) => {
    setBusy(name);
    setError(null);
    try {
      return await f();
    } catch (e) {
      if (e.name !== 'ApiError' && !e.code) console.error(e);
      setError(e);
      return undefined;
    } finally {
      setBusy(null);
    }
  };
  return { busy, error, run, setError };
}

export function Field({ label, hint, children }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {typeof children === 'function' ? children(id) : children}
      {hint && <small>{hint}</small>}
    </div>
  );
}
export function Input({ label, hint, onChange, ...rest }) {
  return (
    <Field label={label} hint={hint}>
      {(id) => <input id={id} onChange={(e) => onChange(e.target.value)} {...rest} />}
    </Field>
  );
}

export function Choice({ label, value, onChange, options, className = '' }) {
  return (
    <fieldset className={`choice ${className}`}>
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value} className={value === o.value ? 'on' : ''}>
            <input type="radio" checked={value === o.value} onChange={() => onChange(o.value)} name={label} />
            {o.icon}
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export function Tick({ checked, onChange, children }) {
  return (
    <label className="tick">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export function LangSwitch({ dark }) {
  const { lang, setLang } = useLang();
  return (
    <div className={`prefs${dark ? ' dark' : ''}`}>
      <div className={`langs${dark ? ' dark' : ''}`} role="group" aria-label="Language / भाषा">
        <Languages size={17} aria-hidden />
        {LANGS.map(([k, n]) => (
          <button type="button" key={k} lang={k} aria-pressed={lang === k} onClick={() => setLang(k)}>
            {n}
          </button>
        ))}
      </div>
      <ThemeSwitch />
    </div>
  );
}

/** Light or dark, next to the language on every page. */
function ThemeSwitch() {
  const { t } = useLang(),
    on = useDark(),
    say = on
      ? t('Use the light theme', 'उजळ थीम वापरा', 'हल्की थीम लगाएँ')
      : t('Use the dark theme', 'गडद थीम वापरा', 'गहरी थीम लगाएँ');
  return (
    <button
      type="button"
      className="themer"
      aria-label={say}
      title={say}
      onClick={(e) => setDark(!on, e.currentTarget)}
    >
      <Sun size={18} aria-hidden />
      <Moon size={18} aria-hidden />
    </button>
  );
}

export function Hear({ text, label }) {
  const { lang, t } = useLang();
  if (!canSpeak) return null;
  return (
    <button type="button" className="hear" onClick={() => say(text, lang)} aria-label={t('Read aloud', 'मोठ्याने वाचा')}>
      <Volume2 size={20} aria-hidden />
      {label && <span>{label}</span>}
    </button>
  );
}

export function Dialog({ title, onClose, children, wide }) {
  const r = useLeave(),
    { t } = useLang();
  useEffect(() => {
    const d = r.current;
    d.showModal();
    return () => d.open && d.close();
  }, []);
  return (
    <dialog
      ref={r}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === r.current && onClose()}
    >
      <div className="dialog">
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon" onClick={onClose} aria-label={t('Close', 'बंद करा')}>
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Logo({ dark: onDark, small }) {
  const { lang } = useLang(),
    night = useDark(),
    dark = onDark || night, // the light sheet is the one for dark surfaces
    id = useId();
  return (
    <span className={`logo${dark ? ' dark' : ''}${small ? ' small' : ''}`}>
      <svg viewBox="0 0 100 124" aria-hidden="true">
        <defs>
          <clipPath id={id}>
            <path d="M12 0H66L100 34V112a12 12 0 0 1-12 12H12a12 12 0 0 1-12-12V12A12 12 0 0 1 12 0Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id})`}>
          <path d="M0 0H100V124H0Z" fill={dark ? '#F5FAFA' : '#123F4B'} />
          {[8, 17, 26, 35].map((r, i) => (
            <path
              key={r}
              className="logo-ring"
              style={{ '--i': i }}
              d={`M${50 - r * 0.96} 140V90A${r * 0.96} ${r * 1.12} 0 0 1 ${50 + r * 0.96} 90V140`}
              fill="none"
              stroke={dark ? '#82ABB4' : '#F5FAFA'}
              strokeWidth="4.8"
            />
          ))}
          <path
            d="M-6 100C16 86 32 108 54 96S86 78 108 88"
            fill="none"
            stroke={dark ? '#F5FAFA' : '#123F4B'}
            strokeWidth="19"
          />
          <path
            d="M-6 100C16 86 32 108 54 96S86 78 108 88"
            fill="none"
            stroke={dark ? '#2B7181' : '#82ABB4'}
            strokeWidth="10.5"
          />
        </g>
        <path d="M66 0V26a8 8 0 0 0 8 8H100Z" fill="#C8F53C" />
      </svg>
      <b>{lang === 'en' ? 'Dastavez' : 'दस्तावेज़'}</b>
    </span>
  );
}

export function Meter({ n, of = 8 }) {
  const { t } = useLang();
  return (
    <span
      className="meter"
      role="img"
      aria-label={t(`${n} of ${of} evidence items present`, `${of} पैकी ${n} पुरावे उपलब्ध`, `${of} में से ${n} सबूत मौजूद`)}
    >
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < n ? 'on' : ''} />
      ))}
    </span>
  );
}

export function NoMap() {
  const { t } = useLang();
  return (
    <p className="nomap">
      {t(
        'This browser cannot draw maps. Turn on graphics acceleration in the browser settings, or open the app in another browser.',
        'हा ब्राउझर नकाशा दाखवू शकत नाही. ब्राउझरच्या सेटिंगमध्ये ग्राफिक्स अ‍ॅक्सिलरेशन चालू करा किंवा दुसऱ्या ब्राउझरमध्ये अ‍ॅप उघडा.',
        'यह ब्राउज़र नक्शा नहीं दिखा सकता। ब्राउज़र की सेटिंग में ग्राफ़िक्स एक्सेलरेशन चालू करें, या ऐप किसी दूसरे ब्राउज़र में खोलें।',
      )}
    </p>
  );
}

/** One broken part must not turn the whole screen white. */
export class Safe extends Component {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidUpdate(old) {
    if (this.state.bad && old.at !== this.props.at) this.setState({ bad: false });
  }
  render() {
    return this.state.bad ? <Broken /> : this.props.children;
  }
}
function Broken() {
  const { t } = useLang();
  return (
    <div className="page">
      <p className="problem">
        {t(
          'This page could not be shown. Load it again. If that does not help, your graphics settings may be stopping the map.',
          'हे पान दाखवता आले नाही. पुन्हा लोड करा. तरीही न दिसल्यास ग्राफिक्स सेटिंगमुळे नकाशा अडत असेल.',
          'यह पन्ना नहीं दिखाया जा सका। फिर से लोड करें। फिर भी न दिखे तो ग्राफ़िक्स सेटिंग नक्शे को रोक रही होगी।',
        )}
      </p>
      <Btn onClick={() => window.location.reload()}>{t('Load again', 'पुन्हा लोड करा', 'फिर से लोड करें')}</Btn>
    </div>
  );
}
