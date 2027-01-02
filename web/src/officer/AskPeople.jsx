// The officer decides who to ask. The link works once, for 10 minutes at most.
import { useState } from 'react';
import { Check, Eye, Link2, Plus, RotateCcw, UserRound } from 'lucide-react';
import { post, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { clock, useLeft } from '../lib/left.js';
import { far } from '../PhotoCheck.jsx';
import { Btn, Dialog, Input, Problem, useAct, Wait } from '../ui.jsx';
import { Qr } from './Claim.jsx';

const KINDS = {
  gram_sevak: { en: 'Gram Sevak', mr: 'ग्रामसेवक' },
  talathi: { en: 'Talathi', mr: 'तलाठी' },
  sarpanch: { en: 'Sarpanch', mr: 'सरपंच' },
  police_patil: { en: 'Police Patil', mr: 'पोलीस पाटील' },
  krishi_sahayak: { en: 'Agriculture assistant', mr: 'कृषी सहायक' },
};

export default function AskPeople({ d, role, onClose, reload }) {
  const { t, p } = useLang(),
    list = useApi(`/claims/${d.id}/people`),
    act = useAct(),
    [link, setLink] = useState(null),
    [photo, setPhoto] = useState(null),
    [adding, setAdding] = useState(false),
    [n, setN] = useState({ name: '', mobile: '', kind: 'talathi' }),
    official = role === 'official',
    w = d.witnesses.find((x) => x.role === role),
    left = useLeft(link?.until);
  const people = list.data?.[official ? 'officials' : 'farmers'] || [];
  const ask = (who) =>
    act.run(who.id, async () => {
      setLink(await post(`/claims/${d.id}/witness-link/${role}`, { person_id: who.id, photo_id: photo }));
      reload();
    });
  return (
    <Dialog title={link ? p(link.person.name) : p(w.role_name)} onClose={onClose} wide={!link}>
      <Problem error={act.error || list.error} />
      {link ? (
        w.answer ? (
          <p className="ok big">
            <Check size={22} aria-hidden />
            {t('The answer has arrived.', 'उत्तर आले आहे.')}
          </p>
        ) : left > 0 ? (
          <div className="qrbox">
            <Qr text={link.url} />
            <div>
              <p className={`left${left < 60 ? ' low' : ''}`} role="timer">
                <b>{clock(left)}</b>
                <span>{t('left to answer', 'उत्तरासाठी शिल्लक')}</span>
                <i style={{ width: `${(left / (link.minutes * 60)) * 100}%` }} />
              </p>
              <p>
                {t(
                  'Let this person scan the code with their own phone, or send them the link. It works once and stops after 10 minutes.',
                  'या व्यक्तीला स्वतःच्या फोनने कोड स्कॅन करू द्या किंवा लिंक पाठवा. ती एकदाच चालते आणि 10 मिनिटांनी बंद होते.',
                )}
              </p>
              <p className="linktext">{link.url}</p>
              <div className="row">
                <Btn Icon={Link2} onClick={() => navigator.clipboard?.writeText(link.url)}>
                  {t('Copy link', 'लिंक कॉपी करा')}
                </Btn>
                <a className="btn quiet" href={link.url} target="_blank" rel="noreferrer">
                  <Eye size={18} aria-hidden />
                  <span>{t('Open', 'उघडा')}</span>
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="ended">
            <p className="problem">
              {t('The 10 minutes are over. This link no longer works.', '10 मिनिटे संपली. ही लिंक आता चालत नाही.')}
            </p>
            <Btn kind="main" Icon={RotateCcw} busy={act.busy === link.person.id} onClick={() => ask(link.person)}>
              {t('Make a new link', 'नवीन लिंक बनवा')}
            </Btn>
            <Btn onClick={() => setLink(null)}>{t('Choose someone else', 'दुसरी व्यक्ती निवडा')}</Btn>
          </div>
        )
      ) : adding ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act.run('add', async () => {
              const x = await post('/people', { ...n, kind: official ? n.kind : 'farmer' });
              await list.reload();
              setAdding(false);
              await ask(x);
            });
          }}
        >
          {official && (
            <label className="field">
              <span>{t('Post', 'पद')}</span>
              <select value={n.kind} onChange={(e) => setN({ ...n, kind: e.target.value })}>
                {Object.entries(KINDS).map(([k, x]) => (
                  <option key={k} value={k}>
                    {p(x)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Input
            label={t('Name', 'नाव')}
            required
            minLength="2"
            value={n.name}
            onChange={(x) => setN({ ...n, name: x })}
          />
          <Input
            label={t('Mobile number', 'मोबाईल नंबर')}
            hint={t('Leave empty if there is none', 'नसेल तर रिकामे ठेवा')}
            inputMode="numeric"
            pattern="\d{10}"
            value={n.mobile}
            onChange={(x) => setN({ ...n, mobile: x.replace(/\D/g, '').slice(0, 10) })}
          />
          <div className="row end">
            <Btn onClick={() => setAdding(false)}>{t('Cancel', 'रद्द करा')}</Btn>
            <Btn type="submit" kind="main" busy={act.busy}>
              {t('Add and make the link', 'जोडा आणि लिंक बनवा')}
            </Btn>
          </div>
        </form>
      ) : (
        <>
          <p>
            {official
              ? t('Choose which official to ask about this field.', 'या शेताबद्दल कोणत्या अधिकाऱ्याला विचारायचे ते निवडा.')
              : t(
                  'Choose which farmer to ask. The nearest fields are first.',
                  'कोणत्या शेतकऱ्याला विचारायचे ते निवडा. सर्वात जवळची शेते आधी आहेत.',
                )}
          </p>
          {list.loading && <Wait>{t('Reading the list', 'यादी वाचत आहे')}</Wait>}
          {list.data?.where.length > 0 && (
            <details className="helpfind" open={list.data.photos.length > 0}>
              <summary>
                {t('What helps them find the field', 'शेत ओळखायला काय मदत करेल', 'खेत पहचानने में क्या मदद करेगा')}
              </summary>
              <p>{list.data.where.map(p).join(' ')}</p>
              {!official && (
                <small>
                  {t(
                    'A farmer also sees the way from their own field.',
                    'शेतकऱ्याला स्वतःच्या शेतापासूनची दिशाही दिसते.',
                    'किसान को अपने खेत से दिशा भी दिखती है।',
                  )}
                </small>
              )}
              {list.data.photos.length > 0 && !list.data.may_show && (
                <small>
                  {t(
                    'The farmer agreed before photos could be shown to witnesses, so this photo stays with the office.',
                    'साक्षीदाराला फोटो दाखवण्याबद्दल सांगण्याआधी शेतकऱ्याने संमती दिली होती, त्यामुळे हा फोटो कार्यालयातच राहतो.',
                  )}
                </small>
              )}
              {list.data.photos.length > 0 && list.data.may_show && (
                <fieldset className="pickphoto">
                  <legend>
                    {t(
                      'Also show a photo from the ground? Choose one without a face, name or number.',
                      'जमिनीवरून काढलेला फोटोही दाखवायचा का? चेहरा, नाव किंवा नंबर नसलेला निवडा.',
                      'ज़मीन से लिया फ़ोटो भी दिखाना है? बिना चेहरे, नाम या नंबर वाला चुनें।',
                    )}
                  </legend>
                  <button type="button" aria-pressed={photo === null} onClick={() => setPhoto(null)}>
                    <span>{t('No photo', 'फोटो नको', 'फ़ोटो नहीं')}</span>
                  </button>
                  {list.data.photos.map((x) => (
                    <button type="button" key={x.id} aria-pressed={photo === x.id} onClick={() => setPhoto(x.id)}>
                      <img src={`/api/files/${x.id}`} alt={t('Photo of the field', 'शेताचा फोटो')} />
                    </button>
                  ))}
                </fieldset>
              )}
            </details>
          )}
          <ul className="folk">
            {people.map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  disabled={!!act.busy || x.passed || (x.role && x.role !== role)}
                  onClick={() => ask(x)}
                >
                  <UserRound size={22} aria-hidden />
                  <span>
                    <b>{p(x.name)}</b>
                    <small>
                      {official
                        ? p(x.kind_name)
                        : x.metres == null
                          ? t('Field not on the map', 'शेत नकाशावर नाही')
                          : t(
                              `Field ${far(x.metres)} away`,
                              `शेत ${far(x.metres, 'mr')} दूर`,
                              `खेत ${far(x.metres, 'hi')} दूर`,
                            )}
                      {x.passed && `. ${t('Does not know this field', 'हे शेत माहीत नाही', 'यह खेत नहीं जानते')}`}
                      {x.role && x.role !== role && `. ${t('Already asked', 'आधीच विचारले')}`}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Btn Icon={Plus} onClick={() => setAdding(true)}>
            {t('Someone who is not listed', 'यादीत नसलेली व्यक्ती')}
          </Btn>
        </>
      )}
    </Dialog>
  );
}
