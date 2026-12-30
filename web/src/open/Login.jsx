import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, ShieldCheck, Smartphone } from 'lucide-react';
import { post } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import Lines from '../Lines.jsx';
import Figure from '../figures/Figure.jsx';
import reader from '../figures/reader.js';
import FloodView from './FloodView.jsx';
import { TopBar } from '../Tabs.jsx';
import { Btn, Input, Problem, useAct } from '../ui.jsx';

export default function Login() {
  const { t } = useLang(),
    { me, reload } = useMe(),
    nav = useNavigate(),
    { state } = useLocation(),
    act = useAct(),
    [step, setStep] = useState(1),
    [v, setV] = useState({ login: '', secret: '' }),
    [code, setCode] = useState('');
  if (me?.role) return <Navigate to={{ officer: '/officer', admin: '/admin', farmer: '/farmer' }[me.role]} replace />;
  const go = async (r) => {
    if (r.next === 'code') {
      setStep(2);
      return;
    }
    if (r.role === 'farmer') {
      window.location.assign('/farmer'); // farmers have their own side of the app
      return;
    }
    await reload();
    const from = state?.from,
      home = r.role === 'officer' ? '/officer' : '/admin';
    nav(from?.startsWith(home) ? from : home, { replace: true });
  };
  return (
    <div className="login">
      <FloodView />
      <TopBar />
      <Figure of={reader} enter="rise" className="login-who" />
      <main className="login-card">
        <Lines on="paper" />
        <div className="hello">
          <div>
            <h1>{step === 1 ? t('Officer login', 'अधिकारी लॉग इन') : t('One more step', 'आणखी एक पायरी')}</h1>
            {step === 1 && (
              <p>{t('For the main officer and for each village office.', 'मुख्य अधिकारी आणि प्रत्येक गाव कार्यालयासाठी.')}</p>
            )}
          </div>
        </div>
        {state?.ended && step === 1 && (
          <p className="note">
            {t('You were logged out. Please log in again.', 'तुम्ही लॉग आउट झाला आहात. कृपया पुन्हा लॉग इन करा.')}
          </p>
        )}
        {step === 1 ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act.run('x', async () => go(await post('/login', v)));
            }}
          >
            <Input
              label={t('Login ID or work email', 'लॉग इन आयडी किंवा कार्यालयीन ईमेल')}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck="false"
              required
              value={v.login}
              onChange={(x) => setV({ ...v, login: x })}
            />
            <Input
              label={t('Password', 'पासवर्ड')}
              type="password"
              autoComplete="current-password"
              required
              value={v.secret}
              onChange={(x) => setV({ ...v, secret: x })}
            />
            <Problem error={act.error} />
            <Btn type="submit" kind="main big" Icon={LogIn} busy={act.busy}>
              {t('Log in', 'लॉग इन करा')}
            </Btn>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              act.run('x', async () => go(await post('/login/code', { code })));
            }}
          >
            <Input
              label={t('Code from your authenticator app', 'ऑथेंटिकेटर अ‍ॅपमधील कोड')}
              hint={t('6 digits. You can also use a backup code.', '6 अंक. बॅकअप कोडही चालतो.')}
              autoComplete="one-time-code"
              autoFocus
              required
              value={code}
              onChange={setCode}
            />
            <Problem error={act.error} />
            <Btn type="submit" kind="main big" Icon={ShieldCheck} busy={act.busy}>
              {t('Continue', 'पुढे जा')}
            </Btn>
            <Btn
              onClick={() => {
                setStep(1);
                setCode('');
                act.setError(null);
              }}
            >
              {t('Start again', 'पुन्हा सुरू करा')}
            </Btn>
          </form>
        )}
        <nav className="login-more">
          <a href="/farmer">
            <Smartphone size={19} aria-hidden />
            {t('I am a farmer', 'मी शेतकरी आहे')}
          </a>
          <Link to="/verify">
            <ShieldCheck size={19} aria-hidden />
            {t('Check a claim file', 'दावा फाइल तपासा')}
          </Link>
        </nav>
        <footer>
          <Link to="/privacy">{t('Privacy', 'गोपनीयता')}</Link>
          <span>{t('Student prototype. Made-up people and parcels.', 'विद्यार्थी प्रकल्प. काल्पनिक व्यक्ती आणि शेते.')}</span>
        </footer>
      </main>
    </div>
  );
}
