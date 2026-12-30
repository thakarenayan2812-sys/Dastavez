// The rights in one place: see, correct, withdraw, erase, complain, name someone.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eraser, MessageSquareWarning, PencilLine, UserRoundPlus } from 'lucide-react';
import { post, saveBlob, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { Btn, Dialog, Problem, useAct, Wait } from '../ui.jsx';
import { Phone } from './parts.jsx';

export default function MyData() {
  const { t, p, day, time } = useLang(),
    nav = useNavigate(),
    { data: d, error, reload } = useApi('/farmer/data'),
    act = useAct(),
    [box, setBox] = useState(null),
    [text, setText] = useState('');
  const KIND = {
    correct: t('Correct my details', 'माझी माहिती दुरुस्त करा'),
    complain: t('Send a complaint', 'तक्रार पाठवा'),
    nominate: t('Name someone to act for me', 'माझ्या वतीने व्यक्ती नेमा'),
    erase: t('Erase', 'पुसा'),
  };
  const ask = {
    correct: t('What is wrong, and what is correct?', 'काय चुकीचे आहे आणि बरोबर काय आहे?'),
    complain: t('What happened?', 'काय झाले?'),
    nominate: t('Their name and how they are related to you', 'त्यांचे नाव आणि तुमच्याशी नाते'),
  };
  return (
    <Phone tabs back={() => nav('/farmer')} sample>
      <section className="mydata">
        <h1>{t('My data', 'माझी माहिती')}</h1>
        <Problem error={error || act.error} />
        {!d ? (
          !error && <Wait>{t('Opening', 'उघडत आहे')}</Wait>
        ) : (
          <>
            <dl className="recap">
              <div>
                <dt>{t('Name', 'नाव')}</dt>
                <dd>{d.account.name}</dd>
              </div>
              <div>
                <dt>{t('Mobile', 'मोबाईल')}</dt>
                <dd>{d.account.mobile}</dd>
              </div>
              <div>
                <dt>{t('Who can see it', 'कोण पाहू शकते')}</dt>
                <dd>{p(d.seen_by)}</dd>
              </div>
            </dl>
            <Btn
              Icon={Download}
              onClick={() =>
                saveBlob(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }), 'my_dastavez_data.json')
              }
            >
              {t('Download everything', 'सर्व माहिती डाउनलोड करा')}
            </Btn>
            {d.claims.map((c) => (
              <article className="mycard" key={c.id}>
                <div>
                  <h2>{c.id}</h2>
                  <p>
                    {t(
                      `${c.files.length} photos and papers`,
                      `${c.files.length} फोटो आणि कागद`,
                      `${c.files.length} फ़ोटो और कागज़`,
                    )}
                    , {t('started', 'सुरू')} {time(c.started)}
                  </p>
                  {c.state === 'open' ? (
                    <div className="row">
                      <Btn onClick={() => setBox({ kind: 'withdraw', claim: c.id })}>
                        {t('Withdraw consent', 'संमती मागे घ्या')}
                      </Btn>
                      <Btn Icon={Eraser} onClick={() => setBox({ kind: 'erase', claim: c.id })}>
                        {t('Ask to erase', 'पुसण्याची विनंती करा')}
                      </Btn>
                    </div>
                  ) : (
                    <p className="note">
                      {c.state === 'erased'
                        ? t('Erased', 'पुसले')
                        : `${t('Closed. Erase date', 'बंद. पुसण्याची तारीख')}: ${day(c.erase_on, true)}`}{' '}
                      {c.state === 'closed' && !d.requests.some((r) => r.kind === 'erase' && r.claim === c.id) && (
                        <button type="button" className="link" onClick={() => setBox({ kind: 'erase', claim: c.id })}>
                          {t('Ask to erase', 'पुसण्याची विनंती करा')}
                        </button>
                      )}
                    </p>
                  )}
                </div>
              </article>
            ))}
            <h2>{t('Ask the office', 'कार्यालयाला विचारा')}</h2>
            <div className="stack">
              {[
                ['correct', PencilLine],
                ['complain', MessageSquareWarning],
                ['nominate', UserRoundPlus],
              ].map(([k, I]) => (
                <Btn
                  key={k}
                  Icon={I}
                  onClick={() => {
                    setText('');
                    setBox({ kind: k, claim: d.claims.find((c) => c.state === 'open')?.id });
                  }}
                >
                  {KIND[k]}
                </Btn>
              ))}
            </div>
            {d.requests.length > 0 && (
              <>
                <h2>{t('Your requests', 'तुमच्या विनंत्या')}</h2>
                <ul className="notes">
                  {d.requests.map((r) => (
                    <li key={r.id}>
                      <b>{KIND[r.kind]}</b>
                      {r.text && <p>{r.text}</p>}
                      <small>
                        {time(r.asked)}.{' '}
                        {r.answered
                          ? `${t('Answer', 'उत्तर')}: ${r.answer || t('Done', 'झाले')}`
                          : t('Waiting. The office has up to 90 days.', 'प्रतीक्षा. कार्यालयाकडे 90 दिवसांपर्यंत वेळ आहे.')}
                      </small>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h2>{t('What you agreed to', 'तुम्ही कशाला संमती दिली')}</h2>
            <ul className="notes">
              {d.consents.map((c) => (
                <li key={c.id}>
                  <b>{c.claim || t('Account', 'खाते')}</b>
                  <small>
                    {t('Agreed', 'संमती')} {time(c.agreed)}
                    {c.withdrawn && `. ${t('Withdrawn', 'मागे घेतली')} ${time(c.withdrawn)}`}
                  </small>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      {box &&
        (box.kind === 'withdraw' || box.kind === 'erase' ? (
          <Dialog
            title={
              box.kind === 'erase'
                ? t(`Erase ${box.claim}?`, `${box.claim} पुसायचा का?`, `${box.claim} मिटाएँ?`)
                : t(
                    `Withdraw consent for ${box.claim}?`,
                    `${box.claim} साठी संमती मागे घ्यायची का?`,
                    `${box.claim} के लिए सहमति वापस लें?`,
                  )
            }
            onClose={() => setBox(null)}
          >
            <p>
              {t(
                'Your claim closes now. The officer can no longer use it. A PDF that was already downloaded cannot be called back.',
                'तुमचा दावा आत्ता बंद होईल. अधिकारी तो वापरू शकणार नाहीत. आधीच डाउनलोड केलेली PDF परत घेता येत नाही.',
              )}
            </p>
            {box.kind === 'erase' && (
              <p>
                {t(
                  'Offices must keep records for a year, so you will see the erase date here.',
                  'कार्यालयांना एक वर्ष नोंदी ठेवाव्या लागतात, त्यामुळे पुसण्याची तारीख येथे दिसेल.',
                )}
              </p>
            )}
            <Problem error={act.error} />
            <div className="row end">
              <Btn onClick={() => setBox(null)}>{t('Keep my claim', 'माझा दावा ठेवा')}</Btn>
              <Btn
                kind="danger"
                busy={act.busy}
                onClick={() =>
                  act.run('x', async () => {
                    if (box.kind === 'erase') await post('/farmer/data', { kind: 'erase', claim: box.claim });
                    else await post(`/farmer/claims/${box.claim}/withdraw`);
                    setBox(null);
                    reload();
                  })
                }
              >
                {box.kind === 'erase'
                  ? t('Close and ask to erase', 'बंद करा आणि पुसण्याची विनंती करा')
                  : t('Withdraw', 'मागे घ्या')}
              </Btn>
            </div>
          </Dialog>
        ) : (
          <Dialog title={KIND[box.kind]} onClose={() => setBox(null)}>
            <label className="field">
              <span>{ask[box.kind]}</span>
              <textarea rows="4" maxLength="600" value={text} onChange={(e) => setText(e.target.value)} />
            </label>
            <Problem error={act.error} />
            <Btn
              kind="main big"
              busy={act.busy}
              disabled={text.trim().length < 2}
              onClick={() =>
                act.run('x', async () => {
                  await post('/farmer/data', { kind: box.kind, claim: box.claim || null, text });
                  setBox(null);
                  reload();
                })
              }
            >
              {t('Send', 'पाठवा')}
            </Btn>
          </Dialog>
        ))}
    </Phone>
  );
}
