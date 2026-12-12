/**
 * Santa's reply, put together on the device from the reviewed reply bank
 * (stages/03_content/letters). Nothing here talks to a server. The same
 * letter always gets the same reply (seeded by the letter's own text).
 */
import bank from './reply-bank.json';

export interface Letter {
  name: string;
  town: string;
  deed: string;
  wishes: string[];
  note: string;
}

export interface ReplyPart {
  kind: 'opener' | 'kindness' | 'wish' | 'feeling' | 'answer' | 'care' | 'closer';
  text: string;
}

export interface Reply {
  parts: ReplyPart[];
  ps: { who: string; text: string };
}

type Bank = typeof bank;
type WishKey = keyof Bank['wishes'];
type FeelingKey = keyof Bank['feelings'];
type QuestionKey = keyof Bank['questions'];
type PsKey = keyof Bank['ps'];

/** First match wins, so the more specific groups come first. */
const WISH_WORDS: [WishKey, string[]][] = [
  ['books', ['book', 'story', 'comic', 'novel', 'magazine']],
  ['dinosaurs', ['dinosaur', 'dino', 't-rex', 'trex', 't rex', 'dragon']],
  ['space', ['rocket', 'telescope', 'space', 'planet', 'astronaut', 'galaxy', 'star projector']],
  ['science', ['science', 'microscope', 'experiment', 'chemistry', 'magnet', 'robot', 'coding', 'volcano kit']],
  ['music', ['guitar', 'piano', 'drum', 'keyboard', 'microphone', 'ukulele', 'violin', 'music', 'karaoke', 'headphone', 'flute', 'trumpet']],
  ['art', ['paint', 'crayon', 'marker', 'drawing', 'art ', 'art set', 'craft', 'sketch', 'colouring', 'coloring', 'clay', 'glitter', 'easel', 'slime']],
  ['building', ['lego', 'blocks', 'bricks', 'building', 'magna', 'construction', 'model kit', 'marble run']],
  ['vehicles', ['car', 'truck', 'train', 'plane', 'helicopter', 'tractor', 'boat', 'digger', 'excavator', 'race track', 'fire engine', 'bus']],
  ['bike', ['bike', 'bicycle', 'scooter', 'skateboard', 'trike', 'skates', 'hoverboard', 'go kart', 'go-kart']],
  ['sports', ['ball', 'football', 'soccer', 'basketball', 'baseball', 'bat', 'glove', 'hockey', 'goal', 'trampoline', 'swing', 'tennis', 'golf', 'net']],
  ['games', ['game', 'switch', 'nintendo', 'xbox', 'playstation', 'tablet', 'ipad', 'console', 'puzzle', 'cards', 'controller']],
  ['pets', ['puppy', 'dog', 'doggy', 'kitten', 'kitty', 'cat', 'hamster', 'bunny', 'rabbit', 'goldfish', 'fish', 'parrot', 'turtle', 'lizard', 'gerbil', 'guinea pig']],
  ['animals', ['horse', 'pony', 'unicorn', 'elephant', 'lion', 'penguin', 'animal', 'zoo', 'tiger', 'panda', 'giraffe', 'sloth']],
  ['dolls', ['doll', 'teddy', 'stuffed', 'plush', 'princess', 'barbie', 'action figure', 'figure', 'squish']],
  ['clothes', ['dress', 'shoes', 'boots', 'hat', 'jacket', 'coat', 'pajama', 'pyjama', 'sweater', 'jumper', 'socks', 'necklace', 'jewel', 'bracelet', 'hoodie', 'costume']],
  ['family', ['baby', 'brother', 'sister', 'grandma', 'grandpa', 'granny', 'nana', 'mom', 'mum', 'dad', 'family', 'cousin', 'visit', 'come home', 'together']],
];

const FEELING_WORDS: [FeelingKey, string[]][] = [
  ['missing', ['miss ', 'missing', 'missed', 'far away', 'heaven', 'passed away', 'deployed', 'moved away', 'wish they were here']],
  ['sick', ['sick', 'hospital', 'poorly', ' ill', 'flu', 'doctor', 'medicine', 'surgery', 'operation']],
  ['worried', ['worried', 'worry', 'scared', 'afraid', 'nervous', 'anxious', 'frightened']],
  ['sad', ['sad', 'unhappy', 'crying', 'cried', 'lonely', 'bad day', 'upset']],
  ['excited', ['excited', "can't wait", 'cant wait', 'cannot wait', 'so happy', 'yay', 'best christmas']],
];

