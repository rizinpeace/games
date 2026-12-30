// Meeples (the playing pieces that act as the cast and the avatars) and shared drawings.
export const COLORS = ['#f2452f', '#2b59f0', '#ffb800', '#12a05c', '#ff6fae', '#2fb8f0', '#7a3fc4', '#ff7a1a'];
export const COLOR_NAMES = ['red', 'blue', 'yellow', 'green', 'pink', 'sky', 'purple', 'orange'];
const INK = '#211a3b';
let uid = 0;

const BODY = 'M50 4C63 4 72 13 72 26C72 32 70 36 67 40C82 43 96 48 96 57C96 64 88 66 78 65L73 64C75 74 83 83 87 91C89 96 86 98 81 98L61 98C56 98 55 95 54 91C53 87 52 84 50 84C48 84 47 87 46 91C45 95 44 98 39 98L19 98C14 98 11 96 13 91C17 83 25 74 27 64L22 65C12 66 4 64 4 57C4 48 18 43 33 40C30 36 28 32 28 26C28 13 37 4 50 4Z';

export const HATS = [
  '',
  `<path d="M35 9Q50 15 65 9L51-17Z" fill="#fff"/><path d="M39 2l22-1-4-7-13 0z" fill="${INK}" opacity=".85"/><circle cx="51" cy="-16" r="5" fill="#ffd23e"/>`,
  `<path d="M32 11L29-9L41 0L50-14L59 0L71-9L68 11Q50 17 32 11Z" fill="#ffd23e" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="50" cy="4" r="3" fill="#f2452f"/>`,
  `<g fill="#fff" fill-opacity=".55" stroke="${INK}" stroke-width="3.2"><circle cx="41" cy="25" r="8.5"/><circle cx="59" cy="25" r="8.5"/><path d="M28 22l5 1M72 22l-5 1" fill="none"/></g>`,
  `<path d="M64 6L50-3Q46 6 51 13ZM64 6L78-3Q82 6 77 13Z" fill="#fff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="64" cy="5.5" r="4.2" fill="${INK}"/>`,
  `<path d="M28 24Q28 0 50 0T72 24" fill="none" stroke="${INK}" stroke-width="5"/><rect x="22" y="18" width="10" height="17" rx="5" fill="#fff" stroke="${INK}" stroke-width="2.5"/><rect x="68" y="18" width="10" height="17" rx="5" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`,
  `<path d="M29 13Q31-6 50-6T71 13Z" fill="${INK}"/><path d="M58 13Q80 8 88 14Q84 19 60 16Z" fill="${INK}"/><circle cx="50" cy="-6" r="3" fill="#fff"/>`,
  `<path d="M50 6V-6" stroke="${INK}" stroke-width="3"/><g fill="#fff"><circle cx="50" cy="-15" r="5"/><circle cx="42" cy="-9" r="5"/><circle cx="58" cy="-9" r="5"/><circle cx="45" cy="-2" r="5"/><circle cx="55" cy="-2" r="5"/></g><circle cx="50" cy="-8" r="4" fill="#ffd23e"/>`,
];

const MOUTH = {
  happy: '<path d="M43 32Q50 40 57 32" fill="none" stroke-width="3" stroke-linecap="round"/>',
  wow: '<ellipse cx="50" cy="35" rx="4" ry="4.5" stroke="none" fill="#211a3b"/>',
  sad: '<path d="M44 36Q50 30 56 36" fill="none" stroke-width="3" stroke-linecap="round"/>',
  joy: '<path d="M42 31H58Q57 41 50 41T42 31Z" fill="#fff" stroke-width="2.5" stroke-linejoin="round"/>',
};
// Inner SVG, for placing a meeple inside a bigger drawing.
export function meepleG({ color = 0, hat = 0, mood = 'happy' } = {}) {
  const id = 'm' + ++uid, c = typeof color === 'number' ? COLORS[color % 8] : color;
  return `<clipPath id="${id}"><path d="${BODY}"/></clipPath><path d="${BODY}" fill="${c}"/>`
    + `<g clip-path="url(#${id})"><path d="M62-5C74 20 60 38 74 46C84 50 66 62 70 100H110V-5Z" fill="${INK}" opacity=".17"/><path d="M38 5Q28 14 31 30" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/></g>`
    + `<g class="eyes" fill="${INK}"><ellipse cx="42" cy="24" rx="3.6" ry="4.8"/><ellipse cx="58" cy="24" rx="3.6" ry="4.8"/><g fill="#fff"><circle cx="43.3" cy="22" r="1.4"/><circle cx="59.3" cy="22" r="1.4"/></g></g>`
    + `<g stroke="${INK}">${MOUTH[mood] || MOUTH.happy}</g>${HATS[hat % 8]}`;
}
export const meeple = (o = {}) => `<svg class="meeple ${o.cls || ''}" viewBox="0 -22 100 122" aria-hidden="true">${meepleG(o)}</svg>`;

export const ICON = {
  home: '<path d="M4 11L12 4l8 7v9h-6v-6h-4v6H4z"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8q3 4 0 8M18.5 5.5q5 6.5 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  help: '<path d="M8.5 9Q8.5 5 12 5t3.5 3.5Q15.5 11 12 12.5V14.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><circle cx="12" cy="19" r="1.8"/>',
  full: '<path d="M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  x: '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  check: '<path d="M5 13l5 5 9-11" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
  undo: '<path d="M5 10h9a5 5 0 010 10H9M5 10l5-5M5 10l5 5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  bin: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  star: '<path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z"/>',
  heart: '<path d="M12 21C4 15 2 11.5 2 8a5 5 0 0110-1.5A5 5 0 0122 8c0 3.5-2 7-10 13z"/>',
  moon: '<path d="M16.5 2.5A10 10 0 1021.5 16 8.5 8.5 0 0116.5 2.5z"/>',
  bolt: '<path d="M14 1.5L4 14h6.5L9 22.5 20 9.5h-7z"/>',
};
export const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICON[n]}</svg>`;
