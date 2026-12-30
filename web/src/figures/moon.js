// The moon of the dark theme, drawn for this project in the size of the sun.
const box = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 229 228" width="229" height="228">${body}</svg>`;
const whole = { x: 0, y: 0, w: 229, h: 228, at: [50, 50] };
export default {
  w: 229,
  h: 228,
  parts: [
    {
      ...whole,
      how: 'breathe',
      svg: box(
        '<g fill="#c3e4e6"><circle cx="114.5" cy="114" r="108" opacity=".06"/><circle cx="114.5" cy="114" r="91" opacity=".08"/></g>',
      ),
    },
    {
      ...whole,
      svg: box(
        '<circle cx="114.5" cy="114" r="70" fill="#f3ead9"/><path d="M151 54.5a70 70 0 1 1-96 96a78 78 0 0 0 96-96Z" fill="#d5dfda"/><g fill="#c9d8d5"><circle cx="92" cy="88" r="13"/><circle cx="126" cy="76" r="7"/><circle cx="84" cy="124" r="7.5"/><circle cx="116" cy="112" r="5"/></g><g fill="#b3cac9"><circle cx="138" cy="140" r="15"/><circle cx="108" cy="158" r="7"/><circle cx="162" cy="112" r="6"/></g>',
      ),
    },
  ],
};
