/**
 * The team: Rudolph out in front, then the eight reindeer from the 1823
 * poem. Each one's favourite star is a real star a child can find.
 */
import type { ReindeerName } from './route';

export interface Reindeer {
  name: ReindeerName;
  job: string;
  star: string;
  starTip: string;
  quirk: string;
  /** Pre-flight readiness, percent (Rudolph is always ready). */
  ready: number;
}

export const REINDEER: Reindeer[] = [
  {
    name: 'Rudolph', job: 'Lead reindeer and lamp',
    star: 'Polaris, the North Star',
    starTip: 'Face north. Polaris is not the brightest star, but it is the one that stays still while every other star circles around it.',
    quirk: 'His nose glows bright red, so the team can find its way through fog, snow and cloud. A little shy, very brave.',
    ready: 100,
  },
  {
    name: 'Dasher', job: 'Speed coach',
    star: 'Sirius, the brightest star at night',
    starTip: 'Look low in the south-east after dinner for a star that twinkles every colour.',
    quirk: 'Wears a blue racing scarf and times every lap with a pocket-watch.',
    ready: 97,
  },
  {
    name: 'Dancer', job: 'Smooth landings',
    star: 'Vega',
    starTip: 'Vega sets in the north-west early on winter evenings, sparkling blue-white.',
    quirk: 'Twirls once before every landing so the bells on her ankles jingle "hello".',
    ready: 95,
  },
  {
    name: 'Prancer', job: 'Rooftop balance',
    star: 'Capella',
    starTip: 'High in the north-east on Christmas Eve: a bright golden star.',
    quirk: 'Can stand on one hoof on the pointiest roof. Very proud of it.',
    ready: 96,
  },
  {
    name: 'Vixen', job: 'Map reader',
    star: 'Aldebaran, the eye of Taurus',
    starTip: 'Look east for an orange star near a little V of stars, and the Seven Sisters just above it.',
    quirk: 'Carries a brass compass and never, ever gets lost.',
    ready: 98,
  },
  {
    name: 'Comet', job: 'Weather scout',
    star: 'Betelgeuse',
    starTip: 'Find the three stars of Orion\'s Belt; the orange star above them is Betelgeuse.',
    quirk: 'Flies ahead in pilot goggles to check for clouds and snow.',
    ready: 94,
  },
  {
    name: 'Cupid', job: 'Cookie inspector',
    star: 'Rigel',
    starTip: 'Below Orion\'s Belt, a bright blue-white star: that is Rigel.',
    quirk: 'Checks that every plate of cookies has been thanked for. Loves carrots best.',
    ready: 99,
  },
  {
    name: 'Donner', job: 'Strongest puller',
    star: 'Procyon',
    starTip: 'East of Orion, rising after dark: a cream-white star called Procyon.',
    quirk: 'Pulls the heavy back of the sleigh in a thick green scarf.',
    ready: 93,
  },
  {
    name: 'Blitzen', job: 'Lightning-fast turns',
    star: 'Pollux',
    starTip: 'Two bright stars side by side in the east are the Twins. Pollux is the golden one.',
    quirk: 'Zig-zags around chimneys faster than you can blink.',
    ready: 95,
  },
];

export const reindeerByName = Object.fromEntries(REINDEER.map((r) => [r.name, r])) as Record<ReindeerName, Reindeer>;
