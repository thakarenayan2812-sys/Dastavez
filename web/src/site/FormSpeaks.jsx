// Scene 8. The printed form can be heard. Sound starts only when a language is pressed. Panu waves and stays silent:
// it is the form that speaks, with the words of engine/formread.py.
import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { keep, LANGS, useLang } from '../lib/lang.jsx';
import { canSpeak, hush, say } from '../lib/voice.js';
import { Panu, panuDo } from '../Panu.jsx';
import Figure from '../figures/Figure.jsx';
import gardener from '../figures/gardener.js';
import sample from './sample.json';
import en from './pictures/site-form-en.webp';
import hi from './pictures/site-form-hi.webp';
import mr from './pictures/site-form-mr.webp';

const FORMS = { en, hi, mr },
  PLACES = [
    { left: '6%', top: '7.6%', width: '50%', height: '6.4%' }, // the title
    { left: '6%', top: '42%', width: '66%', height: '28.6%' }, // question 4, the map
  ];

export default function FormSpeaks() {
  const { t, lang } = useLang(),
    [on, setOn] = useState(null), // the language that is being read
    [line, setLine] = useState(-1),
    run = useRef(0),
    box = useRef(null),
    shown = on || lang;
  const stop = () => {
    run.current++;
    hush();
    setOn(null);
    setLine(-1);
  };
  const read = async (k) => {
    if (on === k) {
      stop();
      return;
    }
    const mine = ++run.current;
    hush();
    setOn(k);
    panuDo('wave');
    for (let i = 0; i < sample.form.length; i++) {
      setLine(i);
      await Promise.all([say(sample.form[i][k], k), new Promise((r) => setTimeout(r, 1600))]);
      if (mine !== run.current) return;
    }
    setOn(null);
    setLine(-1);
  };
  useEffect(() => {
    // the voice never goes on after the visitor has left
    const eye = new IntersectionObserver(([e]) => !e.isIntersecting && run.current && stop());
    eye.observe(box.current);
    return () => {
      eye.disconnect();
      run.current++;
      hush();
    };
  }, []);
  return (
    <section className="s-speak" ref={box} aria-labelledby="speak-h">
      <p className="s-tongues" aria-hidden="true">
        {[0, 1].map((k) => (
          <span key={k}>
            <b lang="mr">हा अर्ज बोलू शकतो</b>
            <b lang="hi">यह फ़ॉर्म बोल सकता है</b>
            <b lang="en">The form can speak</b>
          </span>
        ))}
      </p>
      <div className="s-speak-paper">
        <Figure of={gardener} enter="rise" className="s-speak-who" />
        <figure>
          <img
            src={FORMS[shown]}
            width="820"
            height="1160"
            loading="lazy"
            alt={t(
              'The first page of the paper form, with its code at the top right',
              'कागदी अर्जाचे पहिले पान, वर उजवीकडे त्याचा कोड',
              'कागज़ी फ़ॉर्म का पहला पन्ना, ऊपर दाईं ओर उसका कोड',
            )}
          />
          {PLACES.map((s, i) => (
            <i key={i} className={line === i ? 'on' : ''} style={s} aria-hidden="true" />
          ))}
        </figure>
      </div>
      <div className="s-speak-words">
        <h2 id="speak-h">
          <span>{t('The form can speak.', 'हा अर्ज बोलू शकतो.', 'यह फ़ॉर्म बोल सकता है।')}</span>{' '}
          <span>{t('In Marathi, Hindi and English.', 'मराठी, हिंदी आणि इंग्रजीत.', 'मराठी, हिंदी और अंग्रेज़ी में।')}</span>
        </h2>
        <p>
          {t(
            'A farmer does not need a phone to claim. The office gives the form on paper. Anyone who scans the code on it can hear every part read aloud.',
            'दावा करण्यासाठी शेतकऱ्याला फोन लागत नाही. कार्यालय कागदी अर्ज देते. त्यावरचा कोड स्कॅन केला की प्रत्येक भाग मोठ्याने ऐकता येतो.',
            'दावा करने के लिए किसान को फ़ोन की ज़रूरत नहीं। दफ़्तर कागज़ी फ़ॉर्म देता है। उस पर बना कोड स्कैन करने पर हर हिस्सा पढ़कर सुनाया जाता है।',
          )}
        </p>
        {canSpeak && (
          <div className="s-voices" role="group" aria-label={t('Listen', 'ऐका')}>
            <b>{t('Listen', 'ऐका')}</b>
            {LANGS.map(([k, name]) => {
              const Icon = on === k ? Square : Volume2;
              return (
                <button key={k} type="button" lang={k} aria-pressed={on === k} onClick={() => read(k)}>
                  <Icon size={20} aria-hidden />
                  {name}
                </button>
              );
            })}
          </div>
        )}
        <div className="s-said">
          {keep.get('dz-panu') !== 'away' && <Panu size={92} />}
          <ol lang={shown}>
            {sample.form.map((x, i) => (
              <li key={i} className={line === i ? 'on' : ''}>
                {x[shown]}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
