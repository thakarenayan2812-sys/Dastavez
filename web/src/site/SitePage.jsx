// What the reading pages of the public website share: the dark top, the line with stops, and a table that becomes a list on phones.
import { useLang } from '../lib/lang.jsx';
import SiteLand from './SiteLand.jsx';
import SiteWords from './SiteWords.jsx';
import './pages.css';

/** `land` names the scene (SiteLand.jsx), `pick` stands under the first words, the rest below the land. */
export function Top({ title, lead, land, pick, children }) {
  return (
    <section className="s-top s-landed">
      <div className="s-top-head">
        <SiteLand of={land} />
        <div className="s-top-words">
          <h1>
            <SiteWords key={title}>{title}</SiteWords>
          </h1>
          <p className="s-lead">{lead}</p>
          {pick}
        </div>
      </div>
      {children && <div className="s-top-rest">{children}</div>}
    </section>
  );
}

/** One line with stops. `mine` marks the stops of the reader. */
export function Path({ stops, mine, label }) {
  const { p } = useLang(),
    n = stops.length,
    y = (i) => (i % 2 ? 34 : 14),
    d = stops.reduce((s, _, i) => {
      const x = (i + 0.5) * 100;
      return i ? `${s} C${x - 50} ${y(i - 1)} ${x - 50} ${y(i)} ${x} ${y(i)}` : `M0 30 C20 30 20 ${y(0)} ${x} ${y(0)}`;
    }, '');
  return (
    <div className="s-path">
      <svg viewBox={`0 0 ${n * 100} 48`} preserveAspectRatio="none" aria-hidden="true">
        <path d={`${d} C${n * 100 - 20} ${y(n - 1)} ${n * 100 - 20} 24 ${n * 100} 24`} />
      </svg>
      <ol aria-label={label} style={{ '--n': n }}>
        {stops.map(([who, what], i) => (
          <li key={i} className={mine?.includes(i) ? 's-mine' : ''}>
            <i aria-hidden="true">{i + 1}</i>
            <b>{p(who)}</b>
            <span>{p(what)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** `rows` hold words in three languages. The first cell names the row. */
export function Table({ head, rows, caption, marks }) {
  const { p } = useLang();
  return (
    <table className="s-table">
      <caption className="s-hid">{caption}</caption>
      <thead>
        <tr>
          {head.map((h, i) => (
            <th key={i} scope="col">
              {marks?.[i] ?? h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) =>
              j ? (
                <td key={j}>
                  <span className="s-cell">{marks?.[j] ?? head[j]}</span>
                  {p(c)}
                </td>
              ) : (
                <th key={j} scope="row">
                  {p(c)}
                </th>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
