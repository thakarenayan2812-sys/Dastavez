// Scene 7. The visitor changes one digit of a small sample file. Its fingerprint is worked out again, no longer fits the
// seal, and the lines of the seal crack.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ShieldCheck, Undo2 } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { calm } from '../motion.jsx';
import { Btn } from '../ui.jsx';
import { smooth, useCanvas } from './canvas.js';
import { fingerprint } from './sha.js';
import sample from './sample.json';

const { content, hash } = sample.seal,
  WHOLE = content.area_ha.toFixed(2),
  LINES = 13,
  POINTS = 132,
  CRACKS = [0.6, 2.5, 4.55]; // where the three cracks leave the middle

/** The seal is a thumbprint of closed lines. `c` goes from whole (0) to cracked (1). */
function draw(ctx, w, h, c) {
  const cx = w / 2,
    cy = h / 2,
    far = Math.min(w, h) / 2 - 16,
    near = far * 0.4,
    k = smooth(c);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < LINES; i++) {
    const r0 = near + ((far - near) * i) / (LINES - 1),
      jag = Math.sin(i * 2.7) * 0.07 + (i % 2 ? 0.045 : -0.045), // the cracks run in a zigzag from line to line
      edges = CRACKS.map((a) => a + jag);
    ctx.beginPath();
    let last = -1;
    for (let j = 0; j <= POINTS; j++) {
      const a = (j / POINTS) * Math.PI * 2,
        r = r0 * (1 + 0.02 * Math.sin(a * 3 + i * 0.2) + 0.011 * Math.sin(a * 5 - i * 0.3)),
        n = edges.filter((e) => a >= e).length % 3, // which of the three pieces
        mid = [(CRACKS[2] + CRACKS[0] + Math.PI * 2) / 2, (CRACKS[0] + CRACKS[1]) / 2, (CRACKS[1] + CRACKS[2]) / 2][n],
        gap = Math.min(...edges.map((e) => Math.abs(a - e))),
        push = 9 * k,
        turn = [0.05, -0.04, 0.03][n] * k,
        x = cx + Math.cos(a + turn) * r * 0.94 + Math.cos(mid) * push,
        y = cy + Math.sin(a + turn) * r + Math.sin(mid) * push;
      // a whole seal is one closed line; a cracked one stops at every crack
      if (!j || (k > 0.02 && (n !== last || gap < 0.035 * k))) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      last = n;
    }
    const outer = i === LINES - 1;
    ctx.strokeStyle = c > 0.5 ? `rgb(245 160 140 / ${outer ? 1 : 0.72})` : outer ? '#c8f53c' : 'rgb(195 220 225 / 0.7)';
    ctx.lineWidth = outer ? 3.4 : 2.1;
    ctx.stroke();
  }
}

