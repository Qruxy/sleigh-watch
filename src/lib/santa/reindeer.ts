/**
 * The team: Rudolph out in front, then the eight reindeer from the 1823
 * poem. Each one has a favourite snack a family can leave out on Christmas Eve.
 */
import type { ReindeerName } from './route';

export interface Reindeer {
  name: ReindeerName;
  job: string;
  treat: string;
  treatTip: string;
  quirk: string;
  /** Pre-flight readiness, percent (Rudolph is always ready). */
  ready: number;
  /**
   * What they say when you meet them in the stable. Each is a line already
   * recorded in their own voice (the radio's talk-back and pre-flight lines),
   * so it must match lib/voice-clips.json word for word.
   */
  hello: string;
  /** Where the nose is in their portrait (reindeer-<name>.webp), % of width and height: the glow sits there. */
  nose: [number, number];
}

export const REINDEER: Reindeer[] = [
  {
    name: 'Rudolph', job: 'Lead reindeer and lamp',
    treat: 'A crunchy carrot, cut into coins',
    treatTip: 'Leave one carrot by the door. He likes the pointy end best.',
    quirk: 'His nose glows bright red, so the team can find its way through fog, snow and cloud. A little shy, very brave.',
    ready: 100,
    hello: 'Rudolph here! My nose is shiny and ready.',
    nose: [75, 44],
  },
  {
    name: 'Dasher', job: 'Speed coach',
    treat: 'Apple slices',
    treatTip: 'A few thin slices on a plate. Dasher eats them in one gulp, because Dasher is always in a hurry.',
    quirk: 'Wears a blue racing scarf and times every lap with a pocket-watch.',
    ready: 97,
    hello: 'Dasher here, running laps in the snow. Wheee! Over.',
    nose: [78, 47],
  },
  {
    name: 'Dancer', job: 'Smooth landings',
    treat: 'Oats with a sprinkle of cinnamon',
    treatTip: 'A small bowl of oats. Dancer says cinnamon makes her hooves feel twinkly.',
    quirk: 'Twirls once before every landing so the bells on her ankles jingle "hello".',
    ready: 95,
    hello: 'I am practising my rooftop tiptoes. Tip, tip, tap. Shhh!',
    nose: [72, 45],
  },
  {
    name: 'Prancer', job: 'Rooftop balance',
    treat: 'Frozen blueberries',
    treatTip: 'A handful of berries in a cup. Prancer balances the cup on his nose first, just for fun.',
    quirk: 'Can stand on one hoof on the pointiest roof. Very proud of it.',
    ready: 96,
    hello: 'Prancer here! I just balanced on one hoof for ten whole seconds.',
    nose: [67, 37],
  },
  {
    name: 'Vixen', job: 'Map reader',
    treat: 'A pear, cut in half',
    treatTip: 'Half a pear on the windowsill. Vixen reads your map while she munches.',
    quirk: 'Carries a brass compass and never, ever gets lost.',
    ready: 98,
    hello: 'Vixen reading the map. I found your town. It has a gold star!',
    nose: [69, 45],
  },
  {
    name: 'Comet', job: 'Weather scout',
    treat: 'Fresh snow with a mint leaf',
    treatTip: 'A bowl of snow or an ice cube with a mint leaf. Comet calls it a reindeer smoothie.',
    quirk: 'Flies ahead in pilot goggles to check for clouds and snow.',
    ready: 94,
    hello: 'Comet with the weather: a little snow, a lot of stars. Over and out.',
    nose: [64, 48],
  },
  {
    name: 'Cupid', job: 'Cookie inspector',
    treat: 'Celery sticks',
    treatTip: 'Two celery sticks crossed like a heart. Cupid always says thank you.',
    quirk: 'Checks that every plate of cookies has been thanked for. Loves carrots best.',
    ready: 99,
    hello: 'Cupid here. I am counting cookies. One, two… I ate one. Oops!',
    nose: [69, 47],
  },
  {
    name: 'Donner', job: 'Strongest puller',
    treat: 'A whole sweet potato',
    treatTip: 'Donner pulls the heaviest sack, so he gets the biggest snack. Leave it whole!',
    quirk: 'Pulls the heavy back of the sleigh in a thick green scarf.',
    ready: 93,
    hello: 'Donner here! I just pulled the empty sleigh around the stable to warm up.',
    nose: [67, 39],
  },
  {
    name: 'Blitzen', job: 'Lightning-fast turns',
    treat: 'Sugar snap peas',
    treatTip: 'A little pile of peas. Blitzen eats them so fast you only hear a crunch and a zoom.',
    quirk: 'Zig-zags around chimneys faster than you can blink.',
    ready: 95,
    hello: 'Blitzen here. Did you know I can turn faster than a snowflake falls?',
    nose: [69, 42],
  },
];

export const reindeerByName = Object.fromEntries(REINDEER.map((r) => [r.name, r])) as Record<ReindeerName, Reindeer>;
