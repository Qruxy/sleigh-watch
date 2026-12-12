/**
 * Sleigh Watch Letter Wall: a tiny Cloudflare Worker over one D1 table.
 *
 *   GET  /letters          the newest 80 approved letters (public)
 *   POST /letters          { name, town, region, wish, grownup: true }
 *   GET  /admin?key=...    signs the moderator in (a cookie), then shows waiting letters
 *   POST /admin/:id/:act   approve, reject or remove (needs the cookie or an X-Admin-Key header)
 *   cron                   daily tidy-up: rejected letters go after 7 days, everything after Jan 15
 *
 * Only a first name, a town picked from the site's list and one short wish
 * are stored, and only when a grown-up ticked the box. Nothing is public
 * until it passes the word checks and (unless AUTO_APPROVE is "1") a person.
 * IP addresses are never stored: only a salted hash for rate limits, wiped after 2 days.
 */

/** Whole words that keep a letter off the wall (rude, unkind or grown-up). */
const WORDS = [
  'fuck', 'fucking', 'shit', 'bitch', 'dick', 'cock', 'pussy', 'cunt', 'bastard', 'damn', 'hell', 'crap', 'piss', 'slut', 'whore',
  'sex', 'sexy', 'porn', 'nude', 'naked', 'kill', 'die', 'dead', 'gun', 'guns', 'drugs', 'weed', 'beer', 'vodka', 'nazi', 'hitler',
  'retard', 'stupid', 'idiot', 'hate', 'ugly', 'fat', 'loser', 'butt', 'poop',
  // Places and contact details: a wish never needs them.
  'street', 'st', 'road', 'rd', 'avenue', 'ave', 'lane', 'phone', 'address', 'password', 'instagram', 'tiktok', 'snapchat',
  'discord', 'whatsapp', 'telegram', 'youtube', 'roblox',
];
/** Fragments that mean a link or a handle. */
const FRAGMENTS = ['http', 'www.', '.com', '.net', '.org', '.io', '@', '#', 'insta', 'snap', 'tiktok'];
/** The worst words, caught even when spaced or dotted out ("f u c k", "dot com"). */
const SQUASHED = ['fuck', 'shit', 'cunt', 'bitch', 'porn', 'nigg', 'faggot', 'whore', 'slut', 'penis', 'vagina', 'dotcom', 'dotnet', 'dotorg'];
const WORD_RE = new RegExp(`(^|[^\\p{L}])(${WORDS.join('|')})(?=$|[^\\p{L}])`, 'iu');

const json = (data, status, origin) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'cache-control': 'no-store',
    },
  });

/**
 * Fold lookalike letters (fullwidth, ligatures) to plain ones, drop invisible
 * and direction-changing characters, and squeeze spaces.
 */
export const clean = (s, max) => String(s ?? '').normalize('NFKC')
  .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}<>{}]/gu, '')
  .replace(/\s+/g, ' ').trim().slice(0, max);

