// What the app tells you back: a line while the server works, and a short message when something is done.
// A message about a change that can be taken back always carries an Undo button.
import { useEffect, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { useLang } from './lib/lang.jsx';
import { useLeave } from './leave.js';
import { Btn } from './ui.jsx';

/** toast({ en, mr, hi }, { undo: async () => {} }) */
export const toast = (text, more = {}) => dispatchEvent(new CustomEvent('dz-toast', { detail: { text, ...more } }));

export function Toasts() {
  const { t, p } = useLang(),
    [list, set] = useState([]);
  useEffect(() => {
    const add = (e) => {
      const x = { ...e.detail, id: Math.random() };
      dispatchEvent(new CustomEvent('dz-panu', { detail: 'hops' })); // Panu is glad when something is done
      set((L) => [...L.slice(-2), x]);
      setTimeout(() => set((L) => L.filter((y) => y.id !== x.id)), x.undo ? 9000 : 4500);
    };
    addEventListener('dz-toast', add);
    return () => removeEventListener('dz-toast', add);
  }, []);
  const drop = (id) => set((L) => L.filter((y) => y.id !== id));
  return (
    <div className="toasts" role="status">
      {list.map((x) => (
        <Toast key={x.id}>
          <Check size={19} strokeWidth={3} aria-hidden />
          <span>{p(x.text)}</span>
          {x.undo && (
            <Btn
              kind="small undo"
              Icon={RotateCcw}
              onClick={async () => {
                drop(x.id);
                try {
                  await x.undo();
                  toast({ en: 'Taken back.', mr: 'मागे घेतले.', hi: 'वापस ले लिया।' });
                } catch {
                  toast({ en: 'Could not take it back.', mr: 'मागे घेता आले नाही.', hi: 'वापस नहीं लिया जा सका।' });
                }
              }}
            >
              {t('Undo', 'मागे घ्या', 'वापस लें')}
            </Btn>
          )}
          <button type="button" className="icon" onClick={() => drop(x.id)} aria-label={t('Close', 'बंद करा')}>
            <X size={17} />
          </button>
        </Toast>
      ))}
    </div>
  );
}

function Toast({ children }) {
  return <div ref={useLeave('drop')}>{children}</div>;
}

/** A thin line under the menu while the server is answering. Quick answers do not flash it. */
export function BusyLine() {
  const [on, set] = useState(false);
  useEffect(() => {
    let n = 0,
      wait = 0;
    const f = (e) => {
      n = Math.max(0, n + e.detail);
      clearTimeout(wait);
      wait = setTimeout(() => set(n > 0), n > 0 ? 180 : 80);
    };
    addEventListener('dz-busy', f);
    return () => {
      clearTimeout(wait);
      removeEventListener('dz-busy', f);
    };
  }, []);
  return <div className={`busyline${on ? ' on' : ''}`} aria-hidden="true" />;
}
