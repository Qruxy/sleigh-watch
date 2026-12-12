/**
 * Scout elf set-ups for grown-ups. Our own felt scout elf; any family elf doll
 * works. Every idea uses things most homes already have, and none needs a
 * purchase. `mins` is set-up time after bedtime.
 */
export type ElfKind = 'silly' | 'kind' | 'crafty' | 'breakfast' | 'magic';

export interface ElfIdea {
  id: string;
  img: string;
  title: string;
  kind: ElfKind;
  mins: number;
  need: string;
  how: string;
  /** A short note the elf can leave beside the scene, for grown-ups to copy out. */
  note?: string;
}

export const KINDS: { id: ElfKind | 'all' | 'quick'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'quick', label: '5 minutes or less' },
  { id: 'silly', label: 'Silly' },
  { id: 'kind', label: 'Kindness' },
  { id: 'crafty', label: 'Crafty' },
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'magic', label: 'North Pole magic' },
];

export const ELF_IDEAS: ElfIdea[] = [
  { id: 'zipline', img: 'idea-zipline', title: 'Zip-line zoom', kind: 'silly', mins: 5,
    need: 'Ribbon or string, a candy cane, two chairs',
    how: 'Stretch the ribbon between two chair backs. Hook the candy cane over it and hang your elf from the cane, arms out, mid-zoom.' },
  { id: 'marshmallow-bath', img: 'idea-marshmallow-bath', title: 'Marshmallow bubble bath', kind: 'silly', mins: 3,
    need: 'A mug, mini marshmallows',
    how: 'Fill a mug with mini marshmallows and sit the elf in it, leaning back, with one marshmallow balanced on its head like a shower cap.',
    note: 'Long night of flying. Needed a soak! Back to work tomorrow.' },
  { id: 'tp-snowman', img: 'idea-tp-snowman', title: 'Toilet-roll snowman', kind: 'crafty', mins: 5,
    need: 'Three toilet rolls, a scarf or ribbon, paper',
    how: 'Stack three rolls, wrap a scarf round the middle one and tape on a paper face. The elf stands beside it looking very proud.',
    note: 'No snow here, so I made my own!' },
  { id: 'fishing', img: 'idea-fishing', title: 'Gone fishing', kind: 'silly', mins: 5,
    need: 'A bowl, fish-shaped crackers or cut-out paper fish, string, a pencil',
    how: 'Tie string to a pencil for a fishing rod. Fill a bowl with crackers or paper fish and sit the elf on the rim, rod in hand.' },
  { id: 'snow-angel', img: 'idea-snow-angel', title: 'Flour snow angel', kind: 'silly', mins: 5,
    need: 'A baking tray, a little flour, a whisk',
    how: 'Sprinkle flour on the tray (not the floor!), lay the elf down and wiggle its arms and legs. Leave the whisk beside it, as if it got carried away.' },
  { id: 'lights-tangle', img: 'idea-lights-tangle', title: 'Tangled in the lights', kind: 'silly', mins: 3,
    need: 'A spare strand of fairy lights (switched off)',
    how: 'Loosely wrap the elf in an unplugged strand of lights near the tree, one arm free and waving, as if decorating went a bit wrong.',
    note: 'Help! I was only trying to make it sparkle.' },
  { id: 'toothbrush-selfie', img: 'idea-toothbrush-selfie', title: 'Toothbrush selfie', kind: 'silly', mins: 3,
    need: 'The toothbrush cup, a toy phone or a paper rectangle',
    how: 'Prop the elf beside the toothbrushes holding a "phone" at arm’s length, as if taking a selfie with the whole toothbrush family.',
    note: 'Sparkly teeth check! Two minutes, top and bottom.' },
  { id: 'snowball-fight', img: 'idea-snowball-fight', title: 'Marshmallow snowball fight', kind: 'silly', mins: 10,
    need: 'Mini marshmallows or cotton balls, a few toys, sugar cubes or books for a fort',
    how: 'Build a small fort, line up toys on the other side and scatter marshmallow "snowballs" between them. The elf is mid-throw.' },
  { id: 'story-time', img: 'idea-story-time', title: 'Bedtime story for the toys', kind: 'kind', mins: 5,
    need: 'A small book, a few soft toys',
    how: 'Sit the toys in a row and the elf in front with an open book, as if reading them a bedtime story.',
    note: 'The toys asked for one more chapter. Can you read them the next one tonight?' },
  { id: 'crayons', img: 'idea-crayons', title: 'A picture for someone', kind: 'kind', mins: 5,
    need: 'Paper, crayons',
    how: 'Lay the elf on a sheet of paper with crayons around it and a half-finished drawing of a heart. Leave a note asking your child to finish it for someone they love.',
    note: 'I started it. Can you finish it and give it to someone special?' },
  { id: 'kindness-jar', img: 'idea-kindness-jar', title: 'Kindness jar', kind: 'kind', mins: 5,
    need: 'A jar, paper hearts or slips',
    how: 'The elf sits by an empty jar with a few paper hearts. Each kind thing your child does today earns a heart in the jar.',
    note: 'Every kind thing you do today gets a heart. Let’s fill it up!' },
  { id: 'bird-treat', img: 'idea-bird-treat', title: 'A treat for the birds', kind: 'kind', mins: 10,
    need: 'A pinecone, a little peanut butter or lard, birdseed, string',
    how: 'Set out the pinecone, string and seed with the elf, and a note asking your child to make a winter treat for the birds together (check for nut allergies).',
    note: 'The birds get cold too. Can we make them a snack today?' },
  { id: 'scroll', img: 'idea-scroll', title: 'A message from Santa', kind: 'kind', mins: 3,
    need: 'Paper, ribbon',
    how: 'Write one kind thing your child did today, roll it up and tie it with ribbon. The elf holds it out for the morning.' },
  { id: 'snowflakes', img: 'idea-snowflakes', title: 'Paper snowflake storm', kind: 'crafty', mins: 15,
    need: 'Paper, scissors',
    how: 'Cut a few paper snowflakes and scatter them around the elf, scissors beside it. Leave a folded square ready for your child to cut their own.',
    note: 'I made a snowstorm! Your turn: fold, snip, open.' },
  { id: 'sock-puppets', img: 'idea-sock-puppets', title: 'Sock puppet show', kind: 'crafty', mins: 10,
    need: 'A shoebox, two odd socks, buttons or paper eyes',
    how: 'Turn a shoebox on its side as a stage. Put two sock puppets on it and the elf in the front row with a paper "ticket".',
    note: 'Showtime after dinner! I saved you the best seat.' },
  { id: 'candy-lane', img: 'idea-candy-lane', title: 'Candy cane lane', kind: 'crafty', mins: 5,
    need: 'A few candy canes, a strip of paper',
    how: 'Stand candy canes along a hallway or shelf like little lampposts (a blob of play dough holds them up). The elf is halfway down the lane.' },
  { id: 'pancakes', img: 'idea-pancakes', title: 'Pancake surprise', kind: 'breakfast', mins: 5,
    need: 'Breakfast plate, a drop of food colouring (optional)',
    how: 'The elf sits by the breakfast plates with a note saying it asked the cook for North Pole pancakes. A drop of green or red colouring in the batter does the rest.',
    note: 'I asked for North Pole pancakes. Hope you like them!' },
  { id: 'sock-sleep', img: 'idea-sock-sleep', title: 'Sleepy sock', kind: 'silly', mins: 2,
    need: 'A clean sock, a cotton ball',
    how: 'Tuck the elf into a sock like a sleeping bag with a cotton-ball pillow. Perfect for a tired-grown-up night.',
    note: 'Shhh. Big night of flying. Five more minutes.' },
  { id: 'mailbox', img: 'idea-mailbox', title: 'Tiny North Pole mailbox', kind: 'magic', mins: 10,
    need: 'A small box, red paper or paint, a folded note',
    how: 'Wrap the box in red and cut a letter slot. The elf sits on top with a note: “Letters for Santa go here. I fly them north every night.”' },
  { id: 'photo', img: 'idea-photo', title: 'Postcard from the workshop', kind: 'magic', mins: 5,
    need: 'A printed North Pole Cam picture',
    how: 'Print one of your North Pole Cam pictures (from the cameras further up this page) and prop it in the elf’s arms, as if it brought back proof from Santa’s office.' },
  { id: 'hoofprints', img: 'idea-hoofprints', title: 'Hoofprints by the door', kind: 'magic', mins: 5,
    need: 'A little flour, a fork, a small bell',
    how: 'Press a fork’s back into a dusting of flour on a mat or tray to make little hoofprints leading to the door. Leave a bell beside them.',
    note: 'A reindeer came to check the runway. He dropped his bell!' },
  { id: 'magic-key', img: 'idea-magic-key', title: 'The magic key', kind: 'magic', mins: 5,
    need: 'An old key, a ribbon',
    how: 'Tie a ribbon to any old key. The elf holds it with a note: it is the key Santa uses at homes without a chimney. Hang it on the door on Christmas Eve.',
    note: 'No chimney? No problem. Hang this on the door on Christmas Eve.' },
  { id: 'eve-box', img: 'idea-eve-box', title: 'Christmas Eve box', kind: 'magic', mins: 10,
    need: 'A box, pyjamas, a book, cocoa',
    how: 'On the 23rd, the elf guards a wrapped box to open on Christmas Eve: cosy pyjamas, a story and cocoa for the night Santa flies.' },
  { id: 'reindeer-food', img: 'idea-reindeer-food', title: 'Reindeer snack trail', kind: 'magic', mins: 5,
    need: 'Oats, a carrot, a little flour',
    how: 'On Christmas Eve, lay a trail of oats from the door to a bowl with a carrot. In the morning, a bitten carrot and a floury hoof print say the reindeer came.' },
];

/** Quick ones that need no picture: a line each, for the busiest nights. */
export const QUICK_IDEAS: string[] = [
  'Sitting in the fridge holding the milk: “Brrr, just like home!”',
  'Riding a toy car round the bottom of the tree.',
  'Hiding inside a cereal box with only its hat showing.',
  'Doing a handstand against the fruit bowl.',
  'Wearing a bottle cap as a crown.',
  'Building a tower of plastic cups and perched on top.',
  'Hanging from a cupboard handle by a ribbon, waving.',
  'Playing hide-and-seek with a note: “Find me! I’m somewhere cold.”',
  'Sitting on the window sill with a note: “Watching for snow.”',
  'Leaving tiny footprints of flour across the counter.',
  'Making a paper-chain countdown to Christmas Eve.',
  'Tucked in with a favourite teddy, both asleep.',
  'Writing “Good morning!” on a banana with a pen.',
  'Sitting in the shoe rack with a note: “Who has the smelliest shoes?”',
  'Reading a recipe book: “Cookie research for Santa.”',
  'Hugging a photo of the family: “I tell Santa all about you.”',
];