const QUESTION_WORDS: [QuestionKey, string[]][] = [
  ['rudolph_nose', ['nose', 'rudolph']],
  ['favorite_reindeer', ['favorite reindeer', 'favourite reindeer', 'best reindeer']],
  ['flying', ['fly', 'flying', 'flies']],
  ['speed', ['every house', 'one night', 'so fast', 'how fast', 'all the houses', 'whole world']],
  ['cookies', ['cookie', 'biscuit', 'milk', 'favorite food', 'favourite food', 'what do you eat', 'carrot']],
  ['elves', ['elf', 'elves']],
  ['chimney', ['chimney', 'apartment', 'flat', 'fireplace']],
  ['age', ['how old', 'your age', 'your birthday']],
  ['mrs_claus', ['mrs', 'wife']],
  ['north_pole', ['north pole', 'where do you live', 'your house', 'workshop']],
  ['naughty_nice', ['naughty', 'nice list', 'been good', 'was bad', 'been bad', 'in trouble']],
  ['real', ['are you real', 'real?', 'really real', 'exist']],
];

/** Words that might mean a child is being hurt: answer gently and point to a trusted grown-up. */
const CARE_WORDS = [
  'hurt me', 'hurts me', 'hurting me', 'hit me', 'hits me', 'hitting me', 'hitting', 'kick me', 'kicks me', 'kicking me',
  'touches me', 'touched me', 'not safe', 'unsafe', 'abuse', 'scared at home', 'scared of my', 'yells at me', 'locked',
  'hungry', 'no food', 'bully', 'bullied', 'bullies', 'hurt myself', 'run away',
];
const CARE_LINE =
  'If anything ever feels scary or hurts, please tell a grown-up you trust, like a teacher, a grandparent or a school nurse. Telling is brave, and they will help.';

function seeded(text: string) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 3432918353), (h = (h << 13) | (h >>> 19));
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Whole-word (or whole-phrase) match, so "elf" does not fire on "myself". */
const has = (hay: string, words: string[]) =>
  words.some((w) => new RegExp(`(^|[^a-z])${w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`, 'i').test(hay));

