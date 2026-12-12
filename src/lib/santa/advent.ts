/**
 * Twenty-four advent doors, one per December morning. Each holds one small
 * thing a child can do, laugh at or know, said by someone from the North Pole.
 * Kept short enough to read aloud in one breath.
 */
export interface Door {
  day: number;
  who: string;
  /** Picture under /img (without extension). */
  img: string;
  kind: 'job' | 'joke' | 'secret';
  text: string;
  /** The punchline for a joke, shown after a tap. */
  answer?: string;
}

export const DOORS: Door[] = [
  { day: 1, who: 'Rudolph', img: 'reindeer-rudolph', kind: 'job', text: 'December is here! Today\'s job: find three red things in your house. Red is my favourite colour.' },
  { day: 2, who: 'Dasher', img: 'reindeer-dasher', kind: 'joke', text: 'What do reindeer hang on their Christmas trees?', answer: 'Horn-aments!' },
  { day: 3, who: 'The elves', img: 'elf-postman', kind: 'secret', text: 'Elf secret: the post office sorts letters by smell. Letters from kind children smell like cinnamon.' },
  { day: 4, who: 'Cupid', img: 'reindeer-cupid', kind: 'job', text: 'Today\'s job: give someone in your family a really big hug. Cupid will count it.' },
  { day: 5, who: 'Comet', img: 'reindeer-comet', kind: 'joke', text: 'What do you call a snowman in the summer?', answer: 'A puddle!' },
  { day: 6, who: 'Santa', img: 'santa-reading', kind: 'secret', text: 'Santa\'s secret: I read every letter twice. The first time with my glasses on, the second time with my heart.' },
  { day: 7, who: 'Dancer', img: 'reindeer-dancer', kind: 'job', text: 'Today\'s job: do a reindeer dance! Stomp, stomp, spin, and wiggle your antlers.' },
  { day: 8, who: 'Prancer', img: 'reindeer-prancer', kind: 'joke', text: 'Why was the snowman looking through the carrots?', answer: 'He was picking his nose!' },
  { day: 9, who: 'The elves', img: 'idea-zipline', kind: 'secret', text: 'Elf secret: the workshop has a slide from the toy room to the kitchen. It is the fastest way to cocoa.' },
  { day: 10, who: 'Vixen', img: 'reindeer-vixen', kind: 'job', text: 'Today\'s job: draw the North Pole. Do not forget the candy-cane pole in the middle!' },
  { day: 11, who: 'Donner', img: 'reindeer-donner', kind: 'joke', text: 'What is a reindeer\'s favourite game at parties?', answer: 'Stable tennis!' },
  { day: 12, who: 'Blitzen', img: 'reindeer-blitzen', kind: 'secret', text: 'Reindeer secret: we nap standing up, so we are always ready to fly. Blitzen snores the loudest.' },
  { day: 13, who: 'Santa', img: 'mailbox', kind: 'job', text: 'Today\'s job: write me a letter, if you have not yet. The snow owl is waiting by the window.' },
  { day: 14, who: 'Rudolph', img: 'reindeer-rudolph', kind: 'joke', text: 'Why did Rudolph get a gold star at reindeer school?', answer: 'Because he was so bright!' },
  { day: 15, who: 'The elves', img: 'workshop-village', kind: 'secret', text: 'Elf secret: the workshop chimney puffs out three puffs of smoke when a toy is finished. Puff, puff, puff!' },
  { day: 16, who: 'Dasher', img: 'reindeer-dasher', kind: 'job', text: 'Today\'s job: be speedy-kind! Tidy one thing before anyone asks you to.' },
  { day: 17, who: 'Comet', img: 'reindeer-comet', kind: 'joke', text: 'What do elves learn at school?', answer: 'The elf-abet!' },
  { day: 18, who: 'Cupid', img: 'reindeer-cupid', kind: 'secret', text: 'Reindeer secret: Cupid keeps a list of every carrot left out last year. It is a very long list.' },
  { day: 19, who: 'Santa', img: 'santa-reading', kind: 'job', text: 'Today\'s job: tell someone one thing you love about them. That is my favourite kind of present.' },
  { day: 20, who: 'Prancer', img: 'reindeer-prancer', kind: 'joke', text: 'What is Santa\'s favourite kind of music?', answer: 'Wrap music!' },
  { day: 21, who: 'Vixen', img: 'icon-moon', kind: 'secret', text: 'Tonight is the longest night of the year up north. The elves have a pyjama party to celebrate.' },
  { day: 22, who: 'Donner', img: 'idea-reindeer-food', kind: 'job', text: 'Today\'s job: plan the snack you will leave out for us. Look up each reindeer\'s favourite on this page!' },
  { day: 23, who: 'Blitzen', img: 'reindeer-blitzen', kind: 'joke', text: 'How does Santa keep track of all the fireplaces he visits?', answer: 'He keeps a log!' },
  { day: 24, who: 'Santa', img: 'sleigh-flying', kind: 'secret', text: 'It is Christmas Eve! The sleigh is packed and Rudolph is glowing. Watch the map, and be fast asleep when I reach your town.' },
];
