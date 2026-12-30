import { FileJson, FileSpreadsheet, FileText } from 'lucide-react';
import Lines from '../Lines.jsx';
import { call, saveBlob, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { useGuide } from '../Panu.jsx';
import { Btn, Meter, Problem, STATUS, Status, statusOrder, useAct, Wait } from '../ui.jsx';
import Fold from '../Fold.jsx';
import Figure from '../figures/Figure.jsx';
import reader from '../figures/reader.js';
import { Link } from 'react-router-dom';

export default function Report() {
  const { t, p, lang } = useLang(),
    { me } = useMe(),
    { data, error } = useApi('/claims'),
    act = useAct();
  useGuide(
    'report',
    {
      en: 'One page about the whole village. Download it as a PDF, a table, or a map file.',
      mr: 'संपूर्ण गावाचे एक पान. PDF, तक्ता किंवा नकाशा फाइल म्हणून डाउनलोड करा.',
    },
    [],
  );
  if (!data)
    return error ? (
      <div className="page">
        <Problem error={error} />
      </div>
    ) : (
      <Wait>{t('Counting', 'मोजत आहे')}</Wait>
    );
  const get = (k, f) =>
    act.run(k, async () =>
      saveBlob(
        await call(`/${f}${k === 'pdf' ? `?lang=${lang}` : ''}`),
        f === 'report.pdf' ? 'village_report.pdf' : f.replace('report', 'village_claims'),
      ),
    );
  return (
    <div className="page">
      <header className="page-head">
        <Lines on="rail" />
        <div>
          <h1>{t('Village report', 'गाव अहवाल')}</h1>
          <p>
            {p(me.area.name)}, {p(me.area.event?.name)}, {t(`${data.n} claims`, `${data.n} दावे`, `${data.n} दावे`)}.{' '}
            {t(
              `On average ${data.average} of 8 evidence items are present.`,
              `सरासरी 8 पैकी ${data.average} पुरावे उपलब्ध.`,
              `औसतन 8 में से ${data.average} सबूत मौजूद हैं।`,
            )}
          </p>
        </div>
        <Figure of={reader} className="head-who" enter="rise" />
        <div className="row">
          <Btn kind="main" Icon={FileText} busy={act.busy === 'pdf'} onClick={() => get('pdf', 'report.pdf')}>
            PDF
          </Btn>
        </div>
      </header>
      <Problem error={act.error} />
      <div
        className="bar"
        role="img"
        aria-label={statusOrder.map((s) => `${p(STATUS[s])} ${data.count[s]}`).join(', ')}
      >
        {statusOrder
          .slice()
          .reverse()
          .map(
            (s) =>
              data.count[s] > 0 && (
                <div key={s} className={`is-${s}`} style={{ flexGrow: data.count[s] }}>
                  <i />
                  <b>{data.count[s]}</b>
                  <span>{p(STATUS[s])}</span>
                </div>
              ),
          )}
      </div>
      <Fold name="files" className="panel" title={t('Other files', 'इतर फाइल', 'दूसरी फ़ाइलें')} note="CSV, GeoJSON">
        <div className="row">
          <Btn
            Icon={FileSpreadsheet}
            busy={act.busy === 'csv'}
            onClick={() => act.run('csv', async () => saveBlob(await call('/report.csv'), 'village_claims.csv'))}
          >
            {t('Table (CSV)', 'तक्ता (CSV)')}
          </Btn>
          <Btn
            Icon={FileJson}
            busy={act.busy === 'geo'}
            onClick={() =>
              act.run('geo', async () => {
                const g = await call('/report.geojson');
                saveBlob(
                  g instanceof Blob ? g : new Blob([JSON.stringify(g)], { type: 'application/geo+json' }),
                  'village_claims.geojson',
                );
              })
            }
          >
            {t('Map file (GeoJSON)', 'नकाशा फाइल (GeoJSON)')}
          </Btn>
        </div>
      </Fold>
      <Fold
        name="table"
        className="panel"
        open
        title={t('Every claim in a table', 'सर्व दावे तक्त्यात', 'सभी दावे तालिका में')}
        note={data.n}
      >
        <div className="scrollx">
          <table className="plain rows">
            <thead>
              <tr>
                <th>{t('Claim', 'दावा')}</th>
                <th>{t('Farmer', 'शेतकरी')}</th>
                <th>{t('Crop', 'पीक')}</th>
                <th>{t('Area', 'क्षेत्र')}</th>
                <th>{t('Status', 'स्थिती')}</th>
                <th>{t('Items present', 'उपलब्ध पुरावे')}</th>
                <th>{t('Strength', 'ताकद')}</th>
              </tr>
            </thead>
            <tbody>
              {data.claims.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link to={`/officer/claims/${c.id}`}>{c.id}</Link>
                  </td>
                  <td>{p(c.name)}</td>
                  <td>{p(c.crop_name)}</td>
                  <td>
                    {c.area_ha} {t('ha', 'हेक्टर')}
                  </td>
                  <td>
                    <Status s={c.status} />
                  </td>
                  <td>
                    <Meter n={c.completeness} />
                  </td>
                  <td>{c.strength}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Fold>
    </div>
  );
}
