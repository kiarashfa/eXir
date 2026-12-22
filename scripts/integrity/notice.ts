/**
 * The third-party notice states counts, and a count typed once goes stale the
 * next time a photograph or a reference is added. This recounts every one of
 * them from the content data and fails on any difference.
 *
 *   node scripts/integrity/notice.ts            check
 *   node scripts/integrity/notice.ts --write    rewrite the figures, nothing else
 *
 * It also fails on a photograph source or licence the notice does not name, and
 * on a sentence it can no longer find, because either one means the notice has
 * moved on without this check. `--write` never adds a name or a sentence: those
 * are statements a person has to make.
 */

import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';

export interface Photo {
  kind: string;
  source: string;
  license: string;
  credit: string;
}

export interface Facts {
  photos: Photo[];
  /** `dataType` of every kept USDA record. */
  usda: string[];
  /** Kept Open Food Facts records. */
  openFoodFacts: number;
  wikipediaPages: number;
  sourceLinks: number;
  /** Grams of alcohol in one standard drink, by denominator id. */
  standardDrink: { us: number; uk: number };
  fillMl: { eu: number; us: number };
}

export interface Result {
  /** Figures that differ. `--write` fixes these. */
  stale: string[];
  /** What only an edit to the sentence can fix. */
  broken: string[];
  /** The notice with every figure recounted. */
  text: string;
}

const NUMBER_WORDS = [
  'No',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
];

const USDA_TYPES = ['SR Legacy', 'Survey (FNDDS)', 'Branded', 'Foundation'];
const KINDS = ['drink', 'ingredient', 'glassware', 'preparation'];
/** Jurisdiction codes, as the licence table spells them. */
const PORTS: Record<string, string> = { kr: 'Korea', fr: 'France', de: 'Germany' };

const count = <T>(items: T[], test: (item: T) => boolean): number => items.filter(test).length;

