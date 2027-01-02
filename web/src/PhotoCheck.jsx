// Was this photo taken in this field? Shown at once, before the claim is saved.
import { useEffect, useState } from 'react';
import { Check, CircleAlert, MapPinOff } from 'lucide-react';
import { call } from './lib/api.js';
import { useLang } from './lib/lang.jsx';
import { Problem, Wait } from './ui.jsx';

export const TEAMS = {
  panchnama: { en: 'Panchnama team', mr: 'पंचनामा पथक' },
  talathi: { en: 'Talathi office', mr: 'तलाठी कार्यालय' },
  agriculture: { en: 'Agriculture department', mr: 'कृषी विभाग' },
  insurance: { en: 'Crop insurance app', mr: 'पीक विमा अ‍ॅप' },
  other: { en: 'Another government team', mr: 'इतर सरकारी पथक' },
};

export default function PhotoCheck({ file, parcel, ring }) {
  const { t, day } = useLang(),
    [r, setR] = useState(null),
    [error, setError] = useState(null);
  const key = parcel || JSON.stringify(ring);
  useEffect(() => {
    if (!file || (!parcel && !(ring?.length > 2))) {
      setR(null);
      return undefined;
    }
    let live = true;
    setR(null);
    setError(null);
    const x = new FormData();
    x.append('file', file);
    if (parcel) x.append('parcel_id', parcel);
    else x.append('ring', JSON.stringify(ring));
    call('/photo-check', { form: x })
      .then((v) => live && setR(v))
      .catch((e) => live && setError(e));
    return () => {
      live = false;
    };
  }, [file, key]);
  if (!parcel && !(ring?.length > 2))
    return (
      <p className="note">
        {t('Choose the field first, then the place is compared.', 'आधी शेत निवडा, मग स्थान तपासले जाईल.')}
      </p>
    );
  if (error)
    return error.code === 'offline' ? (
      <p className="note">{t('The place is checked when the internet is back.', 'इंटरनेट आल्यावर स्थान तपासले जाईल.')}</p>
    ) : (
      <Problem error={error} />
    );
  if (!r) return <Wait>{t('Comparing the place', 'स्थान तपासत आहे')}</Wait>;
  const when = r.taken_at && ` ${t('Taken on', 'काढल्याची तारीख')} ${day(r.taken_at, true)}.`,
    from = r.source === 'stamp' && ` ${t('Place read from the words on the photo.', 'फोटोवरील अक्षरांतून स्थान वाचले.')}`;
  if (r.source === 'none')
    return (
      <p className="placed none" role="status">
        <MapPinOff size={22} aria-hidden />
        <span>
          <b>{t('This photo has no location', 'या फोटोला स्थान नाही')}</b>
          {t(
            'WhatsApp removes it. Ask for the original photo file if you can.',
            'WhatsApp ते काढून टाकते. शक्य असल्यास मूळ फोटो फाइल मागा.',
          )}
        </span>
      </p>
    );
  return r.inside ? (
    <p className="placed yes" role="status">
      <Check size={22} aria-hidden />
      <span>
        <b>{t('Taken inside this field', 'याच शेतात काढलेला')}</b>
        {t('The photo location is inside the edge on the map.', 'फोटोचे स्थान नकाशावरील शेताच्या आत आहे.')}
        {when}
        {from}
      </span>
    </p>
  ) : (
    <p className="placed far" role="status">
      <CircleAlert size={22} aria-hidden />
      <span>
        <b>
          {t(
            `Taken ${far(r.metres)} from this field`,
            `या शेतापासून ${far(r.metres, 'mr')} अंतरावर काढलेला`,
            `इस खेत से ${far(r.metres, 'hi')} दूर लिया गया`,
          )}
        </b>
        {t('Check the field on the map, or the photo.', 'नकाशावरील शेत किंवा फोटो तपासा.')}
        {when}
        {from}
      </span>
    </p>
  );
}
/** The same words as far() in engine/texts.py. */
export const far = (m, l) =>
  Math.round(m) < 1000
    ? `${Math.round(m)} ${l === 'mr' ? 'मीटर' : l === 'hi' ? 'मीटर' : 'm'}`
    : `${m >= 9950 ? Math.round(m / 1000) : (m / 1000).toFixed(1).replace('.0', '')} ${l ? 'किमी' : 'km'}`;
