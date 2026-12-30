// Find a real village by name, or by district and taluka. Used on the Villages and Any place pages.
import { useEffect, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { call, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { Problem } from '../ui.jsx';

export default function VillageFinder({ onPick, picked }) {
  const { t, p } = useLang(),
    states = useApi('/villages/states'),
    [st, setSt] = useState('MH'),
    areas = useApi(`/villages/districts?st=${st}`),
    [q, setQ] = useState(''),
    [d, setD] = useState(''),
    [tal, setTal] = useState(''),
    [list, setList] = useState(null),
    [error, setError] = useState(null);
  useEffect(() => {
    if (q.trim().length < 2 && !d) {
      setList(null);
      return undefined;
    }
    const a = new AbortController(),
      w = setTimeout(async () => {
        try {
          const s = new URLSearchParams({ q: q.trim(), st, district: d, taluka: tal });
          setList(await call(`/villages/search?${s}`, { signal: a.signal }));
          setError(null);
        } catch (e) {
          if (e.name !== 'AbortError') setError(e);
        }
      }, 220);
    return () => {
      clearTimeout(w);
      a.abort();
    };
  }, [q, st, d, tal]);
  const all = states.data?.states || [],
    now = all.find((x) => x.id === st),
    dist = areas.data?.find((x) => x.id === d);
  return (
    <div className="finder" data-g="find">
      <label className="search">
        <Search size={17} aria-hidden />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('Village name in English', 'गावाचे नाव इंग्रजीत')}
          aria-label={t('Find a village', 'गाव शोधा')}
        />
      </label>
      <div className="finder-row">
        <select
          aria-label={t('State', 'राज्य')}
          value={st}
          onChange={(e) => {
            setSt(e.target.value);
            setD('');
            setTal('');
          }}
        >
          {all.map((x) => (
            <option key={x.id} value={x.id}>
              {p(x.name)}
            </option>
          ))}
        </select>
        <select
          aria-label={t('District', 'जिल्हा')}
          value={d}
          onChange={(e) => {
            setD(e.target.value);
            setTal('');
          }}
        >
          <option value="">{t('Any district', 'कोणताही जिल्हा')}</option>
          {areas.data?.map((x) => (
            <option key={x.id} value={x.id}>
              {p(x.name)}
            </option>
          ))}
        </select>
        {dist && dist.talukas.length > 1 && (
          <select aria-label={t('Taluka', 'तालुका')} value={tal} onChange={(e) => setTal(e.target.value)}>
            <option value="">{t('Any taluka', 'कोणताही तालुका')}</option>
            {dist.talukas.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
      </div>
      <Problem error={error || states.error} />
      {list ? (
        <ul className="placelist" aria-live="polite">
          {list.map((v) => (
            <li key={v.id}>
              <button type="button" aria-pressed={picked === v.id} onClick={() => onPick(v)}>
                <MapPin size={20} aria-hidden />
                <span>
                  <b>{v.name}</b>
                  <small>
                    {p(v.taluka)}, {p(v.district)}
                    {v.opened && `. ${t('Already open', 'आधीच सुरू')}`}
                  </small>
                </span>
              </button>
            </li>
          ))}
          {!list.length && (
            <li className="empty">
              {t('No village with this name. Try another spelling.', 'या नावाचे गाव नाही. वेगळे स्पेलिंग वापरून पहा.')}
            </li>
          )}
        </ul>
      ) : (
        now && (
          <p className="note">
            {t(
              `${now.villages.toLocaleString('en-IN')} villages of ${now.name.en} are listed here.`,
              `${now.name.mr} मधील ${now.villages.toLocaleString('en-IN')} गावे येथे आहेत.`,
              `${now.name.hi} के ${now.villages.toLocaleString('en-IN')} गाँव यहाँ हैं।`,
            )}
          </p>
        )
      )}
    </div>
  );
}
