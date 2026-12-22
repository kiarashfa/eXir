import { test } from 'node:test';
import assert from 'node:assert/strict';

import { checkNotice, wikipediaPages, type Facts, type Photo } from './notice.ts';

const photo = (kind: string, source: string, license: string, credit = ''): Photo => ({
  kind,
  source,
  license,
  credit,
});

const facts: Facts = {
  photos: [
    photo('drink', 'Wikimedia Commons', 'CC BY-SA 4.0'),
    photo('drink', 'Flickr', 'CC BY 2.0'),
    photo('ingredient', 'Wikimedia Commons', 'CC BY-SA 2.0 kr'),
    photo('glassware', 'Wikimedia Commons', 'CC0', 'donated by the Metropolitan Museum of Art'),
    photo('preparation', 'Wikimedia Commons', 'Public domain'),
    photo('ingredient', 'Wikimedia Commons', 'GFDL 1.2'),
  ],
  usda: ['SR Legacy', 'SR Legacy', 'Survey (FNDDS)', 'Branded', 'Foundation'],
  openFoodFacts: 2,
  wikipediaPages: 3,
  sourceLinks: 4,
  standardDrink: { us: 14, uk: 8 },
  fillMl: { eu: 700, us: 750 },
};

const notice = `
| [Wikimedia Commons](https://commons.wikimedia.org/) | photographs | per file |
| [Flickr](https://www.flickr.com) | 1 photographs | CC BY 2.0 (1), as recorded on each image |
| USDA | 5 records kept in \`src/data/composition-sources/\` (2 SR Legacy, 1 Survey (FNDDS), 1 Branded and 1 Foundation) |
| Open Food Facts | composition for 2 branded products no dataset carries |
| Wikipedia | cited (3 distinct Wikipedia pages; 4 cited source links in all) |
| Standard drinks | the denominators (US 14 g and UK 8 g) |
| Standards of fill | (700 ml in the EU, 750 ml in the US) |

There are 6 photographs (2 for drinks, 2 for ingredients, 1 for glassware and 1 for preparations).

| CC BY-SA (4.0: 1, 2.0 Korea: 1) | 2 |
| CC BY (2.0: 1) | 1 |
| CC0 | 1 |
| Public domain | 1 |
| GFDL 1.2 | 1 |

By source: Wikimedia Commons 5, Flickr 1. One glassware photographs (CC0) were donated.
`;

test('a notice that matches the data passes untouched', () => {
  const result = checkNotice(notice, facts);
  assert.deepEqual(result.stale, []);
  assert.deepEqual(result.broken, []);
  assert.equal(result.text, notice);
});

test('a wrong figure is reported, and rewriting changes the figure alone', () => {
  const wrong = notice
    .replace('There are 6 photographs', 'There are 7 photographs')
    .replace('2.0 Korea: 1', '2.0 Korea: 12')
    .replace('One glassware', 'Nine glassware');
  const result = checkNotice(wrong, facts);
  assert.equal(result.stale.length, 3);
  assert.match(result.stale.join('\n'), /the notice says 7, the data says 6/);
  assert.deepEqual(result.broken, []);
  assert.equal(result.text, notice);
});

test('a source the notice does not name fails, and rewriting does not add it', () => {
  const result = checkNotice(notice, {
    ...facts,
    photos: [...facts.photos, photo('drink', 'WordPress Photo Directory', 'CC0')],
  });
  assert.match(result.broken.join('\n'), /"WordPress Photo Directory" is in the data/);
  assert.match(result.broken.join('\n'), /"WordPress Photo Directory" has no row/);
  assert.doesNotMatch(result.text, /WordPress/);
});

test('a licence, or a version of one, that the notice does not name fails', () => {
  for (const licence of ['CC BY-SA 3.0 de', 'CC BY 4.0', 'Unsplash License']) {
    const result = checkNotice(notice, {
      ...facts,
      photos: [...facts.photos, photo('drink', 'Wikimedia Commons', licence)],
    });
    assert.ok(result.broken.length > 0, `${licence} went unnoticed`);
  }
});

test('a record type the notice does not name fails', () => {
  const result = checkNotice(notice, { ...facts, usda: [...facts.usda, 'Experimental'] });
  assert.match(result.broken.join('\n'), /record type "Experimental"/);
});

test('a sentence that has been reworded or removed fails', () => {
  const result = checkNotice(
    notice.replace('There are 6 photographs', 'We hold 6 pictures'),
    facts,
  );
  assert.match(result.broken.join('\n'), /photograph total: the sentence is no longer/);
});

test('one Wikipedia page is one page however it is written', () => {
  const pages = wikipediaPages(
    'see (https://en.wikipedia.org/wiki/Negroni), https://en.wikipedia.org/wiki/Negroni#History ' +
      'and https://en.wikipedia.org/wiki/Cape_Codder_(cocktail). ' +
      'https://en.wikipedia.org/wiki/Cape_Codder_%28cocktail%29',
  );
  assert.equal(new Set(pages).size, 2);
});