export default function BreakSeal() {
  const { t, p } = useLang(),
    [area, setArea] = useState(WHOLE),
    seal = useRef(0),
    now = fingerprint({ ...content, area_ha: Number(area) }),
    broken = now !== hash,
    goal = useRef(0);
  const [ref, paint] = useCanvas((ctx, w, h) => {
    const d = goal.current - seal.current;
    seal.current = calm() || Math.abs(d) < 0.02 ? goal.current : seal.current + Math.sign(d) * 0.075;
    draw(ctx, w, h, seal.current);
    return seal.current !== goal.current;
  });
  useEffect(() => {
    goal.current = broken ? 1 : 0;
    paint();
  }, [broken, paint]);
  const change = (i) => setArea([...area].map((d, j) => (j === i ? String((Number(d) + 1) % 10) : d)).join(''));
  const show = (x) => x.slice(0, 16).match(/.{4}/g).join(' ');
  return (
    <section className="s-break" aria-labelledby="break-h">
      <div className="s-break-words">
        <h2 id="break-h">
          {t(
            'Change one number and everyone can see it.',
            'एक अंक बदला, आणि ते सर्वांना दिसेल.',
            'एक अंक बदलें, और सबको दिख जाएगा।',
          )}
        </h2>
        <div className="s-mini">
          <p className="s-mini-tag">
            {t('Sample file, not a real claim', 'नमुना फाइल, खरा दावा नाही', 'नमूना फ़ाइल, असली दावा नहीं')}
          </p>
          <dl>
            <div>
              <dt>{t('Claim', 'दावा')}</dt>
              <dd>{content.claim}</dd>
            </div>
            <div>
              <dt>{t('Farmer', 'शेतकरी')}</dt>
              <dd>{p(sample.name)}</dd>
            </div>
            <div>
              <dt>{t('Field area, in hectares', 'शेताचे क्षेत्र, हेक्टरमध्ये', 'खेत का रकबा, हेक्टेयर में')}</dt>
              <dd className="s-digits">
                {[...area].map((d, i) =>
                  d === '.' ? (
                    <span key={i}>.</span>
                  ) : (
                    <button
                      key={i}
                      type="button"
                      className={d === WHOLE[i] ? '' : 's-wrong'}
                      onClick={() => change(i)}
                      aria-label={t(`Change the digit ${d}`, `${d} हा अंक बदला`, `अंक ${d} बदलें`)}
                    >
                      {d}
                    </button>
                  ),
                )}
              </dd>
            </div>
          </dl>
          <dl className="s-prints">
            <div>
              <dt>{t('Fingerprint in the seal', 'मोहोरेतील ठसा', 'मुहर में दर्ज निशान')}</dt>
              <dd>{show(hash)}</dd>
            </div>
            <div className={broken ? 's-wrong' : ''}>
              <dt>{t('Fingerprint of the file now', 'फाइलचा आत्ताचा ठसा', 'फ़ाइल का अभी का निशान')}</dt>
              <dd>{show(now)}</dd>
            </div>
          </dl>
        </div>
        <p className="s-break-hint">
          {t('Press a digit of the area to change it.', 'क्षेत्रातील एखादा अंक दाबून बदला.', 'रकबे का कोई अंक दबाकर बदलें।')}
        </p>
      </div>
      <div className="s-break-seal">
        <div>
          <canvas ref={ref} aria-hidden="true" />
          {broken ? (
            <ShieldAlert size={52} strokeWidth={1.7} aria-hidden />
          ) : (
            <ShieldCheck size={52} strokeWidth={1.7} aria-hidden />
          )}
        </div>
        <p role="status" className={broken ? 's-wrong' : ''}>
          <strong>
            {broken
              ? t('This file was changed', 'या फाइलमध्ये बदल झाला आहे', 'इस फ़ाइल में बदलाव हुआ है')
              : t('This file has not been changed', 'या फाइलमध्ये बदल झालेला नाही')}
          </strong>
          <span>
            {broken
              ? t(
                  `It was sealed with ${WHOLE}. Now it says ${area}.`,
                  `मोहोर करताना ${WHOLE} होते. आता ${area} आहे.`,
                  `मुहर के समय ${WHOLE} था। अब ${area} है।`,
                )
              : t('It matches its seal.', 'ती तिच्या मोहोरेशी जुळते.', 'यह अपनी मुहर से मेल खाती है।')}
          </span>
        </p>
        <Btn kind="quiet" Icon={Undo2} disabled={!broken} onClick={() => setArea(WHOLE)}>
          {t('Undo', 'पूर्ववत करा')}
        </Btn>
      </div>
      <p className="s-break-note">
        {t(
          'This page works out the fingerprint in the same way as the app. In a real file the seal also covers its history and carries a signature.',
          'हे पान अ‍ॅपप्रमाणेच ठसा काढते. खऱ्या फाइलच्या मोहोरेत तिचा इतिहास आणि सहीही असते.',
          'यह पन्ना ऐप की तरह ही निशान निकालता है। असली फ़ाइल की मुहर में उसका इतिहास और दस्तख़त भी होते हैं।',
        )}{' '}
        <Link to="/verify">{t('Check a claim file', 'दावा फाइल तपासा')}</Link>
      </p>
    </section>
  );
}
