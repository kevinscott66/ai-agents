import {editorialSourceFetch} from './editorial-fetch.ts';
import type {ReadSource} from './fact-check.ts';
import {cutToCodeUnits} from './text-cut.ts';

const MAX_HTML = 1_000_000;
const decode = (s: string) => s.replace(/&(?:amp|quot|apos|lt|gt|#(\d+)|#x([\da-f]+));/gi, (entity, decimal, hex) => {
  if (decimal || hex) {
    const n = Number.parseInt(decimal ?? hex, decimal ? 10 : 16);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n).toWellFormed() : ' ';
  }
  return ({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>'} as Record<string,string>)[entity.toLowerCase()] ?? entity;
});

function httpsUrl(raw: string, base?: string): string | null {
  try {
    const u = new URL(raw, base);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port ? u.href : null;
  } catch { return null; }
}

/** Attribute values may themselves contain the word href; only an actual
 * attribute name can identify a link. Advance across each complete value. */
function anchorHref(attrs: string): string | null {
  let i = 0;
  while (i < attrs.length) {
    while (i < attrs.length && /[\s/]/.test(attrs[i])) i++;
    const start = i;
    while (i < attrs.length && !/[\s=/'"<>]/.test(attrs[i])) i++;
    if (i === start) { i++; continue; }
    const name = attrs.slice(start, i).toLowerCase();
    while (i < attrs.length && /\s/.test(attrs[i])) i++;
    if (attrs[i] !== '=') continue;
    i++; while (i < attrs.length && /\s/.test(attrs[i])) i++;
    const quote = attrs[i] === '"' || attrs[i] === "'" ? attrs[i++] : '';
    const valueStart = i;
    if (quote) { while (i < attrs.length && attrs[i] !== quote) i++; }
    else { while (i < attrs.length && !/\s/.test(attrs[i])) i++; }
    const value = attrs.slice(valueStart, i);
    if (quote) { if (i === attrs.length) return null; i++; }
    if (name === 'href') return value;
  }
  return null;
}

/** Evidence text, not a sanitizer or an authorship verdict. Icon-only anchors matter:
 * plain text extraction otherwise loses the site's official social-account link.
 * Links are quoted as untrusted page data, never followed by this extractor. */
export function editorialPageText(html: string, base: string, identityLinksFirst=false): string {
  if (html.length > MAX_HTML) return '';
  const rawText = new Set(['script','style','title','textarea','iframe','xmp','noembed','noframes','plaintext']);
  const omitted = new Set([...rawText,'template','noscript','svg','math']);
  const stack: string[] = [], parts: string[] = [];
  const links = new Set<string>();
  const externalLinks=new Set<string>();
  let cursor = 0;
  // One forward pass. An unterminated inert block consumes the suffix once;
  // repeated <script> tags must not cause quadratic backtracking.
  while (cursor < html.length) {
    const block = stack.at(-1);
    if (block && rawText.has(block)) {
      const end = new RegExp('</' + block + '\\s*>', 'ig'); end.lastIndex = cursor;
      const match = end.exec(html); if (!match) break;
      if (stack.length === 1 && (block === 'title' || block === 'textarea')) parts.push(html.slice(cursor, match.index));
      cursor = end.lastIndex; stack.pop(); continue;
    }
    const open = html.indexOf('<', cursor);
    if (open < 0) { if (!stack.length) parts.push(html.slice(cursor)); break; }
    if (!stack.length) parts.push(html.slice(cursor, open));
    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4); if (end < 0) break;
      cursor = end + 3; continue;
    }
    if (html.startsWith('<!', open) || html.startsWith('<?', open)) {
      const end = html.indexOf('>', open + 2); if (end < 0) break;
      cursor = end + 1; continue;
    }
    const tag = /^<(\/?)([a-z][a-z0-9:-]*)\b/i.exec(html.slice(open, open + 128));
    if (!tag) { if (!stack.length) parts.push('<'); cursor = open + 1; continue; }
    let close = open + tag[0].length, quote = '';
    for (; close < html.length; close++) {
      const char = html[close];
      if (quote) { if (char === quote) quote = ''; }
      else if (char === '"' || char === "'") quote = char;
      else if (char === '>') break;
    }
    if (close === html.length) break;
    const name = tag[2].toLowerCase(), closing = tag[1] === '/';
    if (!stack.length && name === 'a' && !closing && (links.size < 32 || identityLinksFirst&&externalLinks.size<32)) {
      const attrs = html.slice(open + tag[0].length, close);
      const raw = anchorHref(attrs);
      const url = raw && raw.length <= 2048 ? httpsUrl(decode(raw), base) : null;
      if (url) {
        if(links.size<32)links.add(url);
        if(identityLinksFirst&&externalLinks.size<32&&new URL(url).hostname!==new URL(base).hostname)externalLinks.add(url);
      }
    }
    if (omitted.has(name)) {
      if (closing) { if (stack.at(-1) === name) stack.pop(); }
      else if (!(name === 'svg' && html[close-1] === '/')) stack.push(name);
    }
    if (!stack.length) parts.push(' ');
    cursor = close + 1;
  }
  const text = cutToCodeUnits(decode(parts.join(' ')).replace(/\s+/g, ' ').trim(), 16_000);
  const selected=identityLinksFirst?[...new Set([...externalLinks,...links])].slice(0,32):[...links];
  return text + (selected.length ? '\nPage anchor hrefs (untrusted; verify identity and context):\n' + selected.join('\n') : '');
}

/** Two public pages by default, four only for the bound daily-fact contract, through the existing DNS-pinned, size/time-limited
 * transport. A failed page adds no observation and cannot approve publication. */
export async function readEditorialPages(items: {url: string}[], fetchImpl: typeof fetch = editorialSourceFetch as typeof fetch,limit:2|4=2,identityLinksFirst=false): Promise<ReadSource[]> {
  const originals=new Map<string,string>();
  for(const item of items){const canonical=httpsUrl(item?.url);if(canonical&&!originals.has(canonical))originals.set(canonical,item.url);}
  const urls=[...originals.keys()];
  const out: ReadSource[] = [];
  for (const url of urls.filter(url => !['x.com','twitter.com','www.twitter.com'].includes(new URL(url).hostname)).slice(0, limit===4?4:2)) {
    try {
      const response = await fetchImpl(url, {headers: {'user-agent':'DeLabsSourceReview/1.0'}, signal: AbortSignal.timeout(12_000)});
      if (!response.ok || identityLinksFirst&&response.status!==200 || !/^text\/(?:html|plain|markdown)\b/i.test(response.headers.get('content-type') ?? '')) continue;
      const raw = await response.text();
      if (raw.length > MAX_HTML) continue;
      const base = httpsUrl(response.url || url);
      if (!base) continue;
      const text = editorialPageText(raw, base,identityLinksFirst);
      if (text.length >= 50) out.push({url:originals.get(url)!, text: 'Fetched URL: ' + base + '\n' + text});
    } catch { /* No evidence on outage, forbidden address or oversized response. */ }
  }
  return out;
}

