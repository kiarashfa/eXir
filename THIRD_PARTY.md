# Third-party material

eXir includes or relies on the third-party material listed here. Each item stays under its own license, and the KFA Source-Available License does not apply to it.

## Software

Software that is delivered to visitors, either as script or as the generated stylesheet.

| Name | Used for | License |
| --- | --- | --- |
| [Astro](https://astro.build) | static site framework and the client runtime that loads interactive components | MIT |
| [Svelte](https://svelte.dev) | interactive components (my bar and plan) | MIT |
| [@astrojs/svelte](https://docs.astro.build/en/guides/integrations-guide/svelte/) | Svelte integration and client-side loading of those components | MIT |
| [Nanostores](https://github.com/nanostores/nanostores) | small shared state in the browser (units, shelf, plan, display settings) | MIT |
| [Pagefind](https://github.com/Pagefind/pagefind) | site search (the index is built at publish time and the search script runs in the browser) | MIT |
| [Tailwind CSS](https://tailwindcss.com) | generates the site stylesheet, whose notice is kept in the built CSS | MIT |

## Fonts

| Font | License | Source |
| --- | --- | --- |
| Bodoni Moda (display; variable, normal 400 to 700, italic 400 to 600; latin and latin-ext subsets) | SIL OFL 1.1 | Google Fonts, fetched once by `scripts/data/fonts.ts` and self-hosted in `src/assets/fonts/`. Copyright 2020 The Bodoni Moda Project Authors (https://github.com/indestructible-type/Bodoni) |
| Archivo (body and interface; variable, 400 to 600; latin and latin-ext subsets) | SIL OFL 1.1 | Google Fonts, fetched once by `scripts/data/fonts.ts` and self-hosted in `src/assets/fonts/`. Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo) |
| IBM Plex Mono (measurements; 400, 500, 600; latin and latin-ext subsets) | SIL OFL 1.1 | Google Fonts, fetched once by `scripts/data/fonts.ts` and self-hosted in `src/assets/fonts/`. Copyright 2017 IBM Corp. All rights reserved. |

The Fontsource packages `@fontsource/bodoni-moda` and `@fontsource/archivo` are used to draw the social preview card (`public/og-image.jpg`) at build time. Their license text is kept in `scripts/brand/fonts/FONT-LICENSES.txt`.

## Data and services

| Name | Used for | Terms |
| --- | --- | --- |
| [Wikimedia Commons](https://commons.wikimedia.org/) | photographs, credited per file | the license recorded for each file (see Media) |
| [Flickr](https://www.flickr.com) | 27 photographs | CC BY 2.0 (19) and CC BY-SA 2.0 (8), as recorded on each image |
| [Openverse](https://openverse.org/) | finding photographs that Wikimedia Commons does not have; each license is confirmed on the photograph's own page | the license recorded for each file (see Media) |
| [USDA FoodData Central](https://fdc.nal.usda.gov/) | composition of spirits by proof, wine, beer, juices, dairy, sugars, syrups, brewed coffee and tea, and other ingredients: 152 records kept in `src/data/composition-sources/` (131 SR Legacy, 15 Survey (FNDDS), 5 Branded and 1 Foundation) | public domain (work of the United States federal government) |
| [Open Food Facts](https://world.openfoodfacts.org/) | composition for 7 branded products no dataset carries (kept in `src/data/composition-sources/`) | database contents under the Open Database License (ODbL): attribution and share-alike |
| Producers' published figures | alcohol content and sugar for proprietary products, where the producer publishes them and no dataset carries the product | cited as published on the ingredient's own page; the site computes from them and never reproduces a producer's arithmetic |
| Retailers' product listings, drinks guides (Difford's Guide, VinePair), Wikipedia, published research, food-composition references and standard ethanol-water tables | composition where no dataset or producer covers a product | cited as published on the ingredient's own page |
| [Wikidata](https://www.wikidata.org/) | producer, country of origin and founding year for brands, and catalogue cross-checks (as stated on the site's sources page) | CC0 |
| Liquid Intelligence: The Art and Science of the Perfect Cocktail (Dave Arnold, W. W. Norton & Company, 2014) | the closed-form stirred-dilution model from which final volumes and ABV on the site descend | applied, not reproduced: the formula is used and the text is not copied |
| [Golden Cup Standard](https://sca.coffee/) (Specialty Coffee Association) | the coffee brewing ratio band (grams of coffee per litre, with tolerance) a brewed drink's own ratio is shown against | cited; published by the Specialty Coffee Association |
| [What Is A Standard Drink?](https://www.niaaa.nih.gov/alcohols-effects-health/what-standard-drink) (NIAAA, US National Institutes of Health) and [Alcohol units](https://www.nhs.uk/live-well/alcohol-advice/calculating-alcohol-units/) (NHS, United Kingdom) | the two standard-drink denominators (US 14 g and UK 8 g) | public health guidance, cited per denominator |
| [FDA Daily Value on the Nutrition and Supplement Facts Labels](https://www.fda.gov/food/nutrition-facts-label/daily-value-nutrition-and-supplement-facts-labels) | reference amounts any share of a daily value is stated against | public domain (work of the United States federal government) |
| [Directive 2007/45/EC](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32007L0045) and [27 CFR 5.203](https://www.ecfr.gov/current/title-27/chapter-I/subchapter-A/part-5/subpart-I/section-5.203) | standards of fill (700 ml in the EU, 750 ml in the US), the bottle sizes the party planner divides by | legislation and federal regulation |
| Wikipedia and other web sources | cited on each drink, ingredient and technique page under its sources (262 distinct Wikipedia pages; 710 cited source links in all) | cited, not reproduced |
| Google Analytics (loaded from `www.googletagmanager.com`) | page-view statistics in the published site only, and only after the visitor accepts analytics in the cookie bar; the page address is sent without query string or fragment | Google's terms apply |

The site makes no other runtime call to a third party. Everything else it fetches comes from its own origin.

## Media

Every photograph is credited in `src/data/image-attributions.json` (file, author, license, source page and the treatment applied) and carries its own credit in the popover behind the "i" on the image. The site's "Sources and licences" page (`/attributions/`) states the terms that apply to each source as a whole and shows the count of images per license. There are 501 photographs (245 for drinks, 228 for ingredients, 19 for glassware and 9 for preparations). None is generated.

Every photograph was cropped, white-balanced, graded and re-encoded to WebP by eXir. That makes each an adaptation: a share-alike file is offered on the same terms, and the change is named in its credit.

| License | Count |
| --- | --- |
| CC BY-SA (4.0: 141, 3.0: 71, 2.0: 44, 2.5: 8, 2.0 Korea: 4, 3.0 Germany: 1) | 269 |
| CC BY (2.0: 81, 4.0: 22, 3.0: 20, 2.5: 4, 2.0 France: 1) | 128 |
| CC0 | 62 |
| Public domain | 37 |
| GFDL 1.2 | 5 |

By source: Wikimedia Commons 474, Flickr 27. Five glassware photographs (CC0) were donated to Wikimedia Commons by the Metropolitan Museum of Art under its Open Access policy; their credit says so.

Brand names appear nominatively, to identify a product. No brand endorses or is affiliated with the site, and none is ranked or reviewed.

The PayPal and Buy Me a Coffee marks (`src/assets/paypal.svg` and `src/assets/buy-me-a-coffee.svg`) appear on the About page to identify the donation links. They are the trademarks of their owners and are not covered by the KFA Source-Available License.

## License texts

<details>
<summary>MIT License</summary>

```
Astro, @astrojs/svelte: Copyright (c) 2021 Fred K. Schott
  (Astro also carries parts that originate from the SvelteKit and Vite
  projects, under the same MIT terms: Copyright (c) 2020 SvelteKit contributors;
  Copyright (c) 2019-present, Yuxi (Evan) You and Vite contributors)
Svelte: Copyright (c) 2016-2025 Svelte Contributors
Nanostores: Copyright 2020 Andrey Sitnik <andrey@sitnik.es>
Pagefind: Copyright (c) Pagefind
Tailwind CSS: Copyright (c) Tailwind Labs, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

</details>

<details>
<summary>SIL Open Font License 1.1</summary>

```
Bodoni Moda: Copyright 2020 The Bodoni Moda Project Authors (https://github.com/indestructible-type/Bodoni)
Archivo: Copyright 2020 The Archivo Project Authors (https://github.com/Omnibus-Type/Archivo)
IBM Plex Mono: Copyright 2017 IBM Corp. All rights reserved.

-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```

</details>
