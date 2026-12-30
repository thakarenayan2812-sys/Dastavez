// Runs before the first paint, so a dark page never flashes white.
try {
  if (localStorage.getItem('dz-theme') === 'dark') document.documentElement.dataset.theme = 'dark';
} catch (e) {
  /* private window */
}
