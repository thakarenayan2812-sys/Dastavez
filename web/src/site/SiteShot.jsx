// A real screen of the app in the language of the reader. Pressing it shows it larger.
import { useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { useLang } from '../lib/lang.jsx';
import { Dialog } from '../ui.jsx';
import SIZES from './shots.json';

const PICTURES = import.meta.glob('./shots/*.webp', { eager: true, query: '?url', import: 'default' });

export default function Shot({ pic, title }) {
  const { t, lang } = useLang(),
    [big, setBig] = useState(false),
    name = `${pic}-${lang}`,
    [w, h] = SIZES[name],
    src = PICTURES[`./shots/site-${name}.webp`],
    alt = t(`Screen of the app: ${title}`, `अ‍ॅपचा स्क्रीन: ${title}`, `ऐप की स्क्रीन: ${title}`);
  return (
    <figure className={`s-shotbox${h > w * 1.3 ? ' s-tall' : ''}`}>
      <button type="button" onClick={() => setBig(true)}>
        <img key={name} src={src} width={w} height={h} loading="lazy" decoding="async" alt={alt} />
        <span>
          <Maximize2 size={17} aria-hidden />
          {t('See it larger', 'मोठे पाहा', 'बड़ा देखें')}
        </span>
      </button>
      {big && (
        <Dialog wide title={title} onClose={() => setBig(false)}>
          <img className="s-bigshot" src={src} width={w} height={h} alt={alt} />
        </Dialog>
      )}
    </figure>
  );
}
