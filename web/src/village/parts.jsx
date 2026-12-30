import { useEffect, useState } from 'react';
import { ArrowLeft, CloudOff, Mic, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLang } from '../lib/lang.jsx';
import { canListen, canSpeak, hush, say, useListen } from '../lib/voice.js';
import Lines from '../Lines.jsx';
import { useOutbox } from '../lib/outbox.js';
import { TabsButton, TopBar } from '../Tabs.jsx';
import { Btn, LangSwitch, Logo } from '../ui.jsx';
import Fields from './Fields.jsx';

export const NOTICE = {
  witness: {
    en: 'We ask about this field to prepare a flood claim file. We save your answers, the time and the role you answer in. Only the officer for this area can see them. You can say no, and you can withdraw later.',
    mr: 'पुराच्या दाव्याची फाइल तयार करण्यासाठी आम्ही या शेताबद्दल विचारत आहोत. आम्ही तुमची उत्तरे, वेळ आणि तुमची भूमिका जतन करतो. ती फक्त या भागातील अधिकारी पाहू शकतात. तुम्ही नाही म्हणू शकता आणि नंतर संमती मागेही घेऊ शकता.',
  },
  farmer: {
    en: 'We ask about your field to prepare a flood claim file. We save your answers, mobile number, field, photo, any paper you add, and the time. Only the officer for this area can see them. To help a witness find the field, the officer may show them its place and a photo of it, without your name. You can say no, and you can withdraw later.',
    mr: 'पुराच्या दाव्याची फाइल तयार करण्यासाठी आम्ही तुमच्या शेताबद्दल विचारत आहोत. आम्ही तुमची उत्तरे, मोबाईल नंबर, शेत, फोटो, तुम्ही जोडलेला कागद आणि वेळ जतन करतो. हे फक्त या भागातील अधिकारी पाहू शकतात. साक्षीदाराला शेत ओळखता यावे म्हणून अधिकारी तुमचे नाव न सांगता शेताची जागा आणि शेताचा फोटो दाखवू शकतात. तुम्ही नाही म्हणू शकता आणि नंतर संमती मागेही घेऊ शकता.',
    hi: 'बाढ़ के दावे की फ़ाइल बनाने के लिए हम आपके खेत के बारे में पूछ रहे हैं। हम आपके जवाब, मोबाइल नंबर, खेत, फ़ोटो, आपका जोड़ा कागज़ और समय सेव करते हैं। इन्हें केवल इस क्षेत्र के अधिकारी देख सकते हैं। गवाह खेत पहचान सके, इसके लिए अधिकारी आपका नाम बताए बिना खेत की जगह और उसका फ़ोटो दिखा सकते हैं। आप मना कर सकते हैं, और बाद में सहमति वापस भी ले सकते हैं।',
  },
};

/** The same five sentences as the paper form. */
export const DECLARE = [
  {
    en: 'I give this information of my own free will. Nobody forced me, and nobody promised me money for it.',
    mr: 'मी ही माहिती स्वतःच्या इच्छेने देत आहे. कोणीही जबरदस्ती केलेली नाही आणि त्यासाठी पैशांचे आश्वासन दिलेले नाही.',
  },
  { en: 'What I have told is true, as far as I know.', mr: 'मी सांगितलेली माहिती माझ्या माहितीप्रमाणे खरी आहे.' },
  {
    en: 'The office may use it only to prepare this flood claim file, and may ask my neighbours and village officials about this field.',
    mr: 'कार्यालय ही माहिती फक्त या पूर दाव्याची फाइल तयार करण्यासाठी वापरू शकते आणि या शेताबद्दल माझ्या शेजाऱ्यांना व ग्राम अधिकाऱ्यांना विचारू शकते.',
  },
  {
    en: 'I know that this form does not prove who owns the land and does not promise compensation. The officer decides.',
    mr: 'या अर्जामुळे जमिनीची मालकी सिद्ध होत नाही आणि भरपाईचे आश्वासन मिळत नाही, हे मला माहीत आहे. निर्णय अधिकारी घेतात.',
  },
  {
    en: 'I know that I can see, correct or withdraw this information later at the office.',
    mr: 'मला ही माहिती नंतर कार्यालयात पाहता, दुरुस्त करता किंवा मागे घेता येते, हे मला माहीत आहे.',
  },
];

