// One box that finds everything: pages, claims, people's names, villages and actions. Opens with Ctrl K or /.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CornerDownLeft, FileText, Keyboard, Languages, LogOut, MapPinned, Search } from 'lucide-react';
import { useLeave } from '../leave.js';
import { post, useApi } from '../lib/api.js';
import { keep, LANGS, useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { Dialog, Status } from '../ui.jsx';

export const openFinder = (only) => dispatchEvent(new CustomEvent('dz-find', { detail: only || null }));
const typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;

/** Keys that work on every officer page. */
export default function Finder({ links, onOut, onVillage }) {
  const [open, setOpen] = useState(null),
    [keys, setKeys] = useState(false),
    nav = useNavigate();
  useEffect(() => {
    const show = (e) => setOpen({ only: e.detail });
    const press = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((x) => (x ? null : { only: null }));
        return;
      }
      if (typing(e) || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
      const n = e.altKey && /^Digit[1-9]$/.test(e.code) ? +e.code.slice(5) : 0;
      if (n && links[n - 1]) {
        e.preventDefault();
        nav(links[n - 1][0] ? `/officer/${links[n - 1][0]}` : '/officer');
      } else if (e.key === '/') {
        e.preventDefault();
        setOpen({ only: null });
      } else if (e.key === '?') setKeys(true);
    };
    addEventListener('dz-find', show);
    addEventListener('keydown', press);
    return () => {
      removeEventListener('dz-find', show);
      removeEventListener('keydown', press);
    };
  }, [links, nav]);
  return (
    <>
      {open && (
        <Box
          only={open.only}
          links={links}
          onOut={onOut}
          onVillage={onVillage}
          onKeys={() => setKeys(true)}
          onClose={() => setOpen(null)}
        />
      )}
      {keys && <Keys links={links} onClose={() => setKeys(false)} />}
    </>
  );
}

