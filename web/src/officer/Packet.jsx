import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink, FileText, ShieldCheck } from 'lucide-react';
import Lines from '../Lines.jsx';
import { useApi } from '../lib/api.js';
import { say3, useLang } from '../lib/lang.jsx';
import { useGuide } from '../Panu.jsx';
import { Problem, Status, Wait } from '../ui.jsx';
import { FieldPicture } from '../FieldPicture.jsx';
import { Qr } from './Claim.jsx';

export default function Packet() {
  const { id } = useParams(),
    { t, day } = useLang(),
    { data, error } = useApi(`/packets/${id}`),
    [pdf, setPdf] = useState(false);
  useGuide(
    'packet',
    {
      en: 'This file is now sealed. Download the PDF. If anyone changes it, the QR code page will show it.',
      mr: 'ही फाइल आता मोहोरबंद आहे. PDF डाउनलोड करा. कोणी बदल केल्यास QR कोडचे पान ते दाखवेल.',
    },
    [],
  );
  if (error)
    return (
      <div className="page">
        <Problem error={error} />
      </div>
    );
  if (!data) return <Wait>{t('Opening the file', 'फाइल उघडत आहे')}</Wait>;
  const c = data.content,
    M = (en, mr) => say3(c.lang, en, mr);
  return (
    <div className="page packet">
      <header className="page-head">
        <Lines on="rail" />
        <div>
          <Link to={`/officer/claims/${c.claim}`} className="back">
            <ArrowLeft size={18} aria-hidden />
            {c.claim}
          </Link>
          <h1>
            {t('Claim file', 'दावा फाइल')} {id}
          </h1>
          <p>
            {t(`Version ${data.version}`, `आवृत्ती ${data.version}`, `संस्करण ${data.version}`)}, {c.made}
          </p>
        </div>
        <div className="row">
          <a className="btn main" href={`/api/packets/${id}.pdf`} download={`${c.claim}_${id}.pdf`}>
            <Download size={18} aria-hidden />
            <span>{t('Download PDF', 'PDF डाउनलोड करा')}</span>
          </a>
          <button type="button" className="btn quiet" onClick={() => setPdf(!pdf)}>
            <FileText size={18} aria-hidden />
            <span>{pdf ? t('Show as a page', 'पान म्हणून दाखवा') : t('Show the PDF', 'PDF दाखवा')}</span>
          </button>
        </div>
      </header>
      {pdf ? (
        <iframe className="pdf" src={`/api/packets/${id}.pdf`} title={id} />
      ) : (
        <article className="file" lang={c.lang}>
          <header className="title">
            <div>
              <h2>
                {c.claim} {c.farmer}
              </h2>
              <p>
                {c.crop}, {c.season}, {c.area_ha} {M('ha', 'हेक्टर')}
                {c.sample && <em>{M('Sample', 'नमुना')}</em>}
              </p>
            </div>
            <Status s={c.status} big />
          </header>
          {c.field && c.dates?.crop_before && c.dates.crop_after && (
            <div className="twopics">
              <figure>
                <FieldPicture
                  scene={data.scene_meta.key}
                  ring={c.field}
                  layer={`colour_${c.dates.crop_before}.jpg`}
                  label={M('Before', 'आधी')}
                />
                <figcaption>
                  {M('Before', 'आधी')}, {day(c.dates.crop_before, true)}
                </figcaption>
              </figure>
              <figure>
                <FieldPicture
                  scene={data.scene_meta.key}
                  ring={c.field}
                  layer={`colour_${c.dates.crop_after}.jpg`}
                  water={c.dates.radar_after}
                  label={M('After', 'नंतर')}
                />
                <figcaption>{M('After. Blue: newly under water', 'नंतर. निळा: नव्याने पाण्याखाली')}</figcaption>
              </figure>
            </div>
          )}
          <div className="four">
            {c.questions.map((q) => (
              <div key={q.q} className={`is-${q.status}`}>
                <header>
                  <h3>{q.q}</h3>
                  <Status s={q.status} />
                </header>
                <p>{q.why}</p>
              </div>
            ))}
          </div>
          <h3>{M('Evidence list', 'पुराव्यांची यादी')}</h3>
          <table className="plain">
            <tbody>
              {c.evidence.map((e) => (
                <tr key={e.id}>
                  <td>{e.id}</td>
                  <td>{e.source}</td>
                  <td>{e.date ? day(e.date, true) : '-'}</td>
                  <td>{e.text}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="two">
            <div>
              <h3>{M('What is missing', 'काय उपलब्ध नाही')}</h3>
              <ul className="dots">
                {(c.gaps.length ? c.gaps : [M('Nothing', 'काहीही नाही')]).map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>{M('What is uncertain', 'कशाबद्दल खात्री नाही')}</h3>
              <ul className="dots">
                {c.uncertain.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            </div>
          </div>
          <h3>{M('Earlier claims in the records', 'नोंदींमधील आधीचे दावे')}</h3>
          <ul className="dots">
            {(c.history.length
              ? c.history.map((h) => `${h.season}, ${h.scheme}: ${h.decision}${h.reason ? `. ${h.reason}` : ''}`)
              : [
                  M(
                    'Previous claim history: not available from the records we have.',
                    'आधीच्या दाव्यांचा इतिहास: आमच्याकडील नोंदींमध्ये उपलब्ध नाही.',
                  ),
                ]
            ).map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <h3>{M('Points for the officer to check', 'अधिकाऱ्याने तपासायचे मुद्दे')}</h3>
          <ul className="dots">
            {(c.checks.length ? c.checks : [M('No points raised.', 'कोणताही मुद्दा नाही.')]).map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <div className="sealbox">
            <Qr text={data.url} size={132} />
            <div>
              <h3>
                <ShieldCheck size={20} aria-hidden />
                {M('Seal', 'मोहोर')}
              </h3>
              <p>
                {M('Scan to check that this file has not been changed.', 'ही फाइल बदललेली नाही हे तपासण्यासाठी स्कॅन करा.')}
              </p>
              <code>{data.hash}</code>
              <Link to={`/verify/${id}`} target="_blank">
                {M('Open the check page', 'तपासणी पान उघडा')} <ExternalLink size={14} aria-hidden />
              </Link>
            </div>
          </div>
          <p className="fine">
            {M(
              'Draft prepared by Dastavez to support an authorised officer. It does not establish ownership and does not approve compensation.',
              'अधिकृत अधिकाऱ्याच्या मदतीसाठी दस्तावेज़ने तयार केलेला मसुदा. हा मालकी सिद्ध करत नाही आणि भरपाई मंजूर करत नाही.',
            )}
          </p>
        </article>
      )}
    </div>
  );
}
