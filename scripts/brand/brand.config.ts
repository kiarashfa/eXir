import type { BrandConfig } from './brand.ts';

/**
 * Social card of eXir: the one image used for link previews and for the GitHub social preview.
 * Edit the values below and run `npm run brand`; the layout itself is in brand.ts.
 * Paths are relative to the folder that holds `public/`.
 */
export default {
  name: 'eXir',
  // The wordmark as HTML. The families are the ones listed in `fonts`; an accent letter is a coloured span.
  wordmark: `<span style="font-family:Bodoni;font-style:italic;font-weight:400">e</span><span style="font-family:Bodoni;font-weight:600;color:#e9a63f">X</span><span style="font-family:Bodoni;font-style:italic;font-weight:400">ir</span>`,
  wordmarkSize: 150,
  // One short creative line, specific to this project.
  line: 'Every pour, worked out.',
  background: '#10141b',
  // Accent: rules, diamonds, first glow and most lights. Secondary: second glow and some lights.
  primary: '#e9a63f',
  secondary: '#8ecfab',
  // The icon tile shown on the card.
  icon: 'public/icon-512.png',
  bodyFont: 'Archivo',
  fonts: [
    {
      family: 'Bodoni',
      file: 'scripts/brand/fonts/bodoni-moda-400-italic.woff',
      weight: 400,
      style: 'italic',
    },
    { family: 'Bodoni', file: 'scripts/brand/fonts/bodoni-moda-600-normal.woff', weight: 600 },
    { family: 'Archivo', file: 'scripts/brand/fonts/archivo-400-normal.woff', weight: 400 },
  ],
  output: 'public/og-image.jpg',
} satisfies BrandConfig;