function Box({ only, links, onClose, onOut, onKeys, onVillage }) {
  const { t, p, lang, setLang } = useLang(),
    { me } = useMe(),
    nav = useNavigate(),
    claims = useApi('/claims'),
    towns = useApi(me.main ? '/villages/opened' : null),
    [q, setQ] = useState(''),
    [at, setAt] = useState(0),
    dlg = useLeave('up'),
    list = useRef(null);
  useEffect(() => {
    dlg.current.showModal();
  }, []);
  const G = {
    claims: t('Claims in this village', 'या गावातील दावे', 'इस गाँव के दावे'),
    recent: t('Opened recently', 'नुकतेच उघडलेले', 'हाल में खोले गए'),
    pages: t('Pages', 'पाने', 'पन्ने'),
    towns: t('Villages', 'गावे'),
    acts: t('Actions', 'कृती', 'काम'),
  };
  const all = useMemo(() => {
    const seen = JSON.parse(keep.get('dz-opened') || '[]')
      .slice()
      .reverse();
    const cs = (claims.data?.claims || []).map((c) => ({
      g: 'claims',
      k: c.id,
      Icon: FileText,
      name: p(c.name),
      more: c.id,
      find: `${c.id} ${c.name.en} ${c.name.mr} ${c.name.hi}`,
      status: c.status,
      go: () => nav(`/officer/claims/${c.id}`),
    }));
    const rows = {
      recent: seen
        .map((id) => cs.find((c) => c.k === id))
        .filter(Boolean)
        .slice(0, 4)
        .map((c) => ({ ...c, g: 'recent' })),
      pages: links.map(([to, Icon, name], i) => ({
        g: 'pages',
        k: `p${to}`,
        Icon,
        name,
        more: `Alt ${i + 1}`,
        find: name,
        go: () => nav(to ? `/officer/${to}` : '/officer'),
      })),
      towns: (towns.data || []).map((v) => ({
        g: 'towns',
        k: v.code,
        Icon: MapPinned,
        name: p(v.name),
        more: v.now
          ? t('You are here', 'तुम्ही येथे आहात', 'आप यहाँ हैं')
          : t(`${v.claims} claims`, `${v.claims} दावे`, `${v.claims} दावे`),
        find: `${v.name.en} ${v.name.mr} ${v.name.hi || ''}`,
        go: () => onVillage(v),
      })),
      acts: [
        ...LANGS.filter(([k]) => k !== lang).map(([k, n]) => ({
          g: 'acts',
          k: `l${k}`,
          Icon: Languages,
          name: n,
          find: `${n} language ${k}`,
          go: () => setLang(k),
        })),
        {
          g: 'acts',
          k: 'keys',
          Icon: Keyboard,
          name: t('Keyboard shortcuts', 'कीबोर्ड शॉर्टकट', 'कीबोर्ड शॉर्टकट'),
          more: '?',
          find: 'keyboard shortcuts keys help',
          go: onKeys,
        },
        { g: 'acts', k: 'out', Icon: LogOut, name: t('Log out', 'बाहेर पडा'), find: 'log out exit', go: onOut },
      ],
    };
    const x = q.trim().toLowerCase();
    if (only === 'towns') return rows.towns.filter((r) => !x || r.find.toLowerCase().includes(x));
    if (!x) return [...rows.recent, ...rows.pages, ...rows.acts];
    const ok = (r) => `${r.name} ${r.find}`.toLowerCase().includes(x);
    return [
      ...cs.filter(ok).slice(0, 7),
      ...rows.towns.filter(ok).slice(0, 6),
      ...rows.pages.filter(ok),
      ...rows.acts.filter(ok),
    ];
  }, [claims.data, towns.data, q, lang, only]);
  const pick = (r) => {
    onClose();
    r?.go();
  };
  useEffect(() => {
    // the braces matter: newer browsers return a promise here, and React would call it as a clean-up
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [at]);
  return (
    <dialog
      ref={dlg}
      className="finder-box"
      aria-label={t('Find anything', 'काहीही शोधा', 'कुछ भी खोजें')}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === dlg.current && onClose()}
    >
      <label className="finder-in">
        <Search size={21} aria-hidden />
        <input
          autoFocus
          value={q}
          role="combobox"
          aria-expanded="true"
          aria-controls="found"
          aria-activedescendant={all[at] ? `f-${at}` : undefined}
          placeholder={
            only === 'towns'
              ? t('Which village?', 'कोणते गाव?', 'कौन सा गाँव?')
              : t('Name, claim number, village or page', 'नाव, दावा क्रमांक, गाव किंवा पान', 'नाम, दावा नंबर, गाँव या पन्ना')
          }
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (d) {
              e.preventDefault();
              setAt((i) => (i + d + all.length) % Math.max(1, all.length));
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              if (all[at]) pick(all[at]);
            }
          }}
        />
        <kbd>Esc</kbd>
      </label>
      <ul id="found" role="listbox" ref={list}>
        {all.map((r, i) => (
          <li key={r.g + r.k} role="presentation">
            {r.g !== all[i - 1]?.g && <h3>{G[r.g]}</h3>}
            <button
              type="button"
              id={`f-${i}`}
              role="option"
              aria-selected={i === at}
              tabIndex="-1"
              onMouseMove={() => at !== i && setAt(i)}
              onClick={() => pick(r)}
            >
              <span className="chip-i">
                <r.Icon size={17} aria-hidden />
              </span>
              <b>{r.name}</b>
              {r.status && <Status s={r.status} />}
              {r.more && <small>{r.more}</small>}
              <CornerDownLeft size={15} aria-hidden className="enter" />
            </button>
          </li>
        ))}
        {!all.length && (
          <li className="empty">
            {claims.loading || towns.loading
              ? t('Looking', 'शोधत आहे', 'खोज रहे हैं')
              : t(
                  'Nothing matches. Try part of a name or a claim number.',
                  'काहीही जुळत नाही. नावाचा भाग किंवा दावा क्रमांक टाका.',
                  'कुछ नहीं मिला। नाम का हिस्सा या दावा नंबर लिखें।',
                )}
          </li>
        )}
      </ul>
    </dialog>
  );
}

function Keys({ links, onClose }) {
  const { t } = useLang();
  const rows = [
    ['Ctrl K', t('Find anything', 'काहीही शोधा', 'कुछ भी खोजें')],
    ['/', t('Find anything', 'काहीही शोधा', 'कुछ भी खोजें')],
    ...links.map(([, , name], i) => [`Alt ${i + 1}`, name]),
    ['Esc', t('Close what is open', 'उघडलेले बंद करा', 'खुला हुआ बंद करें')],
    ['?', t('This list', 'ही यादी', 'यह सूची')],
  ];
  return (
    <Dialog title={t('Keyboard shortcuts', 'कीबोर्ड शॉर्टकट', 'कीबोर्ड शॉर्टकट')} onClose={onClose}>
      <dl className="keys">
        {rows.map(([k, n]) => (
          <div key={k}>
            <dt>
              {k.split(' ').map((x) => (
                <kbd key={x}>{x}</kbd>
              ))}
            </dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
