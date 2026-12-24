// Drawn for the main menu. Fixed cap height, optical spacing and wedge serifs.
// Inline outlines keep the same silhouette on file:// and on a fresh machine.
const letters = [
  // W I L D
  [
    0,
    'M0 0H28V3L22 6 33 69 42 23 39 6 34 3V0H60V3L55 6 66 68 78 6 71 3V0H92V3L86 7 66 101H57L46 45 34 101H25L6 6 0 3Z',
  ],
  [104, 'M0 0H29V3L22 6V94L29 97V100H0V97L7 94V6L0 3Z'],
  [148, 'M0 0H29V3L22 6V93H39L48 72H52L50 100H0V97L7 94V6L0 3Z'],
  [215, 'M0 0H27C50 0 61 16 61 49S50 100 27 100H0V97L7 94V6L0 3ZM22 7V93H26C40 93 45 80 45 50S40 7 26 7Z'],
  // R E M A I N S
  [
    325,
    'M0 0H31Q57 0 57 25Q57 45 40 50L59 94 65 98V100H45L26 54H22V94L29 97V100H0V97L7 94V6L0 3ZM22 7V47H26Q42 47 42 26Q42 7 28 7Z',
  ],
  [402, 'M0 0H50L51 24H47L40 7H22V44H35L39 34H42V62H39L35 51H22V93H41L50 73H53L51 100H0V97L7 94V6L0 3Z'],
  [
    470,
    'M0 0H23L42 70 60 0H82V3L76 6V94L82 97V100H55V97L61 94V25L40 101H34L14 25V94L21 97V100H0V97L6 94V6L0 3Z',
  ],
  [564, 'M0 100V97L6 94 30 0 39 -1 62 94 68 97V100H40V97L46 94 41 71H20L15 94 22 97V100ZM22 63H39L31 26Z'],
  [644, 'M0 0H29V3L22 6V94L29 97V100H0V97L7 94V6L0 3Z'],
  [688, 'M0 0H21L51 66V6L44 3V0H66V3L59 6V101H51L15 23V94L22 97V100H0V97L7 94V6L0 3Z'],
  [
    770,
    'M47 2L48 25H44C41 12 36 6 27 6Q14 6 14 20C14 39 52 46 52 72C52 89 42 101 25 101C16 101 8 99 2 96L0 70H5C8 86 15 94 25 94Q39 94 39 78C39 58 2 52 2 24Q2 -1 27 -1C33 -1 38 1 42 3L45 0Z',
  ],
] as const

// A small repeatable pattern of fine pinholes and tapered scratches. It is
// static, never uses the world's random generator and has no filter animation.
function wear() {
  let state = 411
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
  let marks = ''
  for (let i = 0; i < 510; i++) {
    const x = Math.floor(random() * 191),
      y = Math.floor(random() * 107)
    const width = i % 17 === 0 ? 9 : 1 + Math.floor(random() * 3)
    marks += `M${x} ${y}l${width} -1 -1 ${i % 5 ? 1 : 2}Z`
  }
  return marks
}
export const wordmark = `<h1 lang="en"><span>WILD REMAINS</span>
<svg class="capitals" viewBox="-1 -3 825 107" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="bone" x2="0" y2="1">
      <stop stop-color="#fff9e8"/><stop offset=".53" stop-color="#f6efd9"/><stop offset="1" stop-color="#e6d3ac"/>
    </linearGradient>
    <pattern id="flecks" width="191" height="107" patternUnits="userSpaceOnUse">
      <rect width="191" height="107" fill="white"/>
      <path d="${wear()}" fill="#252525"/>
      <path d="M2 71L26 65 18 69ZM68 7L80 2 76 6ZM105 102L123 97 113 101ZM127 32L140 28 136 31ZM153 56L177 48 174 51Z" fill="#4a4a4a"/>
    </pattern>
    <mask id="worn"><rect x="-2" y="-4" width="830" height="110" fill="url(#flecks)"/></mask>
  </defs>
  <g mask="url(#worn)" fill="url(#bone)" fill-rule="evenodd">
    ${letters.map(([x, d]) => '<path transform="translate(' + x + ')" d="' + d + '"/>').join('')}
  </g>
</svg></h1>`
