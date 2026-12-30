import { useState } from 'react';
import { Send } from 'lucide-react';
import Lines from '../Lines.jsx';
import { post, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useGuide } from '../Panu.jsx';
import { Btn, Input, Problem, useAct } from '../ui.jsx';
import Figure from '../figures/Figure.jsx';
import gardener from '../figures/gardener.js';

const KIND = {
  correct: ['Correct my details', 'माझी माहिती दुरुस्त करा'],
  complain: ['Complaint', 'तक्रार'],
  nominate: ['Someone to act for me', 'माझ्या वतीने काम करणारी व्यक्ती'],
};
export default function Requests({ onAnswered }) {
  const { t, p, day } = useLang(),
    { data, error, reload } = useApi('/data-requests');
  void p;
  useGuide(
    'requests',
    {
      en: 'Farmers can ask to correct their details or complain. The law gives 90 days to answer. Sooner is kinder.',
      mr: 'शेतकरी माहिती दुरुस्त करण्याची विनंती किंवा तक्रार करू शकतात. उत्तरासाठी कायद्यात 90 दिवस आहेत. लवकर दिलेले बरे.',
    },
    [],
  );
  return (
    <div className="page narrow">
      <header className="page-head">
        <Lines on="rail" />
        <div>
          <h1>{t('Requests from farmers', 'शेतकऱ्यांच्या विनंत्या')}</h1>
          <p>{t('About their own data', 'त्यांच्या स्वतःच्या माहितीबद्दल')}</p>
        </div>
        <Figure of={gardener} className="head-who" enter="rise" />
      </header>
      <Problem error={error} />
      {data && !data.length && (
        <p className="empty">{t('No requests. New ones will appear here.', 'विनंत्या नाहीत. नवीन आल्यास येथे दिसतील.')}</p>
      )}
      {data?.map((r) => (
        <One
          key={r.id}
          r={r}
          title={t(...KIND[r.kind])}
          due={day(r.due, true)}
          done={() => {
            reload();
            onAnswered();
          }}
        />
      ))}
    </div>
  );
}
function One({ r, title, due, done }) {
  const { t, time } = useLang(),
    act = useAct(),
    [a, setA] = useState(''),
    [n, setN] = useState(''),
    [nm, setNm] = useState('');
  return (
    <section className="panel">
      <h2>
        {title}
        <small>{r.claim}</small>
      </h2>
      <blockquote>{r.text}</blockquote>
      <small>{time(r.asked_at)}</small>
      {r.answered_at ? (
        <p className="ok">
          {t('Answered', 'उत्तर दिले')}: {r.answer}
        </p>
      ) : (
        <>
          <p>
            {t('Answer before', 'या तारखेपूर्वी उत्तर द्या')}: {due}
          </p>
          {r.kind === 'correct' && (
            <div className="cols">
              <Input label={t('Corrected name, if needed', 'दुरुस्त नाव, गरज असल्यास')} value={n} onChange={setN} />
              <Input label={t('Corrected name in Marathi', 'दुरुस्त नाव मराठीत')} value={nm} onChange={setNm} />
            </div>
          )}
          <label className="field">
            <span>{t('Your answer', 'तुमचे उत्तर')}</span>
            <textarea rows="3" value={a} onChange={(e) => setA(e.target.value)} maxLength="600" />
          </label>
          <Problem error={act.error} />
          <Btn
            kind="main"
            Icon={Send}
            busy={act.busy}
            disabled={a.trim().length < 2}
            onClick={() =>
              act.run('x', async () => {
                await post(`/data-requests/${r.id}`, {
                  answer: a.trim(),
                  name: n.trim() || null,
                  name_mr: nm.trim() || null,
                });
                done();
              })
            }
          >
            {t('Send answer', 'उत्तर पाठवा')}
          </Btn>
        </>
      )}
    </section>
  );
}
