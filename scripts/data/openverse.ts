/**
 * Openverse: the second photo source, after Wikimedia Commons.
 *
 * One API over Flickr, the WordPress photo directory, museum open-access
 * collections and more. Commons stays first and is searched by `commons.ts`, so
 * it is excluded here: the same file twice on one contact sheet helps nobody.
 *
 * Three things shape this module.
 *
 * 1. Openverse's licence tags can be wrong, so a search result is only a
 *    candidate. `confirmLicence` re-reads the licence from the page the image
 *    lives on before anything is adopted.
 * 2. A failed request throws. It must never look like an empty result, because
 *    "nothing found" is what leaves a page without a photograph for good.
 * 3. The API key is shared with other projects (100 requests a minute, 10,000 a
 *    day), so the token is reused, the remaining allowance is watched and a 429
 *    is waited out. No credential or token is ever printed.
 */

import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { HttpError } from './http.ts';
import { readLicence, type Licence } from './licence.ts';

const API = 'https://api.openverse.org/v1';
const USER_AGENT = 'eXir/1.2 (drinks encyclopedia; https://github.com/kiarashfa/eXir)';
const TOKEN_CACHE = path.join(tmpdir(), 'openverse-token.json');

/** CC0, Public Domain Mark, CC BY and CC BY-SA. Deliberately no NC, no ND. */
const FREE_LICENCES = 'by,by-sa,cc0,pdm';

/**
 * The sources searched, and only these: each one's image pages can be read by a
 * script, so its licence can be confirmed. Commons is searched directly. Most
 * museum sites, rawpixel, StockSnap and iNaturalist answer a script with 403 or
 * a bot check (sometimes dressed as 429), so nothing from them could be adopted.
 */
const SOURCES = ['flickr', 'wordpress', 'rijksmuseum', 'bio_diversity'];

/**
 * The long edge a candidate needs. Flickr serves 1024px at this address, which
 * is most of what Openverse holds, so the bar cannot sit higher than that.
 * `size=large` in the API is no use here: it drops Flickr altogether.
 */
const MIN_LONG_EDGE = 1000;

export interface OpenverseCandidate {
  id: string;
  title: string;
  /** The direct image URL. */
  url: string;
  /** The page the image lives on: what is confirmed and what is credited. */
  pageUrl: string;
  creator: string;
  /** As the API states it, e.g. "CC BY-SA 2.0". Unconfirmed. */
  licence: string;
  licenceUrl: string;
  /** "flickr", "wordpress", and so on. */
  provider: string;
  tags: string[];
  width: number;
  height: number;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const note = (message: string): void => console.error(`  openverse: ${message}`);

/* ------------------------------------------------------------------ token -- */

async function newToken(): Promise<string> {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const id = process.env['OPENVERSE_CLIENT_ID'];
  const secret = process.env['OPENVERSE_CLIENT_SECRET'];
  if (!id || !secret) {
    throw new Error('OPENVERSE_CLIENT_ID and OPENVERSE_CLIENT_SECRET are not set in .env');
  }
  const response = await send(`${API}/auth_tokens/token/`, {
    method: 'POST',
    headers: { 'user-agent': USER_AGENT },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: id,
      client_secret: secret,
    }),
  });
  // The body of a refused token request is never shown: it can echo the client.
  if (!response.ok) {
    throw new HttpError(`token request refused, HTTP ${response.status}`, response.status, false);
  }
  const body = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new Error('token response carried no access_token');
  const expires = Date.now() + (body.expires_in ?? 3600) * 1000;
  await writeFile(TOKEN_CACHE, JSON.stringify({ token: body.access_token, expires }), {
    encoding: 'utf8',
    mode: 0o600,
  });
  return body.access_token;
}

async function token(): Promise<string> {
  try {
    const cached = JSON.parse(await readFile(TOKEN_CACHE, 'utf8')) as {
      token?: string;
      expires?: number;
    };
    if (cached.token && (cached.expires ?? 0) > Date.now() + 60_000) return cached.token;
  } catch {
    // No cache, or an unreadable one. Either way, ask for a new token.
  }
  return newToken();
}

/* --------------------------------------------------------------- requests -- */

