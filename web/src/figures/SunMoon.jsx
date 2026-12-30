// The sun in the light theme, the moon in the dark one. Whichever belongs to the sky rises when it is first seen, and
// when the theme changes one sets while the other comes up. `--low` in the style sheets says how far down the horizon is.
import Figure from './Figure.jsx';
import moon from './moon.js';
import sun from './sun.js';

export default function SunMoon({ className = '', style }) {
  return (
    <div className={`sunmoon${className && ` ${className}`}`} style={style} aria-hidden="true">
      <Figure of={sun} enter="dawn" className="by-day" style={{ '--spin': '70s' }} />
      <Figure of={moon} enter="dawn" className="by-night" />
    </div>
  );
}