/** "a red bike." -> "red bike"; strips braces so a child's text can't touch the templates. */
export function cleanWish(raw: string): string {
  return raw
    .replace(/[{}<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(i want|i would like|i'd like|please)\s+/i, '')
    .replace(/^(a|an|the|some|my|another)\s+/i, '')
    .replace(/[.!?,;]+$/, '')
    .slice(0, 60)
    .replace(/.+/, youForm);
}

/** The child's own words, turned to face them: "my sister" -> "your sister". */
export function youForm(text: string): string {
  const map: Record<string, string> = { my: 'your', me: 'you', myself: 'yourself', mine: 'yours', i: 'you', "i'm": "you're", our: 'your', us: 'you', we: 'you' };
  return text.replace(/\b(my|me|myself|mine|i'm|i|our|us|we)\b/gi, (w) => map[w.toLowerCase()] ?? w);
}

/**
 * A kind deed, ready for "When I read that you {deed}". The form asks
 * "I was kind when I ...", so most answers are verb phrases ("helped my
 * sister"); answers that start some other way ("My brother and I ...")
 * come back as null and get quoted instead.
 */
export function cleanDeed(raw: string): string | null {
  let t = raw
    .replace(/[{}<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?,;]+$/, '')
    .slice(0, 80);
  if (t.length < 3) return '';
  t = t.replace(/^i\s+(have|'ve)\s+/i, 'have ')
    .replace(/^i've\s+/i, 'have ')
    .replace(/^i\s+was\b/i, 'were')
    .replace(/^i\s+am\b/i, 'are')
    .replace(/^i'm\b/i, 'are')
    .replace(/^i\s+/i, '')
    .replace(/^was\b/i, 'were')
    .replace(/^am\b/i, 'are');
  if (/^(my|our|me|we|he|she|they|the|a|an|mom|mum|dad|grandma|grandpa|it|this|that)\b/i.test(t)) return null;
  return youForm(t.charAt(0).toLowerCase() + t.slice(1));
}

export function wishKind(wish: string): WishKey {
  // "2 puppies" -> "2 puppy", "red bikes" -> "red bike", so plurals find their group.
  const w = ` ${wish.toLowerCase().replace(/ies\b/g, 'y').replace(/([^s])s\b/g, '$1')} `;
  for (const [key, words] of WISH_WORDS) if (has(w, words) || has(` ${wish.toLowerCase()} `, words)) return key;
  return 'other';
}

function fill(t: string, v: Record<string, string>) {
  const out = t.replace(/\{(name|wish|deed|town)\}/g, (_, k: string) => v[k] ?? '');
  // Keep the child's own capitals ("iPad"), but start Santa's sentences with one.
  if (/^\{(wish|deed)\}/.test(t) && /^[a-z][A-Z]/.test(out)) return out;
  return out.charAt(0).toUpperCase() + out.slice(1);
}

export function composeReply(l: Letter): Reply {
  const name = l.name.trim() || 'friend';
  const town = l.town.trim() || 'your town';
  const rand = seeded(JSON.stringify([name, town, l.deed, l.wishes, l.note]));
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
  const vars = { name, town, wish: '', deed: '' };
  const parts: ReplyPart[] = [];

  parts.push({ kind: 'opener', text: fill(pick(bank.openers), vars) });

  const note = ` ${l.note.toLowerCase()} `;
  const everything = ` ${[l.note, l.deed, ...l.wishes].join(' . ').toLowerCase()} `;

  // A child who may be unsafe gets a gentle, serious reply: no jokes about the
  // wishes or the deed, just warmth and a pointer to a trusted grown-up.
  if (has(everything, CARE_WORDS)) {
    parts.push({ kind: 'care', text: CARE_LINE });
    parts.push({ kind: 'feeling', text: fill(pick(bank.feelings.worried), vars) });
    parts.push({ kind: 'closer', text: 'You are brave and you are loved. I am sending you the biggest, warmest hug from the North Pole.' });
    return { parts, ps: { who: 'Rudolph', text: fill('P.S. from Rudolph: I keep my nose glowing so nobody is ever in the dark alone. That includes you, {name}.', vars) } };
  }

  const deed = cleanDeed(l.deed);
  if (deed === null) {
    const quoted = l.deed.replace(/[{}<>]/g, '').replace(/\s+/g, ' ').trim().replace(/[.!?,;]+$/, '').slice(0, 80);
    parts.push({ kind: 'kindness', text: `You told me: \u201c${quoted}.\u201d That is exactly the kind of thing that makes my sleigh bells ring!` });
  } else if (deed.length >= 3) {
    parts.push({ kind: 'kindness', text: fill(pick(bank.kindness), { ...vars, deed }) });
  }

  const used = new Set<string>();
  for (const raw of l.wishes.slice(0, 3)) {
    const wish = cleanWish(raw);
    if (wish.length < 2 || !/[\p{L}\p{N}]/u.test(wish)) continue;
    const kind = wishKind(wish);
    const options = bank.wishes[kind].filter((t) => !used.has(t));
    const t = pick(options.length ? options : bank.wishes.other);
    used.add(t);
    parts.push({ kind: 'wish', text: fill(t, { ...vars, wish }) });
  }

  const questions = QUESTION_WORDS.filter(([, w]) => has(note, w)).slice(0, 2);
  for (const [k] of questions) parts.push({ kind: 'answer', text: fill(pick(bank.questions[k]), vars) });

  if (deed !== null && deed.length < 3) parts.push({ kind: 'kindness', text: fill(pick(bank.kindness_none), vars) });

  // Feelings come last, just before goodbye, so a sad or missing line is never
  // followed by a joke. Someone the child misses is named back to them.
  // Happy feelings first; the tender one is the last thing before goodbye.
  const feelings = FEELING_WORDS.filter(([, w]) => has(everything, w)).slice(0, 2)
    .sort((x, y) => Number(x[0] !== 'excited') - Number(y[0] !== 'excited'));
  const missed = l.note.match(/\bmiss(?:ing)? my ([a-z][a-z' -]{1,20}?)(?=[.,!?;]|\s+(?:and|so|a lot|very|too)\b|$)/i)?.[1]?.trim();
  for (const [k] of feelings) {
    const line = fill(pick(bank.feelings[k]), vars);
    const safe = missed && !/\d|[<>{}]/.test(missed) ? (missed === missed.toUpperCase() ? missed.toLowerCase() : missed) : '';
    parts.push({ kind: 'feeling', text: k === 'missing' && safe ? `I know you miss your ${safe}. ${line}` : line });
  }

  parts.push({ kind: 'closer', text: fill(pick(bank.closers), vars) });

  const team = Object.keys(bank.ps) as PsKey[];
  const who: PsKey = rand() < 0.4 ? 'rudolph' : pick(team);
  return { parts, ps: { who: who.charAt(0).toUpperCase() + who.slice(1), text: fill(pick(bank.ps[who]), vars) } };
}
