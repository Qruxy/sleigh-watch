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
}

export const REINDEER: Reindeer[] = [
  {
    name: 'Rudolph', job: 'Lead reindeer and lamp',
    treat: 'A crunchy carrot, cut into coins',
    treatTip: 'Leave one carrot by the door. He likes the pointy end best.',
    quirk: 'His nose glows bright red, so the team can find its way through fog, snow and cloud. A little shy, very brave.',
    ready: 100,
  },
  {
    name: 'Dasher', job: 'Speed coach',
    treat: 'Apple slices',
    treatTip: 'A few thin slices on a plate. Dasher eats them in one gulp, because Dasher is always in a hurry.',
    quirk: 'Wears a blue racing scarf and times every lap with a pocket-watch.',
    ready: 97,
  },
  {
    name: 'Dancer', job: 'Smooth landings',
    treat: 'Oats with a sprinkle of cinnamon',
    treatTip: 'A small bowl of oats. Dancer says cinnamon makes her hooves feel twinkly.',
    quirk: 'Twirls once before every landing so the bells on her ankles jingle "hello".',
    ready: 95,
  },
  {
    name: 'Prancer', job: 'Rooftop balance',
    treat: 'Frozen blueberries',
    treatTip: 'A handful of berries in a cup. Prancer balances the cup on his nose first, just for fun.',
    quirk: 'Can stand on one hoof on the pointiest roof. Very proud of it.',
    ready: 96,
  },
  {
    name: 'Vixen', job: 'Map reader',
    treat: 'A pear, cut in half',
    treatTip: 'Half a pear on the windowsill. Vixen reads your map while she munches.',
    quirk: 'Carries a brass compass and never, ever gets lost.',
    ready: 98,
  },
  {
    name: 'Comet', job: 'Weather scout',
    treat: 'Fresh snow with a mint leaf',
    treatTip: 'A bowl of snow or an ice cube with a mint leaf. Comet calls it a reindeer smoothie.',
    quirk: 'Flies ahead in pilot goggles to check for clouds and snow.',
    ready: 94,
  },
  {
    name: 'Cupid', job: 'Cookie inspector',
    treat: 'Celery sticks',
    treatTip: 'Two celery sticks crossed like a heart. Cupid always says thank you.',
    quirk: 'Checks that every plate of cookies has been thanked for. Loves carrots best.',
    ready: 99,
  },
  {
    name: 'Donner', job: 'Strongest puller',
    treat: 'A whole sweet potato',
    treatTip: 'Donner pulls the heaviest sack, so he gets the biggest snack. Leave it whole!',
    quirk: 'Pulls the heavy back of the sleigh in a thick green scarf.',
    ready: 93,
  },
  {
    name: 'Blitzen', job: 'Lightning-fast turns',
    treat: 'Sugar snap peas',
    treatTip: 'A little pile of peas. Blitzen eats them so fast you only hear a crunch and a zoom.',
    quirk: 'Zig-zags around chimneys faster than you can blink.',
    ready: 95,
  },
];

export const reindeerByName = Object.fromEntries(REINDEER.map((r) => [r.name, r])) as Record<ReindeerName, Reindeer>;
