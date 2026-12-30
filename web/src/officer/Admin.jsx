import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eraser, Link2, LogOut, Power, UserPlus } from 'lucide-react';
import Lines from '../Lines.jsx';
import { post, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useMe } from '../App.jsx';
import { Btn, Dialog, Field, Input, Problem, useAct } from '../ui.jsx';
import { TopBar } from '../Tabs.jsx';
import { Qr } from './Claim.jsx';

export default function Admin() {
  const { t, p, time, day } = useLang(),
    { me, reload } = useMe(),
    nav = useNavigate(),
    o = useApi('/admin/officers'),
    er = useApi('/admin/erasures'),
    log = useApi('/admin/log'),
    act = useAct(),
    [v, setV] = useState({ name: '', email: '', area: '' }),
    [link, setLink] = useState(null),
    [ask, setAsk] = useState(null);
  const area = v.area || o.data?.areas[0]?.code || '',
    again = () => {
      o.reload();
      er.reload();
      log.reload();
    };
  return (
    <div className="open-page">
      <TopBar>
        <Btn
          Icon={LogOut}
          onClick={async () => {
            await post('/logout');
            await reload();
            nav('/login');
          }}
        >
          {t('Log out', 'बाहेर पडा')}
        </Btn>
      </TopBar>
      <main className="page">
        <header className="page-head">
          <Lines on="rail" />
          <div>
            <h1>{t('Officer accounts', 'अधिकारी खाती')}</h1>
            <p>
              {me.name}.{' '}
              {t(
                'You can add officers and switch accounts on or off. You cannot open claims.',
                'तुम्ही अधिकारी जोडू शकता आणि खाती चालू किंवा बंद करू शकता. तुम्हाला दावे उघडता येत नाहीत.',
              )}
            </p>
          </div>
        </header>
        <Problem error={act.error || o.error} />
        <section className="panel">
          <h2>{t('Add an officer', 'अधिकारी जोडा')}</h2>
          <form
            className="cols three"
            onSubmit={(e) => {
              e.preventDefault();
              act.run('add', async () => {
                const r = await post('/admin/officers', { ...v, area });
                setLink(r.invite);
                setV({ name: '', email: '', area });
                again();
              });
            }}
          >
            <Input
              label={t('Name', 'नाव')}
              value={v.name}
              onChange={(x) => setV({ ...v, name: x })}
              required
              minLength="2"
            />
            <Input
              label={t('Work email', 'कार्यालयीन ईमेल')}
              type="email"
              value={v.email}
              onChange={(x) => setV({ ...v, email: x })}
              required
            />
            <Field label={t('Area', 'भाग')}>
              {(id) => (
                <select id={id} value={area} onChange={(e) => setV({ ...v, area: e.target.value })}>
                  {o.data?.areas.map((a) => (
                    <option key={a.code} value={a.code}>
                      {p(a.name)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Btn type="submit" kind="main" Icon={UserPlus} busy={act.busy === 'add'}>
              {t('Make invite link', 'आमंत्रण लिंक बनवा')}
            </Btn>
          </form>
          <small>
            {t(
              'First confirm who the person is. You never see their password.',
              'आधी व्यक्तीची ओळख तपासा. त्यांचा पासवर्ड तुम्हाला कधीही दिसत नाही.',
            )}
          </small>
        </section>
        <div className="scrollx">
          <table className="plain rows">
            <thead>
              <tr>
                <th>{t('Name', 'नाव')}</th>
                <th>{t('Email', 'ईमेल')}</th>
                <th>{t('Area', 'भाग')}</th>
                <th>{t('Account', 'खाते')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {o.data?.officers.map((x) => (
                <tr key={x.id}>
                  <td>{x.name}</td>
                  <td>{x.email}</td>
                  <td>{x.area}</td>
                  <td>
                    {!x.active
                      ? t('Off', 'बंद')
                      : x.ready
                        ? t(
                            `On, ${x.sessions} open logins`,
                            `चालू, ${x.sessions} लॉग इन सुरू`,
                            `चालू, ${x.sessions} लॉग इन खुले`,
                          )
                        : t('Waiting for first login', 'पहिल्या लॉग इनची प्रतीक्षा')}
                  </td>
                  <td className="row end">
                    <Btn
                      kind="quiet small"
                      Icon={Power}
                      onClick={() =>
                        act.run('p', async () => {
                          await post(`/admin/officers/${x.id}/${x.active ? 'off' : 'on'}`);
                          again();
                        })
                      }
                    >
                      {x.active ? t('Switch off', 'बंद करा') : t('Switch on', 'चालू करा')}
                    </Btn>
                    {!x.test_account && (
                      <Btn
                        kind="quiet small"
                        Icon={Link2}
                        onClick={() =>
                          act.run('i', async () => {
                            setLink((await post(`/admin/officers/${x.id}/invite`)).invite);
                            again();
                          })
                        }
                      >
                        {t('New invite', 'नवीन आमंत्रण')}
                      </Btn>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <section className="panel">
          <h2>{t('Erase requests', 'माहिती पुसण्याच्या विनंत्या')}</h2>
          {er.data?.length ? (
            <table className="plain">
              <tbody>
                {er.data.map((x) => (
                  <tr key={x.id}>
                    <td>{x.claim}</td>
                    <td>
                      {t('Asked', 'विनंती')} {time(x.asked_at)}
                    </td>
                    <td>
                      {x.done_at
                        ? `${t('Erased', 'पुसले')} ${time(x.done_at)}`
                        : `${t('Erase on', 'पुसण्याची तारीख')} ${day(x.erase_on, true)}`}
                    </td>
                    <td>
                      {!x.done_at && x.sample && (
                        <Btn kind="quiet small" Icon={Eraser} onClick={() => setAsk(x)}>
                          {t('Erase now (sample)', 'आता पुसा (नमुना)')}
                        </Btn>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="empty">{t('No requests.', 'विनंत्या नाहीत.')}</p>
          )}
        </section>
        <details className="log">
          <summary>{t('Activity log', 'नोंदवही')}</summary>
          <table className="plain">
            <tbody>
              {log.data?.map((l, i) => (
                <tr key={`${l.at}${i}`}>
                  <td>{time(l.at)}</td>
                  <td>#{l.who ?? '-'}</td>
                  <td>{l.action}</td>
                  <td>{l.target}</td>
                  <td>{l.ip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </main>
      {link && (
        <Dialog title={t('Invite link', 'आमंत्रण लिंक')} onClose={() => setLink(null)}>
          <div className="qrbox">
            <Qr text={link} size={170} />
            <div>
              <p>
                {t(
                  'Give this link to the officer in person or by work email. It works once, for 24 hours, and is shown only now.',
                  'ही लिंक अधिकाऱ्याला प्रत्यक्ष किंवा कार्यालयीन ईमेलने द्या. ती एकदाच, 24 तास चालते आणि फक्त आत्ताच दिसते.',
                )}
              </p>
              <p className="linktext">{link}</p>
              <Btn Icon={Link2} onClick={() => navigator.clipboard?.writeText(link)}>
                {t('Copy link', 'लिंक कॉपी करा')}
              </Btn>
            </div>
          </div>
        </Dialog>
      )}
      {ask && (
        <Dialog
          title={t(
            `Erase the details in ${ask.claim}?`,
            `${ask.claim} मधील माहिती पुसायची का?`,
            `${ask.claim} की जानकारी मिटाएँ?`,
          )}
          onClose={() => setAsk(null)}
        >
          <p>
            {t(
              'The name, mobile, photos and papers are removed for good. This cannot be undone.',
              'नाव, मोबाईल, फोटो आणि कागद कायमचे काढले जातात. हे परत आणता येत नाही.',
            )}
          </p>
          <div className="row end">
            <Btn onClick={() => setAsk(null)}>{t('Keep', 'ठेवा')}</Btn>
            <Btn
              kind="danger"
              Icon={Eraser}
              busy={act.busy === 'e'}
              onClick={() =>
                act.run('e', async () => {
                  await post(`/admin/erasures/${ask.id}`);
                  setAsk(null);
                  again();
                })
              }
            >
              {t('Erase', 'पुसा')}
            </Btn>
          </div>
        </Dialog>
      )}
    </div>
  );
}
