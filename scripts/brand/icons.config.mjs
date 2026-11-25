/**
 * eXir's icon settings: what `icons.mjs` draws. Everything site-specific lives
 * here; the layout it is poured into is `icons.mjs`.
 *
 * Colours are the dark theme's tokens from `src/styles/global.css` (the site's
 * default), copied as hex because the icons are rendered outside the browser.
 * Re-run `npm run brand:icons` after changing any of them.
 */
const fontsource = (pkg, file) => `node_modules/@fontsource/${pkg}/files/${file}`;

export default {
  name: 'eXir',

  iconTheme: 'dark',
  colors: {
    background: '#10141b',
  },

  fonts: {
    display: {
      family: 'Bodoni Moda',
      weight: 400,
      tracking: -1,
      files: [
        {
          path: fontsource('bodoni-moda', 'bodoni-moda-latin-400-italic.woff'),
          weight: 400,
          style: 'italic',
        },
        { path: fontsource('bodoni-moda', 'bodoni-moda-latin-600-normal.woff'), weight: 600 },
      ],
    },
    body: {
      family: 'Archivo',
      files: [
        { path: fontsource('archivo', 'archivo-latin-400-normal.woff'), weight: 400 },
        { path: fontsource('archivo', 'archivo-latin-600-normal.woff'), weight: 600 },
      ],
    },
  },

  // Plain colours and a mask; the cut-outs take the icon's ground, as they
  // take the browser chrome's in a tab.
  mark: (svg) => svg,
};