const NAME_RE = /^\p{Script=Latin}[\p{Script=Latin}\p{M}'-]{0,13}$/u;
const WISH_RE = /^[\p{Script=Latin}\p{M} '.,!?&-]+$/u;
const PLACE_RE = /^[\p{Script=Latin}\p{M} '.,()&-]+$/u;
const NOPE = 'The elves could not post that one. Try another wish?';

/** Why a letter cannot go on the wall, or '' when it is fine. */
export function reject(l) {
  if (!NAME_RE.test(l.name)) return 'Just a first name, please (letters only).';
  if (l.town.length < 2 || l.region.length < 2 || !PLACE_RE.test(l.town) || !PLACE_RE.test(l.region)) return 'Pick your town from the list.';
  if (l.wish.length < 2 || l.wish.length > 40) return 'One wish, up to 40 letters.';
  if (/\p{N}/u.test(l.wish)) return 'No numbers in the wish, please.';
  if (!WISH_RE.test(l.wish)) return 'Just letters in the wish, please.';
  const all = ` ${l.name} ${l.wish} `.toLowerCase();
  const place = ` ${l.town} ${l.region} `.toLowerCase();
  if (WORD_RE.test(all) || FRAGMENTS.some((f) => all.includes(f) || place.includes(f))) return NOPE;
  const squashed = `${l.name}${l.wish}${l.town}${l.region}`.toLowerCase().replace(/[^\p{L}]/gu, '');
  if (SQUASHED.some((w) => squashed.includes(w))) return NOPE;
  if (/(.)\1{4,}/.test(all)) return NOPE;
  return '';
}

async function ipHash(req, env) {
  let ip = req.headers.get('cf-connecting-ip') || 'local';
  // One home network on IPv6 owns a whole /64, so count it as one sender.
  if (ip.includes(':')) ip = ip.split(':').slice(0, 4).join(':');
  const data = new TextEncoder().encode(`${env.ADMIN_KEY || 'salt'}|${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compare two strings without leaking how much of them matched. */
function same(a, b) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const cookieKey = (req) => (req.headers.get('cookie') || '').match(/(?:^|;\s*)wall_admin=([^;]+)/)?.[1] ?? '';

function isAdmin(req, env, key = req.headers.get('x-admin-key') || decodeURIComponent(cookieKey(req))) {
  return !!env.ADMIN_KEY && env.ADMIN_KEY.length >= 16 && same(key, env.ADMIN_KEY);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = env.ALLOWED_ORIGIN || '*';
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'access-control-allow-origin': origin,
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
          'access-control-max-age': '86400',
        },
      });
    }

    if (url.pathname === '/letters' && req.method === 'GET') {
      const { results } = await env.DB.prepare(
        "SELECT id, name, town, region, wish, created_at AS at FROM letters WHERE status = 'approved' ORDER BY id DESC LIMIT 80",
      ).all();
      return json({ letters: results }, 200, origin);
    }

    if (url.pathname === '/letters' && req.method === 'POST') {
      if (req.headers.get('origin') && origin !== '*' && req.headers.get('origin') !== origin) return json({ error: 'Not allowed.' }, 403, origin);
      let body;
      try { body = await req.json(); } catch { return json({ error: 'Bad request.' }, 400, origin); }
      if (body?.grownup !== true) return json({ error: 'A grown-up needs to tick the box first.' }, 400, origin);
      const l = { name: clean(body.name, 14), town: clean(body.town, 60), region: clean(body.region, 60), wish: clean(body.wish, 40) };
      const why = reject(l);
      if (why) return json({ error: why }, 422, origin);
      const hash = await ipHash(req, env);
      const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM letters WHERE ip_hash = ? AND created_at > ?')
        .bind(hash, Date.now() - 3600_000).first();
      if ((recent?.n ?? 0) >= 5) return json({ error: 'That is a lot of letters! Try again in an hour.' }, 429, origin);
      const waiting = await env.DB.prepare("SELECT COUNT(*) AS n FROM letters WHERE status = 'pending'").first();
      if ((waiting?.n ?? 0) >= 1000) return json({ error: 'The elves have a big pile to read. Please try again tomorrow.' }, 503, origin);
      const status = env.AUTO_APPROVE === '1' ? 'approved' : 'pending';
      await env.DB.prepare('INSERT INTO letters (name, town, region, wish, status, created_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(l.name, l.town, l.region, l.wish, status, Date.now(), hash).run();
      return json({ ok: true, status }, 201, origin);
    }

    if (url.pathname === '/admin' && req.method === 'GET') {
      // First visit with ?key=: swap the key for a cookie and drop it from the address bar.
      const given = url.searchParams.get('key');
      if (given) {
        if (!isAdmin(req, env, given)) return new Response('Not found', { status: 404 });
        return new Response(null, {
          status: 303,
          headers: {
            location: '/admin',
            'set-cookie': `wall_admin=${encodeURIComponent(given)}; Path=/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000`,
            'referrer-policy': 'no-referrer',
          },
        });
      }
      if (!isAdmin(req, env)) return new Response('Not found', { status: 404 });
      const pending = (await env.DB.prepare("SELECT id, name, town, region, wish FROM letters WHERE status = 'pending' ORDER BY id LIMIT 200").all()).results;
      const live = (await env.DB.prepare("SELECT id, name, town, region, wish FROM letters WHERE status = 'approved' ORDER BY id DESC LIMIT 80").all()).results;
      const row = (r, acts) => `<tr><td>${esc(r.name)}</td><td>${esc(r.town)}, ${esc(r.region)}</td><td>${esc(r.wish)}</td>${acts
        .map(([a, label]) => `<td><form method="post" action="/admin/${r.id}/${a}"><button>${label}</button></form></td>`).join('')}</tr>`;
      return new Response(`<!doctype html><meta name=viewport content="width=device-width"><title>Letter Wall: moderator</title>
        <style>body{font:16px system-ui;margin:24px}td{padding:6px 10px;border-bottom:1px solid #ddd}button{font:inherit;padding:6px 12px}</style>
        <h1>Waiting for a moderator (${pending.length})</h1><table>${pending.map((r) => row(r, [['approve', 'Approve'], ['reject', 'Reject']])).join('') || '<tr><td>Nothing waiting.</td></tr>'}</table>
        <h2>On the wall now (${live.length})</h2><table>${live.map((r) => row(r, [['remove', 'Take down']])).join('') || '<tr><td>Nothing yet.</td></tr>'}</table>`,
        { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' } });
    }

    const act = url.pathname.match(/^\/admin\/(\d+)\/(approve|reject|remove)$/);
    if (act && req.method === 'POST') {
      if (!isAdmin(req, env)) return new Response('Not found', { status: 404 });
      if (act[2] === 'remove') await env.DB.prepare('DELETE FROM letters WHERE id = ?').bind(Number(act[1])).run();
      else await env.DB.prepare('UPDATE letters SET status = ? WHERE id = ?').bind(act[2] === 'approve' ? 'approved' : 'rejected', Number(act[1])).run();
      return new Response(null, { status: 303, headers: { location: '/admin' } });
    }

    return json({ error: 'Not found.' }, 404, origin);
  },

  /** Daily tidy-up (wrangler.toml cron): keep as little as possible, for as short as possible. */
  async scheduled(_event, env) {
    const now = Date.now();
    await env.DB.prepare("DELETE FROM letters WHERE status = 'rejected' AND created_at < ?").bind(now - 7 * 86_400_000).run();
    await env.DB.prepare("UPDATE letters SET ip_hash = '' WHERE created_at < ?").bind(now - 2 * 86_400_000).run();
    const d = new Date(now);
    // After the season (Jan 15 to Nov 30) the wall is cleared completely.
    if ((d.getUTCMonth() === 0 && d.getUTCDate() >= 15) || (d.getUTCMonth() > 0 && d.getUTCMonth() < 11)) {
      await env.DB.prepare('DELETE FROM letters').run();
    }
  },
};