export function checkNotice(notice: string, facts: Facts): Result {
  const stale: string[] = [];
  const broken: string[] = [];
  const edits: Array<{ from: number; to: number; value: string }> = [];

  const figure = (what: string, at: [number, number], value: string | number): void => {
    const [from, to] = at;
    const stated = notice.slice(from, to);
    if (stated === String(value)) return;
    stale.push(`${what}: the notice says ${stated}, the data says ${value}`);
    edits.push({ from, to, value: String(value) });
  };

  /** A sentence that must be there, with one capture group per variable part. */
  const sentence = (what: string, pattern: RegExp): Array<[number, number]> | null => {
    const match = new RegExp(pattern.source, 'd').exec(notice);
    if (!match?.indices) {
      broken.push(`${what}: the sentence is no longer in the notice as this check reads it`);
      return null;
    }
    return match.indices.slice(1) as Array<[number, number]>;
  };

  const figures = (what: string, pattern: RegExp, values: Array<string | number>): void => {
    sentence(what, pattern)?.forEach((at, i) => figure(what, at, values[i] ?? 0));
  };

  /**
   * A list of named counts inside a sentence. Every name the data holds has to
   * be in the list, and every name in the list is recounted.
   */
  const list = (
    what: string,
    at: [number, number],
    item: RegExp,
    counts: Map<string, number>,
  ): void => {
    const body = notice.slice(...at);
    const named = new Set<string>();
    for (const match of body.matchAll(new RegExp(item.source, 'gd'))) {
      const [name, number] = [match[1] ?? '', match.indices?.[2]];
      if (!number) continue;
      named.add(name);
      figure(`${what}, ${name}`, [at[0] + number[0], at[0] + number[1]], counts.get(name) ?? 0);
    }
    for (const name of counts.keys()) {
      if (!named.has(name)) broken.push(`${what}: "${name}" is in the data and not named here`);
    }
  };

  const tally = <T>(items: T[], key: (item: T) => string): Map<string, number> => {
    const out = new Map<string, number>();
    for (const item of items) out.set(key(item), (out.get(key(item)) ?? 0) + 1);
    return out;
  };

  const { photos } = facts;

  // --- Data and services --------------------------------------------------

  const flickr = photos.filter((p) => p.source === 'Flickr');
  const flickrRow = sentence(
    'Flickr row',
    /\| \[Flickr\]\([^)]*\) \| (\d+) photographs \| ([^|]*), as recorded on each image \|/,
  );
  if (flickrRow) {
    figure('Flickr photographs', flickrRow[0]!, flickr.length);
    list(
      'Flickr row',
      flickrRow[1]!,
      /((?:CC0(?: 1\.0)?|CC BY(?:-SA)?(?: \d\.\d)?|Public domain)) \((\d+)\)/,
      tally(flickr, (p) => p.license),
    );
  }

  const usdaType = (name: string): number => count(facts.usda, (t) => t === name);
  figures(
    'USDA row',
    /(\d+) records kept in `src\/data\/composition-sources\/` \((\d+) SR Legacy, (\d+) Survey \(FNDDS\), (\d+) Branded and (\d+) Foundation\)/,
    [facts.usda.length, ...USDA_TYPES.map(usdaType)],
  );
  for (const type of new Set(facts.usda)) {
    if (!USDA_TYPES.includes(type))
      broken.push(`USDA row: record type "${type}" is in the data and not named here`);
  }

  figures('Open Food Facts row', /composition for (\d+) branded products no dataset carries/, [
    facts.openFoodFacts,
  ]);
  figures('Wikipedia row', /\((\d+) distinct Wikipedia pages; (\d+) cited source links in all\)/, [
    facts.wikipediaPages,
    facts.sourceLinks,
  ]);
  figures('standard drinks', /\(US (\d+) g and UK (\d+) g\)/, [
    facts.standardDrink.us,
    facts.standardDrink.uk,
  ]);
  figures('standards of fill', /\((\d+) ml in the EU, (\d+) ml in the US\)/, [
    facts.fillMl.eu,
    facts.fillMl.us,
  ]);

  // --- Media --------------------------------------------------------------

  figures(
    'photograph total',
    /There are (\d+) photographs \((\d+) for drinks, (\d+) for ingredients, (\d+) for glassware and (\d+) for preparations\)/,
    [photos.length, ...KINDS.map((kind) => count(photos, (p) => p.kind === kind))],
  );
  for (const kind of new Set(photos.map((p) => p.kind))) {
    if (!KINDS.includes(kind)) broken.push(`photograph total: kind "${kind}" is not named`);
  }

  const covered = new Set<string>();
  for (const family of ['CC BY-SA', 'CC BY']) {
    const version = new RegExp(`^${family} (\\d\\.\\d)(?: ([a-z]{2}))?$`);
    const held = photos.filter((p) => version.test(p.license));
    held.forEach((p) => covered.add(p.license));
    const row = sentence(`${family} row`, new RegExp(`\\| ${family} \\(([^)]*)\\) \\| (\\d+) \\|`));
    if (!row) continue;
    list(
      `${family} row`,
      row[0]!,
      /(\d\.\d(?: [A-Z][a-z]+)?): (\d+)/,
      tally(held, (p) => {
        const [, number, port] = version.exec(p.license) ?? [];
        return port ? `${number} ${PORTS[port] ?? port}` : String(number);
      }),
    );
    figure(`${family} total`, row[1]!, held.length);
  }
  for (const [licence, row] of [
    ['CC0', 'CC0'],
    ['Public domain', 'Public domain'],
    ['GFDL 1.2', 'GFDL 1\\.2'],
  ] as const) {
    const held = count(photos, (p) => p.license === licence || p.license === `${licence} 1.0`);
    covered.add(licence).add(`${licence} 1.0`);
    figures(`${licence} row`, new RegExp(`\\| ${row} \\| (\\d+) \\|`), [held]);
  }
  for (const licence of new Set(photos.map((p) => p.license))) {
    if (!covered.has(licence))
      broken.push(`licence table: "${licence}" is in the data and not named`);
  }

  const sources = tally(photos, (p) => p.source);
  const bySource = sentence('"By source" sentence', /By source: ([^.]*)\./);
  if (bySource) list('"By source" sentence', bySource[0]!, /([A-Z][^,\d]*?) (\d+)/, sources);
  for (const source of sources.keys()) {
    if (!notice.includes(`| [${source}](`)) {
      broken.push(`Data and services: photograph source "${source}" has no row`);
    }
  }

  const met = count(
    photos,
    (p) =>
      p.kind === 'glassware' &&
      p.license.startsWith('CC0') &&
      p.credit.includes('Metropolitan Museum'),
  );
  figures('Metropolitan Museum sentence', /(\w+) glassware photographs \(CC0\) were donated/, [
    NUMBER_WORDS[met] ?? String(met),
  ]);

  let text = notice;
  for (const edit of edits.sort((a, b) => b.from - a.from)) {
    text = text.slice(0, edit.from) + edit.value + text.slice(edit.to);
  }
  return { stale, broken, text };
}

