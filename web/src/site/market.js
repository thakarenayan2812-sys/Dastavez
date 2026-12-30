// The numbers of the Business case page, in lakh rupees. The page works every other figure out from these.
export const DISTRICTS = { tam: 784, sam: 323, som: 12 };
export const LICENCE = 8; // proposed, for one district and one year
export const SETUP = 2; // proposed, for one district, once
export const RANGE = [2, 20]; // the calculator

/** Districts per state where flooding was recorded between 1986 and 2022 (Central Water Commission). */
export const STATES = [
  ['up', 75],
  ['mp', 53],
  ['br', 38],
  ['mh', 36],
  ['rj', 28],
  ['cg', 28],
  ['jh', 24],
  ['hr', 16],
  ['uk', 13],
  ['hp', 12],
];
/** Paying districts at the end of each year. */
export const YEARS = [0, 4, 12];

/** A new district pays the setup once. Every district pays the licence each year. */
export const plan = () =>
  YEARS.map((n, i) => {
    const setup = (n - (YEARS[i - 1] ?? 0)) * SETUP,
      licence = n * LICENCE;
    return { n, setup, licence, total: setup + licence };
  });

const LAKH = { en: 'lakh', mr: 'लाख', hi: 'लाख' },
  CRORE = { en: 'crore', mr: 'कोटी', hi: 'करोड़' };
/** 100 lakh = 1 crore. */
export function rupees(lakh, lang = 'en') {
  if (!lakh) return '₹0';
  const big = lakh >= 100;
  return `₹${(big ? lakh / 100 : lakh).toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${(big ? CRORE : LAKH)[lang]}`;
}
/** The same amount in every language, for a table. */
export const amount = (lakh) => ({ en: rupees(lakh, 'en'), mr: rupees(lakh, 'mr'), hi: rupees(lakh, 'hi') });
