import type { BuildingType, Item } from './balance'

/** What settlers say. Light, cozy, never mean. Keep every line unique (tests check it). */
export const BARKS: Record<BuildingType, string[]> = {
  woodcutter: [
    'This tree is extra stubborn today.',
    'Timber! ...I always wanted to say that.',
    'I talk to the trees. They never answer.',
    'My axe and I have an understanding.',
    'Sawdust in my sandwich again.',
    'One more log, then a short break. Probably.',
  ],
  sawmill: [
    'Logs in, planks out. Magic, basically.',
    'I measured twice and cut once. Mostly.',
    'This plank is a little bit wonky. Charming.',
    'Mind the splinters!',
    'Bzzzzzt! That is the sound of progress.',
    'I have all ten fingers. Let us keep it that way.',
  ],
  quarry: [
    'Rocks. Rocks everywhere. I love it.',
    'This stone has a lot of personality.',
    'Tap, tap, tap. Very relaxing.',
    'I am not stuck between a rock and a hard place. I chose it.',
    'Another one for the pile!',
    'Gravel today, glory tomorrow.',
  ],
  mill: [
    'Round and round we go.',
    'Flour on my nose again, am I right?',
    'The wheat was fine. The wheat was lovely.',
    'Grinding is a lifestyle.',
    'Windmills are just very slow fans.',
    'Today I am a little bit floury.',
  ],
  bakery: [
    'Fresh bread! Mostly fresh. Fresh-ish.',
    'Warm bread solves most problems.',
    'I only taste-test for safety.',
    'The oven and I are on good terms today.',
    'Crust is the best part. Do not argue.',
    'Crumbs are a tax I pay myself.',
  ],
  watchtower: [
    'I can see my house from here. Oh wait, no.',
    'All quiet. Suspiciously cozy.',
    'Nothing to report except clouds.',
    'The view is great. The stairs, less so.',
    'Is that a bird or a very small cloud?',
    'I am on duty. Do not disturb the duty.',
  ],
}

export const CARRIER_BARKS = [
  'I carry, therefore I am.',
  'Heavy? No. Just very enthusiastic.',
  'Are we there yet? I am the one carrying.',
  'Left foot, right foot, repeat.',
  'My back says hello.',
  'Nice road. Would walk again.',
  'I was told there would be snacks.',
  'Delivery for... someone. Probably.',
  'If I drop it, it was a short-cut.',
  'Fetch and carry, fetch and carry. Poetry.',
  'Somebody has to move the stuff.',
  'This is a nice day for walking.',
]

/** `{item}` becomes the plural-ish name of what is missing (see ITEM_NOUN). */
export const MISSING_BARKS = [
  'Out of {item}. Awkward.',
  'No {item}. I am just standing here, looking busy.',
  'Is anybody bringing {item}? Anybody?',
  'I would work, but there are no {item}.',
  '{item}? Never heard of her. I wish I had some.',
]

export const ITEM_NOUN: Record<Item, string> = { log: 'logs', plank: 'planks', stone: 'stone', grain: 'grain', flour: 'flour', bread: 'bread' }

export const pick = <T>(list: T[], rng: () => number): T => list[Math.floor(rng() * list.length)]
export const missingBark = (item: Item, rng: () => number) => pick(MISSING_BARKS, rng).replace('{item}', ITEM_NOUN[item])
