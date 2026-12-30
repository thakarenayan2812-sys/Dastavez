import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, KeyRound } from 'lucide-react';
import { post, saveBlob, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { TopBar } from '../Tabs.jsx';
import { Btn, Input, Problem, Tick, useAct, Wait } from '../ui.jsx';
import { Qr } from '../officer/Claim.jsx';

export default function Invite() {
  const { token } = useParams(),
    { t } = useLang(),
    { data, error } = useApi(`/invite/${token}`),
    act = useAct(),
    { reload } = useMe(),
    nav = useNavigate(),
    [p1, setP1] = useState(''),
    [p2, setP2] = useState(''),
    [code, setCode] = useState(''),
    [codes, setCodes] = useState(null),
    [kept, setKept] = useState(false);
  return (
    <div className="open-page">
      <TopBar keep />
      <main className="page narrow">
        {codes ? (
          <>
            <h1>{t('Keep these backup codes', 'हे बॅकअप कोड जपून ठेवा')}</h1>
            <p>
              {t(
                'If you lose your phone, each code lets you in once. They are shown only now.',
                'फोन हरवल्यास प्रत्येक कोडने एकदा लॉग इन करता येते. ते फक्त आत्ताच दिसतात.',
              )}
            </p>
            <ul className="codes">
              {codes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <Btn
              onClick={() =>
                saveBlob(new Blob([codes.join('\n')], { type: 'text/plain' }), 'dastavez_backup_codes.txt')
              }
            >
              {t('Save as a file', 'फाइल म्हणून जतन करा')}
            </Btn>
            <Tick checked={kept} onChange={setKept}>
              {t('I have saved them in a safe place', 'मी ते सुरक्षित ठिकाणी ठेवले आहेत')}
            </Tick>
            <Btn
              kind="main"
              Icon={Check}
              disabled={!kept}
              onClick={async () => {
                await reload();
                nav('/login'); // which sends a person who is logged in to their own screen
              }}
            >
              {t('Open Dastavez', 'दस्तावेज़ उघडा')}
            </Btn>
          </>
        ) : error ? (
          <Problem error={error} />
        ) : !data ? (
          <Wait>{t('Opening', 'उघडत आहे')}</Wait>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act.run('x', async () => setCodes((await post(`/invite/${token}`, { password: p1, code })).backup_codes));
            }}
          >
            <h1>{t(`Welcome, ${data.name}`, `स्वागत, ${data.name}`, `स्वागत है, ${data.name}`)}</h1>
            <p>{data.email}</p>
            <h2>{t('1. Choose a password', '1. पासवर्ड निवडा')}</h2>
            <Input
              label={t('New password', 'नवीन पासवर्ड')}
              hint={t('At least 10 characters', 'किमान 10 अक्षरे')}
              type="password"
              autoComplete="new-password"
              minLength="10"
              required
              value={p1}
              onChange={setP1}
            />
            <Input
              label={t('Same password again', 'तोच पासवर्ड पुन्हा')}
              type="password"
              autoComplete="new-password"
              required
              value={p2}
              onChange={setP2}
            />
            {p2 && p1 !== p2 && (
              <p className="problem">{t('The two passwords are different.', 'दोन्ही पासवर्ड वेगळे आहेत.')}</p>
            )}
            <h2>{t('2. Scan with an authenticator app', '2. ऑथेंटिकेटर अ‍ॅपने स्कॅन करा')}</h2>
            <div className="qrbox">
              <Qr text={data.totp_uri} size={180} />
              <div>
                <p>
                  {t(
                    'Use Google Authenticator or any similar free app. Or type this key:',
                    'Google Authenticator किंवा तसेच मोफत अ‍ॅप वापरा. किंवा ही की टाइप करा:',
                  )}
                </p>
                <p className="linktext">{data.totp_key}</p>
              </div>
            </div>
            <Input
              label={t('6-digit code the app shows', 'अ‍ॅपमध्ये दिसणारा 6 अंकी कोड')}
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={code}
              onChange={setCode}
            />
            <Problem error={act.error} />
            <Btn type="submit" kind="main big" Icon={KeyRound} busy={act.busy} disabled={p1 !== p2 || !p1}>
              {t('Open my account', 'माझे खाते उघडा')}
            </Btn>
          </form>
        )}
      </main>
    </div>
  );
}