/* ------------------------------------------------------------- the data -- */

/** A Wikipedia address as one page, however it was written. */
export function wikipediaPages(text: string): string[] {
  const found = text.match(/https?:\/\/[a-z-]+\.wikipedia\.org\/wiki\/[^\s"'<>\]]+/g) ?? [];
  return found.map((raw) => {
    let url = raw.split('#')[0]!.replace(/[.,;:]+$/, '');
    // A closing bracket belongs to the title only if the title opened one.
    while (url.endsWith(')') && url.split(')').length > url.split('(').length) {
      url = url.slice(0, -1).replace(/[.,;:]+$/, '');
    }
    try {
      return decodeURIComponent(url).replace(/^http:/, 'https:');
    } catch {
      return url;
    }
  });
}

async function filesUnder(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries.filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name));
}

const json = async <T>(file: string): Promise<T> => JSON.parse(await readFile(file, 'utf8')) as T;

export async function collectFacts(root = '.'): Promise<Facts> {
  const at = (...parts: string[]): string => path.join(root, ...parts);

  const manifest = await json<
    Record<string, { kind: string; attribution: Record<string, string | undefined> }>
  >(at('src/data/image-attributions.json'));
  const photos = Object.values(manifest).map((entry) => ({
    kind: entry.kind,
    source: entry.attribution['source'] ?? 'not recorded',
    license: entry.attribution['license'] ?? 'not recorded',
    credit: entry.attribution['credit'] ?? '',
  }));

  const usda: string[] = [];
  let openFoodFacts = 0;
  for (const file of await filesUnder(at('src/data/composition-sources'))) {
    const name = path.basename(file);
    if (name.startsWith('off-')) openFoodFacts++;
    if (name.startsWith('usda-')) {
      usda.push((await json<{ dataType?: string }>(file)).dataType ?? 'not recorded');
    }
  }

  const pages = new Set<string>();
  const links = new Set<string>();
  for (const file of await filesUnder(at('src/content'))) {
    if (!/\.(mdx|json)$/.test(file)) continue;
    const body = await readFile(file, 'utf8');
    wikipediaPages(body).forEach((page) => pages.add(page));
    const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(body)?.[1];
    if (!front) continue;
    const data = parse(front) as { sources?: Array<{ url?: string }> } | null;
    for (const source of data?.sources ?? []) if (source.url) links.add(source.url);
  }

  const drinks = await json<{ denominators: Array<{ id: string; gramsPerDrink: number }> }>(
    at('src/data/standard-drinks.json'),
  );
  const grams = (id: string): number => {
    const found = drinks.denominators.find((d) => d.id.toLowerCase().startsWith(id));
    if (!found) throw new Error(`no "${id}" denominator in standard-drinks.json`);
    return found.gramsPerDrink;
  };
  const service = await json<{
    bottle: { defaultMl: number; byCountry: Record<string, number> };
  }>(at('src/data/service-standards.json'));

  return {
    photos,
    usda,
    openFoodFacts,
    wikipediaPages: pages.size,
    sourceLinks: links.size,
    standardDrink: { us: grams('us'), uk: grams('uk') },
    fillMl: {
      eu: service.bottle.defaultMl,
      us: service.bottle.byCountry['United States'] ?? 0,
    },
  };
}

/* -------------------------------------------------------- command line -- */

async function main(): Promise<void> {
  const file = 'THIRD_PARTY.md';
  const write = process.argv.includes('--write');
  const notice = await readFile(file, 'utf8');
  const { stale, broken, text } = checkNotice(notice, await collectFacts());

  if (write && stale.length > 0) {
    await writeFile(file, text, 'utf8');
    console.log(`Third-party notice: rewrote ${stale.length} figure(s).`);
    stale.forEach((line) => console.log(`  ${line}`));
  }
  const open = write ? broken : [...stale, ...broken];
  if (open.length > 0) {
    console.error(`Third-party notice: ${open.length} problem(s) in ${file}.`);
    open.forEach((line) => console.error(`  ${line}`));
    if (!write && stale.length > 0) {
      console.error('Figures are rewritten by: node scripts/integrity/notice.ts --write');
    }
    process.exit(1);
  }
  if (!write || stale.length === 0) console.log('Third-party notice: every figure matches.');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