/** One request, with 429 waited out and transport failures retried. */
export async function send(url: string, init: RequestInit): Promise<Response> {
  const attempts = 4;
  const { host } = new URL(url);
  const isApi = url.startsWith(API);
  let last = '';
  for (let attempt = 1; attempt <= attempts; attempt++) {
    let wait = 1000 * 2 ** (attempt - 1);
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
      if (response.status === 429) {
        const stated = Number(response.headers.get('retry-after'));
        // Without a stated delay: one burst window for the API. A source's own
        // page gets a few seconds, since a 429 there is often a bot check that
        // no amount of waiting passes.
        wait = Number.isFinite(stated) && stated > 0 ? stated * 1000 : isApi ? 60_000 : 5000;
        if (wait > 120_000) {
          throw new HttpError(
            `rate limited for ${Math.round(wait / 1000)}s: the daily allowance is likely spent`,
            429,
            false,
          );
        }
        last = `HTTP 429 from ${host}`;
      } else if (response.status >= 500) {
        last = `HTTP ${response.status} from ${host}`;
      } else {
        return response;
      }
    } catch (error) {
      if (error instanceof HttpError) throw error;
      last = error instanceof Error ? error.message : String(error);
    }
    if (attempt < attempts) {
      note(`${last}, waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait);
    }
  }
  throw new HttpError(`gave up after ${attempts} attempts: ${last}`, 0, true);
}

async function api<T>(pathAndQuery: string, retried = false): Promise<T> {
  const response = await send(`${API}${pathAndQuery}`, {
    headers: { 'user-agent': USER_AGENT, authorization: `Bearer ${await token()}` },
  });
  if (response.status === 401 && !retried) {
    await rm(TOKEN_CACHE, { force: true });
    return api<T>(pathAndQuery, true);
  }
  if (!response.ok) {
    throw new HttpError(
      `HTTP ${response.status} from ${pathAndQuery.split('?')[0]}`,
      response.status,
      false,
    );
  }
  // Leave room for the other projects on this key.
  const left = response.headers.get('x-ratelimit-available-oauth2_client_credentials_burst');
  if (left !== null && Number(left) < 5) {
    note('burst allowance nearly spent, waiting 20s');
    await sleep(20_000);
  }
  return (await response.json()) as T;
}

/* ----------------------------------------------------------------- search -- */

const TITLE_CASE: Record<string, string> = {
  cc0: 'CC0',
  pdm: 'Public domain',
  by: 'CC BY',
  'by-sa': 'CC BY-SA',
};

/** "by-sa" + "2.0" as the API returns them, into what a credit line says. */
export const licenceName = (code: string, version?: string): string => {
  const base = TITLE_CASE[code.toLowerCase()] ?? code.toUpperCase();
  if (base === 'Public domain') return base;
  if (base === 'CC0') return 'CC0 1.0';
  return version ? `${base} ${version}` : base;
};

function toCandidate(r: Record<string, unknown>): OpenverseCandidate {
  const tags = Array.isArray(r['tags']) ? (r['tags'] as Array<{ name?: string }>) : [];
  return {
    id: String(r['id'] ?? ''),
    title: String(r['title'] ?? 'untitled'),
    url: String(r['url'] ?? ''),
    pageUrl: String(r['foreign_landing_url'] ?? ''),
    creator: String(r['creator'] ?? 'unknown'),
    licence: licenceName(String(r['license'] ?? ''), r['license_version'] as string | undefined),
    licenceUrl: String(r['license_url'] ?? ''),
    provider: String(r['source'] ?? r['provider'] ?? 'openverse'),
    tags: tags.map((t) => String(t.name ?? '')).filter(Boolean),
    width: typeof r['width'] === 'number' ? r['width'] : 0,
    height: typeof r['height'] === 'number' ? r['height'] : 0,
  };
}

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Words that say what sort of picture is wanted rather than what it is of. */
const GENERIC = new Set(['cocktail', 'drink', 'bottle', 'glass', 'of', 'a', 'the', 'and']);

/**
 * How well a result's own title and tags answer the query. Openverse matches
 * loosely ("peach brandy" returns sangria), so its order is not relied on.
 */
export function relevance(query: string, candidate: { title: string; tags: string[] }): number {
  const wanted = words(query);
  const named = wanted.filter((w) => !GENERIC.has(w));
  const title = new Set(words(candidate.title));
  const tags = new Set(candidate.tags.flatMap(words));
  let score = 0;
  for (const w of named) score += title.has(w) ? 6 : tags.has(w) ? 3 : 0;
  if (named.length > 1 && named.every((w) => title.has(w) || tags.has(w))) score += 6;
  for (const w of wanted) if (GENERIC.has(w) && (title.has(w) || tags.has(w))) score += 1;
  return score;
}

/**
 * Search for one or more wordings of the same subject. Results are merged,
 * filtered to a usable size, ranked by their own words and capped at two per
 * photographer, so one person's series of the same glass cannot fill a sheet.
 */
export async function searchOpenverse(
  queries: string[],
  limit = 10,
): Promise<OpenverseCandidate[]> {
  const found = new Map<string, { candidate: OpenverseCandidate; score: number }>();
  for (const query of queries) {
    const params = new URLSearchParams({
      q: query,
      license: FREE_LICENCES,
      source: SOURCES.join(','),
      page_size: '20',
      mature: 'false',
    });
    const body = await api<{ results?: Array<Record<string, unknown>> }>(`/images/?${params}`);
    for (const candidate of (body.results ?? []).map(toCandidate)) {
      if (Math.max(candidate.width, candidate.height) < MIN_LONG_EDGE) continue;
      if (!candidate.url || !candidate.pageUrl) continue;
      const score = relevance(query, candidate);
      const seen = found.get(candidate.id);
      if (!seen || seen.score < score) found.set(candidate.id, { candidate, score });
    }
  }
  const perCreator = new Map<string, number>();
  return [...found.values()]
    .sort((a, b) => b.score - a.score)
    .map((f) => f.candidate)
    .filter((c) => {
      const n = (perCreator.get(c.creator) ?? 0) + 1;
      perCreator.set(c.creator, n);
      return n <= 2;
    })
    .slice(0, limit);
}

export async function openverseById(id: string): Promise<OpenverseCandidate> {
  return toCandidate(await api<Record<string, unknown>>(`/images/${encodeURIComponent(id)}/`));
}

/* ---------------------------------------------------- licence on the page -- */

/** A Creative Commons deed URL into the name a credit line says. */
export function licenceFromUrl(url: string): string | null {
  const m = /creativecommons\.org\/(licenses|publicdomain)\/([a-z-]+)(?:\/(\d\.\d))?/i.exec(url);
  if (!m) return null;
  const [, family, code, version] = m;
  if (family?.toLowerCase() === 'publicdomain') {
    if (code === 'zero') return 'CC0 1.0';
    return code === 'mark' ? 'Public domain' : null;
  }
  return `CC ${String(code).toUpperCase()}${version ? ` ${version}` : ''}`;
}

export interface Confirmed {
  licence: Licence;
  licenceUrl: string;
  title: string;
  creator: string;
}

async function getPage(url: string): Promise<Response> {
  return send(url, { headers: { 'user-agent': USER_AGENT } });
}

/**
 * Read the licence from the source itself. Flickr states it through its oEmbed
 * endpoint; elsewhere the page has to link the same deed the record names.
 * Anything that cannot be read is refused.
 */
export async function confirmLicence(candidate: OpenverseCandidate): Promise<Confirmed> {
  const host = new URL(candidate.pageUrl).hostname.replace(/^www\./, '');
  let stated: string;
  let licenceUrl: string;
  let { title, creator } = candidate;

  if (host === 'flickr.com') {
    const response = await getPage(
      `https://www.flickr.com/services/oembed/?format=json&url=${encodeURIComponent(candidate.pageUrl)}`,
    );
    if (!response.ok) {
      throw new Error(`cannot confirm the licence: Flickr answered HTTP ${response.status}`);
    }
    const body = (await response.json()) as Record<string, string | undefined>;
    licenceUrl = body['license_url'] ?? '';
    stated = licenceFromUrl(licenceUrl) ?? body['license'] ?? '';
    title = body['title'] || title;
    creator = body['author_name'] || creator;
  } else {
    const response = await getPage(candidate.pageUrl);
    if (!response.ok) {
      throw new Error(`cannot confirm the licence: ${host} answered HTTP ${response.status}`);
    }
    const links = (await response.text()).match(
      /creativecommons\.org\/(licenses|publicdomain)\/[a-z-]+(\/\d\.\d)?/gi,
    );
    const match = links?.find((l) => licenceFromUrl(l) === candidate.licence);
    if (!match) {
      throw new Error(
        `cannot confirm the licence: ${candidate.pageUrl} does not link ${candidate.licence}`,
      );
    }
    licenceUrl = `https://${match}/`;
    stated = candidate.licence;
  }

  const verdict = readLicence(stated);
  if (!verdict.ok || !verdict.licence) {
    throw new Error(`the source page says "${stated}": ${verdict.reason}`);
  }
  return { licence: verdict.licence, licenceUrl, title, creator };
}
