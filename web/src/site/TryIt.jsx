// "What makes a file strong": the visitor changes the evidence of one example claim, and the app's own rules answer.
import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { Btn, Status } from '../ui.jsx';
import { evaluate, facts } from './rules.js';
import { LIMITS, QUESTIONS } from './guideText.js';
import { Table } from './SitePage.jsx';

const START = {
  radar: 'most',
  crop: 'big',
  photo: 'inside',
  people: ['yes', 'yes', 'none'],
  paper: false,
  tiny: false,
};

function Pick({ name, title, value, options, onPick }) {
  return (
    <fieldset className="s-pick">
      <legend>{title}</legend>
      <div>
        {options.map(([k, text]) => (
          <label key={k}>
            <input type="radio" name={name} checked={value === k} onChange={() => onPick(k)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function TryIt() {
  const { t, p } = useLang(),
    [s, setS] = useState(START),
    r = evaluate(facts(s)),
    set = (k) => (v) => setS({ ...s, [k]: v }),
    person = (i, v) => setS({ ...s, people: s.people.map((x, j) => (j === i ? v : x)) });
  const roles = [
    t('Neighbour 1', 'शेजारी 1', 'पड़ोसी 1'),
    t('Neighbour 2', 'शेजारी 2', 'पड़ोसी 2'),
    t('Village official', 'ग्राम अधिकारी', 'ग्राम अधिकारी'),
  ];
  const says = [
    ['none', t('Has not answered', 'अजून उत्तर नाही', 'अभी जवाब नहीं')],
    [
      'yes',
      t("Yes to both, writes the farmer's name", 'दोन्हीला हो, शेतकऱ्याचे नाव लिहितो', 'दोनों पर हाँ, किसान का नाम लिखता है'),
    ],
    ['unsure', t('Not sure', 'नक्की माहीत नाही', 'पक्का पता नहीं')],
    ['no', t('No water, no damage', 'पाणी नाही, नुकसान नाही', 'पानी नहीं, नुकसान नहीं')],
    ['other', t('Yes to both, writes a different name', 'दोन्हीला हो, वेगळे नाव लिहितो', 'दोनों पर हाँ, अलग नाम लिखता है')],
  ];
  return (
    <section className="s-part s-try" id="try" aria-labelledby="try-h">
      <h2 id="try-h" tabIndex="-1">
        {t('Try it: what makes a file strong', 'करून पाहा: फाइल कशामुळे भक्कम होते', 'आज़माएँ: फ़ाइल किससे मज़बूत होती है')}
      </h2>
      <p className="s-lead">
        {t(
          'Change the evidence and watch the four answers. This panel uses the same rules as the app.',
          'पुरावे बदला आणि चार उत्तरे पाहा. इथे अ‍ॅपचेच नियम वापरले आहेत.',
          'सबूत बदलें और चारों जवाब देखें। यहाँ ऐप के ही नियम इस्तेमाल होते हैं।',
        )}
      </p>
      <div className="s-panel">
        <div className="s-shown">
          <p className="s-example">
            {t('Example, not a real claim', 'उदाहरण, खरा दावा नाही', 'उदाहरण, असली दावा नहीं')}
          </p>
          <div className="s-all" role="status">
            <span>{t('The whole file', 'संपूर्ण फाइल', 'पूरी फ़ाइल')}</span>
            <Status key={r.overall} s={r.overall} big />
          </div>
          <ul>
            {QUESTIONS.map((q, i) => (
              <li key={q.en}>
                <span>{p(q)}</span>
                <Status s={r.questions[i]} />
              </li>
            ))}
          </ul>
          <p className="s-weak">
            {t(
              'The whole file is as strong as its weakest answer.',
              'संपूर्ण फाइल तिच्या सर्वात कमकुवत उत्तराइतकीच भक्कम असते.',
              'पूरी फ़ाइल उतनी ही मज़बूत है जितना उसका सबसे कमज़ोर जवाब।',
            )}{' '}
            {t(
              `Strength ${r.strength} of 100, for the reading order only.`,
              `पुराव्याचे बळ 100 पैकी ${r.strength}, फक्त वाचण्याच्या क्रमासाठी.`,
              `सबूत की मज़बूती 100 में से ${r.strength}, केवल पढ़ने के क्रम के लिए।`,
            )}
          </p>
        </div>
        <div className="s-knobs">
          <Pick
            name="radar"
            title={t('Radar: new water on the field', 'रडार: शेतावर नवीन पाणी', 'रडार: खेत पर नया पानी')}
            value={s.radar}
            onPick={set('radar')}
            options={[
              ['none', t('No picture yet', 'अजून चित्र नाही', 'अभी तस्वीर नहीं')],
              ['dry', '5%'],
              ['some', '30%'],
              ['most', '80%'],
            ]}
          />
          <Pick
            name="crop"
            title={t('Greenness of the crop', 'पिकाचा हिरवेपणा', 'फ़सल की हरियाली')}
            value={s.crop}
            onPick={set('crop')}
            options={[
              ['none', t('No clear picture', 'स्पष्ट चित्र नाही', 'साफ़ तस्वीर नहीं')],
              ['small', t('Fell by 0.04', '0.04 ने घटला', '0.04 घटी')],
              ['middle', t('Fell by 0.18', '0.18 ने घटला', '0.18 घटी')],
              ['big', t('Fell by 0.45', '0.45 ने घटला', '0.45 घटी')],
            ]}
          />
          <Pick
            name="photo"
            title={t('Photo of the field', 'शेताचा फोटो', 'खेत का फ़ोटो')}
            value={s.photo}
            onPick={set('photo')}
            options={[
              ['none', t('None with a location', 'स्थान असलेला नाही', 'जगह वाला नहीं')],
              ['inside', t('Inside the field', 'शेताच्या आत', 'खेत के अंदर')],
              ['near', t('120 m away', '120 मीटर लांब', '120 मीटर दूर')],
              ['far', t('450 m away', '450 मीटर लांब', '450 मीटर दूर')],
            ]}
          />
          <fieldset className="s-pick">
            <legend>
              {t(
                'Witnesses: water, damage, and who grew it',
                'साक्षीदार: पाणी, नुकसान आणि पीक कोणाचे',
                'गवाह: पानी, नुकसान और फ़सल किसकी',
              )}
            </legend>
            {roles.map((role, i) => (
              <label key={role} className="s-who">
                <span>{role}</span>
                <select value={s.people[i]} onChange={(e) => person(i, e.target.value)}>
                  {says.map(([k, text]) => (
                    <option key={k} value={k}>
                      {text}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>
          <label className="s-switch">
            <input type="checkbox" role="switch" checked={s.paper} onChange={(e) => set('paper')(e.target.checked)} />
            <i aria-hidden="true" />
            <span>
              {t('The officer has checked a paper', 'अधिकाऱ्यांनी एक कागद तपासला आहे', 'अधिकारी ने एक कागज़ जाँच लिया है')}
            </span>
          </label>
          <label className="s-switch">
            <input type="checkbox" role="switch" checked={s.tiny} onChange={(e) => set('tiny')(e.target.checked)} />
            <i aria-hidden="true" />
            <span>
              {t('The field is too small for the satellite', 'शेत उपग्रहासाठी खूप लहान आहे', 'खेत उपग्रह के लिए बहुत छोटा है')}
            </span>
          </label>
          <Btn Icon={RotateCcw} onClick={() => setS(START)}>
            {t('Start again', 'पुन्हा सुरू करा', 'फिर से शुरू करें')}
          </Btn>
        </div>
      </div>
      <h3>{t('The limits behind it', 'यामागील मर्यादा', 'इसके पीछे की सीमाएँ')}</h3>
      <Table
        caption={t('What each answer needs', 'प्रत्येक उत्तरासाठी काय लागते', 'हर जवाब के लिए क्या चाहिए')}
        head={[t('Question', 'प्रश्न', 'सवाल'), '', '', '']}
        marks={[
          undefined,
          <Status key="v" s="verified" />,
          <Status key="p" s="partial" />,
          <Status key="c" s="conflict" />,
        ]}
        rows={LIMITS.map((r3, i) => [QUESTIONS[i], ...r3])}
      />
      <p className="s-note">
        {t(
          'Nothing at all for a question means Missing. For the whole file, Conflict counts first, then Missing, then Partial.',
          'एखाद्या प्रश्नासाठी काहीच नसेल तर "पुरावा नाही". संपूर्ण फाइलसाठी आधी विसंगती, मग पुरावा नाही, मग अंशतः मोजले जाते.',
          'किसी सवाल के लिए कुछ भी न हो तो "सबूत नहीं"। पूरी फ़ाइल के लिए पहले विसंगति, फिर सबूत नहीं, फिर आंशिक गिना जाता है।',
        )}{' '}
        <b>
          {t(
            "These limits are the team's starting points, not official limits.",
            'या मर्यादा आमच्या गटाने सुरुवातीसाठी ठरवल्या आहेत, त्या अधिकृत नाहीत.',
            'ये सीमाएँ हमारी टीम ने शुरुआत के लिए तय की हैं, ये सरकारी सीमाएँ नहीं हैं।',
          )}
        </b>
      </p>
    </section>
  );
}
