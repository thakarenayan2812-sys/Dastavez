// Parts that open and close, so that a page shows one thing at a time. Each choice is remembered on this computer.
import { useState } from 'react';
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import Lines from './Lines.jsx';
import { useLeave } from './leave.js';
import { keep, useLang } from './lib/lang.jsx';

/** A heading that opens its part of the page. `note` stays readable while the part is closed. */
export default function Fold({ name, title, note, Icon, open = false, className = '', children, ...rest }) {
  const key = `dz-fold-${name}`,
    [on, setOn] = useState(() => (keep.get(key) ? keep.get(key) === '1' : open));
  return (
    <details
      {...rest}
      className={`fold ${className}`}
      open={on}
      onToggle={(e) => {
        if (e.target !== e.currentTarget || e.currentTarget.open === on) return;
        setOn(e.currentTarget.open);
        keep.set(key, e.currentTarget.open ? '1' : '0');
      }}
    >
      <summary>
        {Icon && <Icon size={19} aria-hidden />}
        <span className="fold-t">{title}</span>
        {note != null && note !== false && <span className="fold-n">{note}</span>}
        <ChevronDown size={19} aria-hidden className="fold-v" />
      </summary>
      <div className="fold-in">{children}</div>
    </details>
  );
}

function Panel({ children, ...rest }) {
  return (
    <section {...rest} ref={useLeave('left', 300)}>
      <Lines on="sheet" />
      {children}
    </section>
  );
}

/** The panel beside a map. Closed, it leaves the whole width to the map. */
export function Side({ className = '', label, children, ...rest }) {
  const { t } = useLang(),
    [on, setOn] = useState(() => keep.get('dz-side') !== '0'),
    say = on
      ? t('Hide the side panel', 'बाजूचा भाग लपवा', 'बगल का हिस्सा छिपाएँ')
      : t('Show the side panel', 'बाजूचा भाग दाखवा', 'बगल का हिस्सा दिखाएँ');
  return (
    <>
      {on && (
        <Panel {...rest} className={`side ${className}`} id="side" aria-label={label}>
          {children}
        </Panel>
      )}
      <button
        type="button"
        className={on ? 'side-tab' : 'side-tab shut'}
        aria-expanded={on}
        aria-controls={on ? 'side' : undefined}
        title={say}
        onClick={() => {
          setOn(!on);
          keep.set('dz-side', on ? '0' : '1');
        }}
      >
        {on ? <PanelLeftClose size={20} aria-hidden /> : <PanelLeftOpen size={20} aria-hidden />}
        <span className={on ? 'sr' : ''}>{on ? say : label || say}</span>
      </button>
    </>
  );
}