/** `tabs` adds the tabs of the website. A witness has ten minutes and one task, so that page goes without. */
export function Phone({ children, back, step, of, sample, foot, tabs }) {
  const { t } = useLang(),
    left = useOutbox(),
    [on, setOn] = useState(navigator.onLine);
  useEffect(() => {
    const f = () => setOn(navigator.onLine);
    window.addEventListener('online', f);
    window.addEventListener('offline', f);
    return () => {
      window.removeEventListener('online', f);
      window.removeEventListener('offline', f);
      hush();
    };
  }, []);
  return (
    <div className={`phone-page${tabs ? ' tabbed' : ''}`}>
      {tabs && <Fields wide />}
      {tabs && <TopBar keep={step > 0} />}
      <div className="phone">
        <Lines on="paper" />
        <header className={back || step ? undefined : 'plain'}>
          {back ? (
            <button type="button" className="icon" onClick={back} aria-label={t('Back', 'मागे')}>
              <ArrowLeft size={24} />
            </button>
          ) : (
            <Logo small dark />
          )}
          {step > 0 && (
            <div
              className="steps"
              role="img"
              aria-label={t(`Step ${step} of ${of}`, `${of} पैकी पायरी ${step}`, `${of} में से चरण ${step}`)}
            >
              {Array.from({ length: of }, (_, i) => (
                <i key={i} className={i < step ? 'on' : ''} />
              ))}
            </div>
          )}
          <LangSwitch dark />
          {tabs && <TabsButton keep={step > 0} />}
        </header>
        {(!on || left > 0) && (
          <p className="offline" role="status">
            <CloudOff size={20} aria-hidden />
            {left > 0
              ? t(
                  'Saved on this phone. It will be sent when the internet is back.',
                  'या फोनमध्ये जतन केले आहे. इंटरनेट आल्यावर पाठवले जाईल.',
                )
              : t('No internet. You can still answer.', 'इंटरनेट नाही. तरीही तुम्ही उत्तर देऊ शकता.')}
          </p>
        )}
        <main>{children}</main>
        <footer>
          {foot}
          {sample && <span>{t('Sample: made-up people and fields', 'नमुना: काल्पनिक व्यक्ती आणि शेते')}</span>}
          <Link to="/privacy" target="_blank">
            {t('Privacy', 'गोपनीयता')}
          </Link>
        </footer>
      </div>
    </div>
  );
}

/** One question with big buttons. It can be read aloud and answered by speaking. */
export function Question({ id, text, options, onAnswer, auto, setAuto, children }) {
  const { t, lang } = useLang(),
    [heard, setHeard] = useState(undefined),
    map = options.map((o) => o.value);
  const listen = useListen(lang, (v) =>
      setHeard(v === 'yes' && map[0] !== 'yes' ? map[0] : v === 'no' && !map.includes('no') ? map[1] : v),
    ),
    h = options.find((o) => o.value === heard);
  useEffect(() => {
    setHeard(undefined);
    if (auto) say(text, lang);
    return hush;
  }, [id, lang]);
  useEffect(() => {
    if (h && auto)
      say(
        t(
          `You said: ${h.label}. Is this right?`,
          `तुम्ही म्हणालात: ${h.label}. बरोबर आहे का?`,
          `आपने कहा: ${h.label}. क्या यह सही है?`,
        ),
        lang,
      );
  }, [heard]);
  return (
    <section className="q">
      <h1>{text}</h1>
      {canSpeak && (
        <div className="row center">
          <Btn Icon={Volume2} onClick={() => say(text, lang)}>
            {t('Listen', 'ऐका')}
          </Btn>
          <button
            type="button"
            className="link"
            onClick={() => {
              if (auto) hush();
              setAuto(!auto);
            }}
          >
            {auto ? (
              <>
                <VolumeX size={18} aria-hidden />
                {t('Stop reading aloud', 'वाचणे थांबवा')}
              </>
            ) : (
              t('Read every question aloud', 'प्रत्येक प्रश्न वाचून दाखवा')
            )}
          </button>
        </div>
      )}
      {children}
      {h ? (
        <div className="confirm" role="alert">
          <p>{t('You said', 'तुम्ही म्हणालात')}</p>
          <b>{h.label}</b>
          <Btn kind="main big" onClick={() => onAnswer(h.value)}>
            {t('Yes, that is right', 'हो, बरोबर आहे')}
          </Btn>
          <Btn kind="quiet big" onClick={() => setHeard(undefined)}>
            {t('No, ask again', 'नाही, पुन्हा विचारा')}
          </Btn>
        </div>
      ) : (
        <>
          <div className="bigs">
            {options.map((o) => (
              <button
                type="button"
                key={o.value}
                className={`bigbtn ${o.tone || ''}`}
                onClick={() => onAnswer(o.value)}
              >
                {o.icon}
                <span>{o.label}</span>
              </button>
            ))}
          </div>
          {canListen && (
            <button
              type="button"
              className={`mic${listen.on ? ' on' : ''}`}
              onClick={listen.on ? listen.stop : listen.start}
            >
              <Mic size={24} aria-hidden />
              <span>
                {listen.on
                  ? t('Listening. Say your answer', 'ऐकत आहे. उत्तर बोला')
                  : t('Answer by speaking', 'बोलून उत्तर द्या')}
              </span>
            </button>
          )}
          {heard === null && (
            <p className="note" role="status">
              {t('I did not understand. Tap a button or try again.', 'समजले नाही. बटण दाबा किंवा पुन्हा बोला.')}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export const place = () =>
  new Promise((ok) => {
    if (!navigator.geolocation) {
      ok(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lon: +p.coords.longitude.toFixed(6), lat: +p.coords.latitude.toFixed(6) }),
      () => ok(null),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  });
