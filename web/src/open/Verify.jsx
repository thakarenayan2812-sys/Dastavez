import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { BadgeCheck, CircleX, FileQuestion, ShieldAlert, ShieldCheck, Upload } from 'lucide-react';
import { call, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { TopBar, WayIn } from '../Tabs.jsx';
import { Problem, useAct, Wait } from '../ui.jsx';

export default function Verify() {
  const { id } = useParams(),
    [qs] = useSearchParams(),
    { t, p, time } = useLang(),
    byId = useApi(id ? `/verify/${encodeURIComponent(id)}?h=${encodeURIComponent(qs.get('h') || '')}` : null),
    act = useAct(),
    [up, setUp] = useState(null);
  const r = up || byId.data,
    send = (f) =>
      f &&
      act.run('x', async () => {
        const b = new FormData();
        b.append('file', f);
        setUp(await call('/verify/upload', { form: b }));
      });
  const T =
    r &&
    {
      match: [
        'good',
        ShieldCheck,
        t('This file has not been changed', 'या फाइलमध्ये बदल झालेला नाही'),
        t('It matches the seal made when it was prepared.', 'ती तयार करताना केलेल्या मोहोरेशी जुळते.'),
      ],
      changed: [
        'bad',
        ShieldAlert,
        t('This file does not match its seal', 'ही फाइल तिच्या मोहोरेशी जुळत नाही'),
        t(
          'Something was changed after it was sealed. Do not rely on it. Ask the office for the original.',
          'मोहोर केल्यानंतर काहीतरी बदलले आहे. तिच्यावर विसंबू नका. कार्यालयातून मूळ फाइल घ्या.',
        ),
      ],
      unknown: [
        'none',
        FileQuestion,
        t('We do not know this file', 'ही फाइल आम्हाला माहीत नाही'),
        t(
          'It was not made by this office, or the number is wrong.',
          'ती या कार्यालयाने बनवलेली नाही किंवा क्रमांक चुकीचा आहे.',
        ),
      ],
      erased: [
        'none',
        FileQuestion,
        t('The details of this file were erased', 'या फाइलची माहिती पुसली आहे'),
        t('The person asked for their data to be erased.', 'संबंधित व्यक्तीने माहिती पुसण्याची विनंती केली होती.'),
      ],
    }[r.result];
  const paid = r?.outcome,
    slip = r ? r.kind === 'decision' : id?.toUpperCase().startsWith('R-');
  return (
    <div className="open-page">
      <TopBar>
        <WayIn />
      </TopBar>
      <main className="page narrow verify">
        <h1>
          {slip
            ? t('Is this receipt genuine?', 'ही पावती खरी आहे का?', 'क्या यह रसीद असली है?')
            : t('Is this claim file unchanged?', 'या दावा फाइलमध्ये बदल झाला आहे का?')}
        </h1>
        {byId.loading && <Wait>{t('Checking the seal', 'मोहोर तपासत आहे')}</Wait>}
        <Problem error={byId.error || act.error} />
        {T && (
          <section className={`verdict ${T[0]}`} role="status">
            {(() => {
              const I = T[1];
              return <I size={56} aria-hidden />;
            })()}
            <div>
              <h2>{T[2]}</h2>
              <p>{T[3]}</p>
              {r.id && (
                <p>
                  {t('File number', 'फाइल क्रमांक')} {r.id}
                  {r.made && `, ${time(r.made)}`}
                </p>
              )}
              {r.result === 'match' && !r.newest && (
                <p>{t('A newer version of this file exists.', 'या फाइलची नवीन आवृत्ती उपलब्ध आहे.')}</p>
              )}
              {!up && r.result === 'match' && (
                <p>
                  <b>
                    {t(
                      'This checks the record we hold. To check the PDF in your hand, upload it below.',
                      'ही आमच्याकडील नोंदीची तपासणी आहे. तुमच्याकडील PDF तपासण्यासाठी ती खाली जोडा.',
                    )}
                  </b>
                </p>
              )}
            </div>
          </section>
        )}
        {paid && (
          <section className={`decided is-${r.outcome}`}>
            {paid === 'approved' ? <BadgeCheck size={34} aria-hidden /> : <CircleX size={34} aria-hidden />}
            <div>
              <h2>{paid === 'approved' ? t('Approved', 'मंजूर', 'मंज़ूर') : t('Not approved', 'मंजूर नाही', 'मंज़ूर नहीं')}</h2>
              <p>
                {t('Claim', 'दावा')} {r.claim}. {t('Decided by', 'निर्णय घेणारे', 'फ़ैसला लेने वाले')} {r.officer},{' '}
                {p(r.post_name)}.
              </p>
              <small>
                {t(
                  'If the paper says anything else, do not trust the paper.',
                  'कागदावर वेगळे लिहिले असल्यास कागदावर विश्वास ठेवू नका.',
                  'काग़ज़ पर कुछ और लिखा हो तो काग़ज़ पर भरोसा न करें।',
                )}
                {r.sample && ` ${t('Sample: made-up people and fields', 'नमुना: काल्पनिक व्यक्ती आणि शेते')}.`}
              </small>
            </div>
          </section>
        )}
        {up && (
          <details className="log">
            <summary>{t('Fingerprints', 'ठसे')}</summary>
            <p>{t('Your file', 'तुमची फाइल')}</p>
            <code>{up.file_sha}</code>
            {up.expected_sha && (
              <>
                <p>{t('The sealed file', 'मोहोरबंद फाइल')}</p>
                <code>{up.expected_sha}</code>
              </>
            )}
          </details>
        )}
        <label
          className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            send(e.dataTransfer.files[0]);
          }}
        >
          <Upload size={34} aria-hidden />
          <b>{act.busy ? t('Checking', 'तपासत आहे') : t('Choose the PDF to check', 'तपासायची PDF निवडा')}</b>
          <span>
            {t(
              'It is compared and then thrown away. We do not keep it.',
              'ती फक्त तुलना करून काढून टाकली जाते. आम्ही ती ठेवत नाही.',
            )}
          </span>
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => {
              send(e.target.files[0]);
              e.target.value = '';
            }}
          />
        </label>
        <p className="note">
          {slip
            ? t(
                "This page never shows the farmer's name. The decision is the officer's own. Dastavez only keeps the record.",
                'या पानावर शेतकऱ्याचे नाव कधीही दिसत नाही. निर्णय अधिकाऱ्याचा आहे. दस्तावेज़ फक्त नोंद ठेवते.',
                'इस पन्ने पर किसान का नाम कभी नहीं दिखता। फ़ैसला अधिकारी का अपना है। दस्तावेज़ सिर्फ़ रिकॉर्ड रखता है।',
              )
            : t(
                'This page never shows names or claim details. A match means nothing was changed. It does not mean the claim is approved.',
                'या पानावर नाव किंवा दाव्याची माहिती कधीही दिसत नाही. जुळणे म्हणजे बदल झालेला नाही. दावा मंजूर झाला असा अर्थ नाही.',
              )}
        </p>
      </main>
    </div>
  );
}
