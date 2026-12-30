// The officer's own decision. The app asks for it, writes it down and tells the farmer. It never suggests one.
import { useState } from 'react';
import { BadgeCheck, Check, CircleX, Printer, Send, Smartphone, Stamp } from 'lucide-react';
import { post, useApi } from '../lib/api.js';
import { keep, LANGS, useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { Btn, Dialog, Field, Input, Problem, Tick, useAct, Wait } from '../ui.jsx';

const MARK = { approved: BadgeCheck, rejected: CircleX };
const pdf = (id) => `/api/decisions/${id}.pdf`;

/** What was decided, at the top of the file. */
export function Decided({ x, phone, onChange }) {
  const { t, p, time } = useLang(),
    Icon = MARK[x.outcome];
  return (
    <section className={`decided is-${x.outcome}`}>
      <Icon size={34} aria-hidden />
      <div>
        <h2>{p(x.outcome_name)}</h2>
        <p>
          {x.officer}, {p(x.post_name)}, {time(x.at)}
        </p>
        {x.reason && <blockquote>{x.reason}</blockquote>}
        <small>
          {!phone
            ? t(
                'This farmer has no phone login. Print the receipt and give it by hand.',
                'या शेतकऱ्याचे फोन लॉग इन नाही. पावती छापून हातात द्या.',
                'इस किसान का फ़ोन लॉग इन नहीं है। रसीद छापकर हाथ में दें।',
              )
            : x.seen_at
              ? `${t('The farmer has seen it', 'शेतकऱ्याने पाहिले आहे', 'किसान ने देख लिया है')}, ${time(x.seen_at)}`
              : t(
                  "Sent to the farmer's phone. Not opened yet.",
                  'शेतकऱ्याच्या फोनवर पाठवले. अजून उघडलेले नाही.',
                  'किसान के फ़ोन पर भेजा गया। अभी खोला नहीं गया।',
                )}
        </small>
      </div>
      <div className="row">
        <a className="btn quiet" href={pdf(x.id)} target="_blank" rel="noreferrer">
          <Printer size={18} aria-hidden />
          <span>{t('Receipt', 'पावती', 'रसीद')}</span>
        </a>
        <Btn onClick={onChange}>{t('Change', 'बदला', 'बदलें')}</Btn>
      </div>
    </section>
  );
}

export function DecideButton({ onClick }) {
  const { t } = useLang();
  return (
    <Btn kind="outline big" Icon={Stamp} onClick={onClick}>
      {t('Give your decision', 'तुमचा निर्णय द्या', 'अपना फ़ैसला दें')}
    </Btn>
  );
}

export function Decide({ d, onClose, done }) {
  const { t, p, lang } = useLang(),
    { data: words, error } = useApi('/decision-words'),
    { me } = useMe(),
    act = useAct(),
    old = d.decision,
    [out, setOut] = useState(null),
    [why, setWhy] = useState(''),
    [who, setWho] = useState(me.officer?.name || keep.get('dz-officer-name') || ''),
    [job, setJob] = useState(me.officer?.post || keep.get('dz-officer-post') || ''),
    [paper, setPaper] = useState(lang),
    [yes, setYes] = useState([]),
    [sent, setSent] = useState(null);
  const unsure = ['conflict', 'missing'].includes(d.status),
    mustSay = out === 'rejected' || !!old || (out === 'approved' && unsure);
  if (sent)
    return (
      <Dialog title={t('Your decision is saved', 'तुमचा निर्णय जतन झाला', 'आपका फ़ैसला सेव हो गया')} onClose={onClose}>
        <div className={`sent is-${sent.outcome}`}>
          {sent.sent === 'phone' ? <Smartphone size={40} aria-hidden /> : <Printer size={40} aria-hidden />}
          <p>
            {sent.sent === 'phone'
              ? t(
                  `${p(d.name)} can now read it on the phone, with your name, the reason and the receipt.`,
                  `${p(d.name)} आता तुमचे नाव, कारण आणि पावतीसह तो फोनवर वाचू शकतात.`,
                  `${p(d.name)} अब इसे आपके नाम, कारण और रसीद के साथ फ़ोन पर पढ़ सकते हैं।`,
                )
              : t(
                  'This claim was made at the office, so the farmer has no phone login. Print the receipt, sign it and give it to the farmer.',
                  'हा दावा कार्यालयात केला आहे, त्यामुळे शेतकऱ्याचे फोन लॉग इन नाही. पावती छापा, सही करा आणि शेतकऱ्याला द्या.',
                  'यह दावा दफ़्तर में किया गया है, इसलिए किसान का फ़ोन लॉग इन नहीं है। रसीद छापें, दस्तख़त करें और किसान को दें।',
                )}
          </p>
        </div>
        <p className="note">
          {t('Receipt number', 'पावती क्रमांक', 'रसीद नंबर')} <b>{sent.id}</b>
        </p>
        <div className="row end">
          <Btn onClick={onClose}>{t('Close', 'बंद करा')}</Btn>
          <a className="btn main" href={pdf(sent.id)} target="_blank" rel="noreferrer">
            <Printer size={18} aria-hidden />
            <span>{t('Open and print the receipt', 'पावती उघडा आणि छापा', 'रसीद खोलें और छापें')}</span>
          </a>
        </div>
      </Dialog>
    );
  const all = words?.conditions || [],
    left = [
      !out && t('choose a decision', 'निर्णय निवडा', 'फ़ैसला चुनें'),
      mustSay && why.trim().length < 5 && t('write the reason', 'कारण लिहा', 'कारण लिखें'),
      who.trim().length < 3 && t('write your name', 'तुमचे नाव लिहा', 'अपना नाम लिखें'),
      !job && t('choose your post', 'तुमचे पद निवडा', 'अपना पद चुनें'),
      yes.length < all.length &&
        t(
          `agree to ${all.length - yes.length} more`,
          `आणखी ${all.length - yes.length} अटी मान्य करा`,
          `${all.length - yes.length} और शर्तें मानें`,
        ),
    ].filter(Boolean);
  const save = () =>
    act.run('x', async () => {
      const r = await post(`/claims/${d.id}/decision`, {
        outcome: out,
        accepted: yes,
        officer: who,
        post: job,
        reason: why,
        lang: paper,
        previous: old?.id || null,
      });
      keep.set('dz-officer-name', who);
      keep.set('dz-officer-post', job);
      setSent(r);
      done();
    });
  return (
    <Dialog
      wide
      title={`${old ? t('Change the decision', 'निर्णय बदला', 'फ़ैसला बदलें') : t('Your decision', 'तुमचा निर्णय', 'आपका फ़ैसला')}: ${p(d.name)}, ${d.id}`}
      onClose={onClose}
    >
      <Problem error={error || act.error} />
      {!words && !error && <Wait>{t('Opening', 'उघडत आहे')}</Wait>}
      {words && (
        <form
          className="decide"
          onSubmit={(e) => {
            e.preventDefault();
            if (!left.length) save();
          }}
        >
          <div>
            <fieldset className="pick">
              <legend className="sr">{t('Your decision', 'तुमचा निर्णय', 'आपका फ़ैसला')}</legend>
              {[
                ['approved', t('Approve', 'मंजूर करा', 'मंज़ूर करें')],
                ['rejected', t('Do not approve', 'मंजूर करू नका', 'मंज़ूर न करें')],
              ].map(([k, n]) => {
                const I = MARK[k];
                return (
                  <label key={k} className={`is-${k}${out === k ? ' on' : ''}`}>
                    <input type="radio" name="outcome" checked={out === k} onChange={() => setOut(k)} />
                    <I size={30} aria-hidden />
                    <b>{n}</b>
                  </label>
                );
              })}
            </fieldset>
            {out === 'approved' && unsure && (
              <p className="note">
                {t(
                  'The evidence in this file disagrees or is missing. You can still approve it, but write why.',
                  'या फाइलमधील पुरावे जुळत नाहीत किंवा नाहीत. तरीही मंजूर करता येते, पण कारण लिहा.',
                  'इस फ़ाइल के सबूत मेल नहीं खाते या मौजूद नहीं हैं। फिर भी मंज़ूर कर सकते हैं, पर कारण लिखें।',
                )}
              </p>
            )}
            <Field
              label={
                mustSay
                  ? t('Reason', 'कारण', 'कारण')
                  : t('Reason, if you want to give one', 'कारण, द्यायचे असल्यास', 'कारण, अगर देना हो')
              }
              hint={t('The farmer reads these words.', 'हे शब्द शेतकरी वाचतात.', 'ये शब्द किसान पढ़ते हैं।')}
            >
              {(id) => (
                <textarea id={id} rows="2" maxLength="600" value={why} onChange={(e) => setWhy(e.target.value)} />
              )}
            </Field>
            <Input
              label={t('Your full name', 'तुमचे पूर्ण नाव', 'आपका पूरा नाम')}
              hint={t('It is printed on the receipt.', 'ते पावतीवर छापले जाते.', 'यह रसीद पर छपता है।')}
              autoComplete="name"
              maxLength="80"
              value={who}
              onChange={setWho}
            />
            <div className="cols">
              <Field label={t('Your post', 'तुमचे पद', 'आपका पद')}>
                {(id) => (
                  <select id={id} value={job} onChange={(e) => setJob(e.target.value)}>
                    <option value="">{t('Choose', 'निवडा', 'चुनें')}</option>
                    {Object.entries(words.posts).map(([k, n]) => (
                      <option key={k} value={k}>
                        {p(n)}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label={t('Language of the receipt', 'पावतीची भाषा', 'रसीद की भाषा')}>
                {(id) => (
                  <select id={id} value={paper} onChange={(e) => setPaper(e.target.value)}>
                    {LANGS.map(([k, n]) => (
                      <option key={k} value={k}>
                        {n}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
          </div>
          <div className="oath">
            <h3>
              {t('Agree to every line', 'प्रत्येक ओळ मान्य करा', 'हर पंक्ति को मानें')}
              <span>
                {yes.length}/{all.length}
              </span>
            </h3>
            <i style={{ '--at': all.length ? yes.length / all.length : 0 }} />
            {all.map((c) => (
              <Tick
                key={c.code}
                checked={yes.includes(c.code)}
                onChange={(on) => setYes(on ? [...yes, c.code] : yes.filter((x) => x !== c.code))}
              >
                {p(c.text)}
              </Tick>
            ))}
          </div>
          <footer>
            <p className="note" role="status">
              {left.length ? (
                `${t('Still to do', 'अजून बाकी', 'अभी बाकी')}: ${left.join(', ')}.`
              ) : (
                <>
                  <Check size={17} aria-hidden /> {t('Ready', 'तयार', 'तैयार')}
                </>
              )}
            </p>
            <Btn
              type="submit"
              kind={`big ${out === 'rejected' ? 'danger' : 'main'}`}
              Icon={Send}
              busy={act.busy}
              disabled={left.length > 0}
            >
              {out === 'rejected'
                ? t('Mark as not approved', 'मंजूर नाही म्हणून नोंदवा', 'मंज़ूर नहीं दर्ज करें')
                : t('Approve this claim', 'हा दावा मंजूर करा', 'यह दावा मंज़ूर करें')}
            </Btn>
          </footer>
        </form>
      )}
    </Dialog>
  );
}
