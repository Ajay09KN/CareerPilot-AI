import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import * as cheerio from 'cheerio';

/** True for loopback, private, link-local, CGNAT, multicast, reserved and cloud-metadata addresses. */
export function isBlockedIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === '::1' || v === '::' ) return true;
    if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe8') || v.startsWith('fe9') || v.startsWith('fea') || v.startsWith('feb') || v.startsWith('ff')) return true;
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isBlockedIp(mapped[1]);
    return false;
  }
  return true;
}

/** dns.lookup replacement that refuses to hand out internal addresses (protects against DNS rebinding too). */
function guardedLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    const list = addresses.filter((a) => !isBlockedIp(a.address));
    if (!list.length) {
      const e = new Error('blocked-address');
      e.code = 'EBLOCKED';
      return callback(e);
    }
    if (options?.all) return callback(null, list);
    return callback(null, list[0].address, list[0].family);
  });
}

function requestOnce(url, { timeoutMs, maxBytes }) {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.request(
      url,
      {
        method: 'GET',
        lookup: guardedLookup,
        timeout: timeoutMs,
        headers: { 'user-agent': 'CareerPilotBot/1.0 (portfolio review requested by the site owner)', accept: 'text/html,text/plain;q=0.9,*/*;q=0.1' },
      },
      (res) => {
        const status = res.statusCode || 0;
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
          res.resume();
          return resolve({ status, redirect: res.headers.location });
        }
        const type = String(res.headers['content-type'] || '');
        if (!/text\/html|text\/plain|application\/xhtml/i.test(type)) {
          res.resume();
          return resolve({ status, unsupported: true, type });
        }
        const chunks = [];
        let size = 0;
        res.on('data', (c) => {
          size += c.length;
          if (size > maxBytes) {
            res.destroy();
            return;
          }
          chunks.push(c);
        });
        res.on('close', () => resolve({ status, body: Buffer.concat(chunks).toString('utf8'), type }));
        res.on('error', reject);
      }
    );
    req.on('timeout', () => req.destroy(Object.assign(new Error('timeout'), { code: 'ETIMEDOUT' })));
    req.on('error', reject);
    req.end();
  });
}

export function htmlToText(html, maxChars = 18000) {
  const $ = cheerio.load(html);
  $('script, style, noscript, svg, iframe, template').remove();
  const title = $('title').first().text().trim();
  const links = [];
  $('a[href]').slice(0, 40).each((_, a) => {
    const href = $(a).attr('href') || '';
    const label = $(a).text().trim().replace(/\s+/g, ' ');
    if (label && /^(https?:|\/|#)/.test(href)) links.push(`${label.slice(0, 60)} -> ${href.slice(0, 100)}`);
  });
  const headings = [];
  $('h1, h2, h3').slice(0, 40).each((_, h) => headings.push($(h).text().trim().replace(/\s+/g, ' ').slice(0, 120)));
  const body = $('body').text().replace(/\s+/g, ' ').trim();
  const text = [`Title: ${title}`, headings.length ? `Headings: ${headings.join(' | ')}` : '', `Text: ${body}`, links.length ? `Links: ${links.join('; ')}` : '']
    .filter(Boolean)
    .join('\n');
  return text.slice(0, maxChars);
}

/**
 * Fetches a public web page for analysis. Never throws: returns { ok:false, reason } so callers can
 * tell the user honestly that the page could not be analysed.
 */
export async function fetchPublicPage(rawUrl, { timeoutMs = 8000, maxBytes = 1_500_000, maxRedirects = 3 } = {}) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return { ok: false, status: 'unreachable', note: 'That is not a valid URL.' };
  }
  if (!['http:', 'https:'].includes(url.protocol)) return { ok: false, status: 'blocked', note: 'Only http and https URLs can be analysed.' };
  if (url.username || url.password) return { ok: false, status: 'blocked', note: 'URLs with credentials are not allowed.' };
  if (url.port && !['80', '443'].includes(url.port)) return { ok: false, status: 'blocked', note: 'Only standard web ports (80/443) are allowed.' };
  if (net.isIP(url.hostname.replace(/^\[|\]$/g, '')) && isBlockedIp(url.hostname.replace(/^\[|\]$/g, ''))) {
    return { ok: false, status: 'blocked', note: 'That address is not publicly reachable.' };
  }

  try {
    let current = url;
    for (let hop = 0; hop <= maxRedirects; hop += 1) {
      const res = await requestOnce(current, { timeoutMs, maxBytes });
      if (res.redirect) {
        current = new URL(res.redirect, current);
        if (!['http:', 'https:'].includes(current.protocol)) return { ok: false, status: 'blocked', note: 'The page redirected to an unsupported address.' };
        continue;
      }
      if (res.unsupported) return { ok: false, status: 'unreachable', httpStatus: res.status, note: `The URL returned ${res.type || 'a non-HTML'} content, which cannot be analysed.` };
      if (res.status >= 400) return { ok: false, status: 'unreachable', httpStatus: res.status, note: `The site responded with HTTP ${res.status}.` };
      const text = htmlToText(res.body);
      if (text.replace(/^Title:.*\n?/, '').trim().length < 80) {
        return { ok: false, status: 'unreachable', httpStatus: res.status, note: 'The page has almost no readable text (it may be rendered with JavaScript), so it could not be analysed.' };
      }
      return { ok: true, status: 'ok', httpStatus: res.status, text, note: 'Analysed the text content of the page (not its visual design or JavaScript-rendered content).' };
    }
    return { ok: false, status: 'unreachable', note: 'The site redirected too many times.' };
  } catch (err) {
    if (err?.code === 'EBLOCKED') return { ok: false, status: 'blocked', note: 'That address is not publicly reachable.' };
    if (err?.code === 'ETIMEDOUT') return { ok: false, status: 'unreachable', note: 'The site took too long to respond.' };
    return { ok: false, status: 'unreachable', note: 'The site could not be reached.' };
  }
}
