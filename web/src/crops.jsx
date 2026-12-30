// Ten small crop pictures, drawn for this app, so nobody has to read the crop name.
const G = '#4C8B45',
  D = '#2B5E33',
  Y = '#EFA823',
  C = '#C4713F',
  P = '#8C5A86',
  W = '#F7F8FD';
const leaf = (d) => <path d={d} fill={G} />;
const ART = {
  soybean: (
    <>
      <path d="M24 45V14" stroke={D} strokeWidth="2.6" fill="none" />
      {leaf('M24 20C14 20 9 14 9 7C18 7 24 12 24 20Z')}
      {leaf('M24 16C33 16 38 10 38 4C30 4 24 8 24 16Z')}
      <path d="M25 24Q37 24 39 38Q27 38 25 24Z" fill={Y} />
      <path d="M23 28Q11 28 9 41Q21 41 23 28Z" fill={Y} />
      <g fill={C}>
        <circle cx="30" cy="29" r="1.8" />
        <circle cx="34" cy="33.5" r="1.8" />
        <circle cx="18" cy="33" r="1.8" />
        <circle cx="14" cy="37" r="1.8" />
      </g>
    </>
  ),
  sugarcane: (
    <>
      <path d="M17 46V13M25 46V9M33 46V15" stroke={G} strokeWidth="5" />
      <path
        d="M14.5 22h5M14.5 32h5M22.500 18h5M22.500 28h5M22.500 38h5M30.500 25h5M30.500 35h5"
        stroke={W}
        strokeWidth="1.8"
      />
      {leaf('M17 14C12 12 7 7 5 2C12 3 16 7 17 14Z')}
      {leaf('M25 11C25 6 29 2 36 1C34 7 31 10 25 11Z')}
      {leaf('M33 16C37 11 41 10 46 11C43 16 39 18 33 16Z')}
    </>
  ),
  maize: (
    <>
      <path d="M24 5C32 8 33 25 30 38H18C15 25 16 8 24 5Z" fill={Y} />
      <path d="M20 14h8M18.500 20h11M18 26h12M18.500 32h11M24 7V38" stroke={C} strokeWidth="1.2" />
      {leaf('M24 46C12 44 9 30 12 18C18 24 23 33 24 46Z')}
      {leaf('M24 46C36 44 39 30 36 18C30 24 25 33 24 46Z')}
    </>
  ),
  tur: (
    <>
      <path d="M24 46V8" stroke={D} strokeWidth="2.600" />
      {leaf('M24 16C17 16 12 11 11 5C18 5 24 9 24 16Z')}
      {leaf('M24 14C31 14 36 9 37 3C30 3 24 7 24 14Z')}
      <path d="M24 22L40 20M24 30L9 27M24 36L39 35" stroke={G} strokeWidth="5.500" strokeLinecap="round" />
      <g fill={W}>
        <circle cx="30" cy="21.300" r="1.300" />
        <circle cx="35" cy="20.700" r="1.300" />
        <circle cx="18" cy="28.800" r="1.300" />
        <circle cx="13" cy="27.900" r="1.300" />
      </g>
    </>
  ),
  cotton: (
    <>
      <path d="M24 46V28" stroke={C} strokeWidth="3" />
      {leaf('M24 40C15 41 10 37 8 31C16 30 22 33 24 40Z')}
      <g fill="#fff" stroke="#CBD0C6" strokeWidth="1.200">
        <circle cx="17" cy="19" r="8" />
        <circle cx="31" cy="19" r="8" />
        <circle cx="24" cy="12" r="8" />
        <circle cx="24" cy="23" r="7" />
      </g>
      <path d="M16 28L24 33L32 28L24 26Z" fill={C} />
    </>
  ),
  onion: (
    <>
      <path d="M24 18C36 20 40 28 38 35C36 42 30 44 24 44S12 42 10 35C8 28 12 20 24 18Z" fill={P} />
      <path d="M24 19C18 26 18 36 22 43M24 19C30 26 30 36 26 43" stroke={W} strokeWidth="1.400" fill="none" />
      <path
        d="M22 19C21 12 17 8 14 4M24 18V3M26 19C27 12 31 8 34 5"
        stroke={G}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </>
  ),
  jowar: (
    <>
      <path d="M24 46V20" stroke={D} strokeWidth="2.800" />
      {leaf('M24 38C32 37 38 32 41 25C32 25 25 30 24 38Z')}
      {leaf('M24 42C16 41 10 36 7 29C16 29 23 34 24 42Z')}
      <g fill={C}>
        {[
          [24, 5],
          [20, 9],
          [28, 9],
          [17, 14],
          [24, 12],
          [31, 14],
          [19, 19],
          [29, 19],
          [24, 20],
        ].map(([x, y]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r="3.300" />
        ))}
      </g>
    </>
  ),
  bajra: (
    <>
      <path d="M24 46V28" stroke={D} strokeWidth="2.800" />
      <rect x="18.500" y="3" width="11" height="28" rx="5.500" fill="#8A9A5B" />
      <path d="M20 8l8 3M20 13l8 3M20 18l8 3M20 23l8 3" stroke={Y} strokeWidth="1.600" />
      {leaf('M24 42C32 41 38 36 41 29C32 29 25 34 24 42Z')}
      {leaf('M24 45C16 44 10 39 7 32C16 32 23 37 24 45Z')}
    </>
  ),
  vegetables: (
    <>
      <path d="M33 20C40 22 41 31 36 36C32 41 25 44 21 41C16 37 20 30 24 26C27 22 29 19 33 20Z" fill={P} />
      <path d="M29 21C31 16 36 14 40 16C40 20 38 23 34 23Z" fill={G} />
      <circle cx="14" cy="28" r="8" fill="#C44A33" />
      <path d="M14 21l-3-4M14 21l3-4M14 21v-5" stroke={G} strokeWidth="2.200" />
    </>
  ),
  other: (
    <>
      <path d="M24 44V22" stroke={D} strokeWidth="3" />
      {leaf('M24 30C12 30 8 22 8 14C18 14 24 20 24 30Z')}
      {leaf('M24 24C36 24 40 15 40 8C30 8 24 14 24 24Z')}
      <path d="M9 45H39" stroke={C} strokeWidth="3" />
    </>
  ),
};
export const CROPS = {
  soybean: ['Soybean', 'सोयाबीन'],
  sugarcane: ['Sugarcane', 'ऊस'],
  maize: ['Maize', 'मका'],
  tur: ['Tur', 'तूर'],
  cotton: ['Cotton', 'कापूस'],
  onion: ['Onion', 'कांदा'],
  jowar: ['Jowar', 'ज्वारी'],
  bajra: ['Bajra', 'बाजरी'],
  vegetables: ['Vegetables', 'भाजीपाला'],
  other: ['Other', 'इतर'],
};
export const CropArt = ({ id, size = 48 }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
    {ART[id] || ART.other}
  </svg>
);
