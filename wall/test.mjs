// Letter Wall checks: the word filter, then the whole HTTP flow against
// `wrangler dev --local` (start it first: npm run db:local && npm run dev).
import assert from 'node:assert/strict';
import { reject, clean } from './src/index.js';

const ok = (name, wish) => assert.equal(reject({ name, town: 'Tampa', region: 'Florida, USA', wish }), '', `${name}: ${wish}`);
const no = (name, wish) => assert.notEqual(reject({ name, town: 'Tampa', region: 'Florida, USA', wish }), '', `${name}: ${wish}`);
ok('Maya', 'a puppy'); ok('Zoë', 'candies for my father'); ok("O'Neil", 'a hello kitty bike'); ok('José', 'a shell collection');
ok('Mei-Lin', 'skills to skate'); ok('Ava', 'a school bag'); ok('Liam', 'a red sled');
no('Maya Smith', 'a puppy'); no('M4ya', 'a puppy'); no('Maya', 'call 555 1234'); no('Maya', 'visit me at 12 Oak st');
no('Maya', 'my insta @maya'); no('Maya', 'www.example.com'); no('Maya', 'i hate my brother'); no('Maya', 'a gun');
no('Maya', 'aaaaaaaaaa'); no('Maya', 'x'); no('Maya', 'a very very very long wish that goes on and on forever');
// Lookalikes, hidden characters and spacing tricks (cleaned first, as the worker does).
const sneaky = (name, wish, town = 'Tampa', region = 'Florida, USA') =>
  assert.notEqual(reject({ name: clean(name, 14), town: clean(town, 60), region: clean(region, 60), wish: clean(wish, 40) }), '', `${name}: ${wish} / ${town}, ${region}`);
sneaky('Maya', 'fu\u200bck'); sneaky('Maya', '\uff46\uff55\uff43\uff4b'); sneaky('Maya', 'fu\u0441k you'); sneaky('Maya', '\uff15\uff15\uff15 call');
sneaky('Maya', '\u0665\u0665\u0665'); sneaky('Maya', 'f u c k'); sneaky('Maya', 'my site dot com'); assert.equal(clean('\u202ekcuf', 40), 'kcuf', 'direction override removed');
sneaky('Maya', 'a puppy', 'text me 555 0199'); sneaky('Maya', 'a puppy', 'Tampa', 'insta @maya'); sneaky('Maya', 'a puppy', 'f.u.c.k');
sneaky('\u041c\u0430\u0448\u0430', 'a puppy');
ok('Maya', 'a st bernard puppy'.replace('st ', 'saint '));
assert.equal(reject({ name: 'Leo', town: 'St. Petersburg', region: 'Florida, USA', wish: 'a kite' }), '', 'St. Petersburg is a real town');
assert.equal(reject({ name: 'Zoé', town: 'São Paulo', region: 'Brazil', wish: 'a dinosaur, please!' }), '', 'accents are fine');
console.log('filter: all checks passed');

const base = process.argv[2];
if (base) {
  const pre = await fetch(`${base}/letters`, { method: 'OPTIONS', headers: { origin: 'https://qruxy.github.io', 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' } });
  assert.equal(pre.status, 204, 'browser pre-check answers'); assert.ok(pre.headers.get('access-control-allow-headers')?.includes('content-type'));
  const post = (body, origin = 'https://qruxy.github.io') => fetch(`${base}/letters`, { method: 'POST', headers: { 'content-type': 'application/json', origin }, body: JSON.stringify(body) });
  let r = await post({ name: 'Maya', town: 'Tampa', region: 'Florida, USA', wish: 'a puppy' });
  assert.equal(r.status, 400, 'needs the grown-up box');
  r = await post({ name: 'Maya', town: 'Tampa', region: 'Florida, USA', wish: 'a puppy', grownup: true }, 'https://evil.example');
  assert.equal(r.status, 403, 'other sites cannot post');
  r = await post({ name: 'Maya', town: 'Tampa', region: 'Florida, USA', wish: 'a puppy', grownup: true });
  assert.equal(r.status, 201); assert.equal((await r.json()).status, 'pending');
  r = await fetch(`${base}/letters`); let list = (await r.json()).letters;
  assert.equal(list.some((l) => l.name === 'Maya'), false, 'pending letters stay hidden');
  assert.equal((await fetch(`${base}/admin?key=wrong-key-wrong-key`)).status, 404, 'admin needs the key');
  const key = process.env.ADMIN_KEY;
  r = await fetch(`${base}/admin?key=${key}`, { redirect: 'manual' });
  assert.equal(r.status, 303, 'key is swapped for a cookie');
  assert.equal(r.headers.get('location'), '/admin', 'key leaves the address bar');
  const cookie = r.headers.get('set-cookie').split(';')[0];
  assert.ok(/HttpOnly/.test(r.headers.get('set-cookie')) && /SameSite=Strict/.test(r.headers.get('set-cookie')));
  assert.equal((await fetch(`${base}/admin`)).status, 404, 'no cookie, no page');
  const page = await (await fetch(`${base}/admin`, { headers: { cookie } })).text();
  assert.ok(!page.includes(key), 'key never printed in the page');
  const id = page.match(/\/admin\/(\d+)\/approve/)[1];
  assert.equal((await fetch(`${base}/admin/${id}/approve`, { method: 'POST', redirect: 'manual' })).status, 404, 'approve needs the cookie');
  r = await fetch(`${base}/admin/${id}/approve`, { method: 'POST', redirect: 'manual', headers: { cookie } });
  assert.equal(r.status, 303);
  list = (await (await fetch(`${base}/letters`)).json()).letters;
  assert.equal(list[0].name, 'Maya'); assert.equal(list[0].wish, 'a puppy'); assert.equal('ip_hash' in list[0], false);
  const page2 = await (await fetch(`${base}/admin`, { headers: { cookie } })).text();
  assert.ok(page2.includes(`/admin/${id}/remove`), 'approved letters can be taken down');
  for (let i = 0; i < 6; i++) r = await post({ name: 'Leo', town: 'Tampa', region: 'Florida, USA', wish: 'a kite', grownup: true });
  assert.equal(r.status, 429, 'rate limit after 5 an hour');
  console.log('http: all checks passed');
}
