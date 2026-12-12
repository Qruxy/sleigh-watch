/**
 * Who says what when Santa and an elf read a child's letter aloud, and when
 * Santa reads his reply. The child's own words are read word for word; the
 * elves react, and nobody promises a present.
 */
import type { Line } from '@/lib/voice';
import type { Letter, Reply } from './compose';

const tidy = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/[.!?,;:\s]+$/, '');

function list(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Santa reading the child's letter, with an elf at his elbow. */
export function letterScript(l: Letter): Line[] {
  const name = tidy(l.name) || 'a Sleigh Spotter';
  const town = tidy(l.town);
  const deed = tidy(l.deed);
  const wishes = l.wishes.map(tidy).filter(Boolean);
  const note = l.note.trim();
  const lines: Line[] = [
    { who: 'elf', text: `Santa! Santa! A new letter just came in from ${name}${town ? ` in ${town}` : ''}!` },
    { who: 'santa', text: 'Ho ho ho! Let me put on my reading glasses.' },
    { who: 'santa', text: `Dear Santa. My name is ${name}.` },
  ];
  if (deed) {
    lines.push({ who: 'santa', text: `This year I was kind when I ${deed}.` });
    lines.push({ who: 'elf', text: 'Aww! That is so kind!' });
  }
  if (wishes.length) {
    lines.push({ who: 'santa', text: `For Christmas I would love ${list(wishes)}.` });
    lines.push({ who: 'elf', text: `Ooh, ${wishes[0]}! I will pin this letter on the big board right away!` });
  }
  if (note) {
    lines.push({ who: 'santa', text: note });
    if (/\?\s*$/.test(note)) lines.push({ who: 'santa', text: 'What a good question. I will answer it in my letter.' });
  }
  lines.push({ who: 'santa', text: `Love, ${name}.` });
  lines.push({ who: 'santa', text: `What a wonderful letter. Thank you, ${name}. Merry Christmas!` });
  return lines;
}

/** Santa reading his own reply; the reindeer reads the P.S. */
export function replyScript(reply: Reply): Line[] {
  return [
    ...reply.parts.map((p) => ({ who: 'santa' as const, text: p.text })),
    { who: 'santa', text: 'Love, Santa.' },
    { who: 'reindeer', text: reply.ps.text },
  ];
}
