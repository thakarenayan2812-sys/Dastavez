import { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import Lines from '../Lines.jsx';
import { call, post, saveBlob, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useGuide } from '../Panu.jsx';
import { Btn, Problem, useAct, Wait } from '../ui.jsx';
import Fold from '../Fold.jsx';
import Figure from '../figures/Figure.jsx';
import looker from '../figures/looker.js';

const pc = (x) => (x == null ? '-' : `${Math.round(x * 100)}%`);
export default function Proof() {
  const { t, p, day, time } = useLang(),
    agree = useApi('/proof/agreement'),
    prep = useApi('/proof/prep-times'),
    act = useAct(),
    [s, setS] = useState(null);
  useGuide(
    'proof',
    {
      en: 'Here you can test the engine yourself. Every number is measured now, not saved.',
      mr: 'येथे तुम्ही यंत्रणा स्वतः तपासू शकता. प्रत्येक आकडा आत्ता मोजला जातो, जतन केलेला नाही.',
    },
    [],
  );
  const min = (x) =>
    t(
      `${Math.floor(x / 60)} min ${x % 60} s`,
      `${Math.floor(x / 60)} मि ${x % 60} से`,
      `${Math.floor(x / 60)} मि ${x % 60} से`,
    );
  return (
    <div className="page">
      <header className="page-head">
        <Lines on="rail" />
        <div>
          <h1>{t('Checks on the engine', 'यंत्रणेच्या चाचण्या')}</h1>
          <p>
            {t(
              'How fast it is, whether two satellites agree, and how to check a sealed file.',
              'ती किती वेगवान आहे, दोन उपग्रह जुळतात का आणि मोहोरबंद फाइल कशी तपासायची.',
            )}
          </p>
        </div>
        <Figure of={looker} className="head-who" enter="rise" />
      </header>
      <Fold name="proof1" className="panel" title={t('Do two satellites agree?', 'दोन उपग्रह जुळतात का?')} open>
        <p>
          {t(
            'Radar finds the water. A different satellite measures the crop. If both are right, flooded squares should lose greenness and dry ones should not.',
            'रडार पाणी शोधते. दुसरा उपग्रह पीक मोजतो. दोन्ही बरोबर असतील तर बुडालेल्या चौकोनांचा हिरवेपणा कमी व्हायला हवा, कोरड्यांचा नाही.',
          )}
        </p>
        <Problem error={agree.error} />
        {agree.loading && <Wait>{t('Measuring', 'मोजत आहे')}</Wait>}
        <div className="agree">
          {agree.data?.map((a) => (
            <div key={a.scene}>
              <h3>
                {p(a.title)}, {day(a.date, true)}
              </h3>
              {[
                ['flooded', t('Flooded squares that lost greenness', 'हिरवेपणा गमावलेले बुडालेले चौकोन')],
                ['dry', t('Dry squares that lost greenness', 'हिरवेपणा गमावलेले कोरडे चौकोन')],
              ].map(([k, n]) => (
                <div className="hbar" key={k}>
                  <span>{n}</span>
                  <i>
                    <em className={k} style={{ width: pc(a[k].share) }} />
                  </i>
                  <b>{pc(a[k].share)}</b>
                  <small>
                    {a[k].lost} / {a[k].squares}
                  </small>
                </div>
              ))}
            </div>
          ))}
        </div>
        <small>
          {t(
            'This is agreement between two sources, not accuracy checked on the ground. Each square is about 71 m wide. In Punjab some rice may have stayed green, so the match is weaker.',
            'ही दोन स्रोतांमधील जुळणी आहे, प्रत्यक्ष जमिनीवर तपासलेली अचूकता नाही. प्रत्येक चौकोन सुमारे 71 मीटर रुंद आहे. पंजाबमध्ये काही भात हिरवा राहिला असू शकतो, त्यामुळे जुळणी कमी आहे.',
          )}
        </small>
      </Fold>
      <Fold name="proof2" className="panel" title={t('How fast is it?', 'ती किती वेगवान आहे?')}>
        <p>
          {t(
            'Checks every plot in about 300 sq km around the Beas and Sutlej rivers for flood water, from pictures already saved on this computer.',
            'बियास आणि सतलज नद्यांभोवतीच्या सुमारे 300 चौ. किमी भागातील प्रत्येक प्लॉटमध्ये पुराचे पाणी तपासते. चित्रे या संगणकावर आधीच जतन आहेत.',
          )}
        </p>
        {s && (
          <p className="big-line" aria-live="polite">
            <b>{s.plots.toLocaleString('en-IN')}</b> {t('plots in', 'प्लॉट,')}{' '}
            <b>{s.seconds < 0.1 ? s.seconds.toFixed(3) : s.seconds.toFixed(2)}</b> {t('seconds', 'सेकंदात')}.{' '}
            {t(
              `${s.flooded.toLocaleString('en-IN')} were flooded.`,
              `${s.flooded.toLocaleString('en-IN')} बुडालेले.`,
              `${s.flooded.toLocaleString('en-IN')} डूबे हुए थे।`,
            )}{' '}
            <small>{time(s.at)}</small>
          </p>
        )}
        <Btn
          kind="main"
          Icon={RefreshCw}
          busy={act.busy === 's'}
          onClick={() => act.run('s', async () => setS(await post('/proof/speed')))}
        >
          {s ? t('Run again', 'पुन्हा चालवा') : t('Run the test', 'चाचणी चालवा')}
        </Btn>
        <Problem error={act.error} />
      </Fold>
      <Fold name="proof3" className="panel" title={t('Time to prepare a file', 'फाइल तयार करण्याचा वेळ')}>
        {prep.data?.length ? (
          <table className="plain">
            <tbody>
              {prep.data.map((x) => (
                <tr key={x.claim}>
                  <td>{x.claim}</td>
                  <td>{min(x.seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="empty">
            {t(
              'No form has been typed yet. The timer runs while you enter a paper form.',
              'अजून एकही अर्ज भरलेला नाही. कागदी अर्ज भरताना वेळ मोजला जातो.',
            )}
          </p>
        )}
      </Fold>
      <Fold name="proof4" className="panel" title={t('Public daily proof', 'सार्वजनिक दैनिक पुरावा')}>
        <p>
          {t(
            "This file holds only fingerprints of today's claim files and histories, with a digital signature. Put it in a public place, and nobody can quietly change a file later, not even us.",
            'या फाइलमध्ये आजच्या दावा फाइल आणि इतिहासाचे फक्त ठसे आणि डिजिटल सही असते. ती सार्वजनिक ठिकाणी ठेवल्यास नंतर कोणीही, आम्हीसुद्धा, फाइल गुपचूप बदलू शकत नाही.',
          )}
        </p>
        <Btn
          Icon={Download}
          busy={act.busy === 'd'}
          onClick={() =>
            act.run('d', async () => {
              const d = new Date().toISOString().slice(0, 10);
              saveBlob(
                new Blob([JSON.stringify(await call(`/proof/daily/${d}`), null, 1)], { type: 'application/json' }),
                `${d}.json`,
              );
            })
          }
        >
          {t("Download today's proof", 'आजचा पुरावा डाउनलोड करा')}
        </Btn>
      </Fold>
    </div>
  );
}
