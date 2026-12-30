import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Footprints, Printer } from 'lucide-react';
import { call, saveBlob, useApi } from '../lib/api.js';
import { useLang } from '../lib/lang.jsx';
import { useGuide } from '../Panu.jsx';
import { Btn, Problem, Status, useAct, Wait } from '../ui.jsx';
import { Side } from '../Fold.jsx';
import VillageMap from '../VillageMap.jsx';

export default function Visits() {
  const { t, p, lang } = useLang(),
    { data, error } = useApi('/visits'),
    parcels = useApi('/parcels'),
    act = useAct();
  useGuide(
    'visits',
    {
      en: 'These fields need your eyes. I put them in walking order, nearest first.',
      mr: 'ही शेते तुम्ही प्रत्यक्ष पाहणे गरजेचे आहे. जवळचे आधी, अशा क्रमाने मी लावली आहेत.',
    },
    [
      {
        at: '[data-g="stops"]',
        say: { en: 'Each stop says why a visit would help.', mr: 'प्रत्येक थांब्यावर भेट का हवी ते लिहिले आहे.' },
      },
      {
        at: '[data-g="print"]',
        say: {
          en: 'Print this sheet and take it with you. It has space for your notes.',
          mr: 'ही यादी छापा आणि सोबत न्या. त्यावर टिपा लिहिण्यासाठी जागा आहे.',
        },
      },
    ],
  );
  const mine = useMemo(() => {
    const ids = new Set(data?.stops.map((s) => s.id));
    return (
      parcels.data && {
        ...parcels.data,
        features: parcels.data.features.map((f) =>
          ids.has(f.properties.claim) ? f : { ...f, properties: { ...f.properties, claim: null, status: 'none' } },
        ),
      }
    );
  }, [data, parcels.data]);
  const route = useMemo(() => (data?.stops.length ? [data.start, ...data.stops.map((s) => s.centre)] : null), [data]);
  if (!data)
    return error ? (
      <div className="page">
        <Problem error={error} />
      </div>
    ) : (
      <Wait>{t('Planning', 'नियोजन करत आहे')}</Wait>
    );
  return (
    <div className="split">
      <Side data-g="stops" label={t('Field visits', 'शेत भेटी')}>
        <header>
          <h1>{t('Field visits', 'शेत भेटी')}</h1>
          <p>
            {data.stops.length
              ? t(
                  `${data.stops.length} fields, about ${data.km} km in a straight line`,
                  `${data.stops.length} शेते, सरळ रेषेत सुमारे ${data.km} किमी`,
                  `${data.stops.length} खेत, सीधी रेखा में लगभग ${data.km} किमी`,
                )
              : t('No field needs a visit right now.', 'सध्या कोणत्याही शेताला भेट देण्याची गरज नाही.')}
          </p>
        </header>
        <ol className="stops">
          {data.stops.map((s) => (
            <li key={s.id}>
              <Link to={`/officer/claims/${s.id}`}>
                <b>
                  {p(s.name)}, {s.id}
                </b>
                <Status s={s.status} />
              </Link>
              <p>{p(s.why)}</p>
              <small>
                {s.km} {t('km from the last stop', 'किमी मागील थांब्यापासून')}, {s.area_ha} {t('ha', 'हेक्टर')}
              </small>
            </li>
          ))}
        </ol>
        {data.stops.length > 0 && (
          <div data-g="print">
            <Btn
              kind="main"
              Icon={Printer}
              busy={act.busy}
              onClick={() =>
                act.run('x', async () => saveBlob(await call(`/visits.pdf?lang=${lang}`), 'visit_sheet.pdf'))
              }
            >
              {t('Print the visit sheet', 'भेट यादी छापा')}
            </Btn>
          </div>
        )}
        <Problem error={act.error} />
        <p className="note">
          <Footprints size={16} aria-hidden />{' '}
          {t('After a visit, open the claim and add what you saw.', 'भेटीनंतर दावा उघडा आणि काय पाहिले ते नोंदवा.')}
        </p>
      </Side>
      <div className="stage">
        <VillageMap scene={data.scene} parcels={mine} route={route} />
      </div>
    </div>
  );
}
