/**
 * Maps game concepts to Kenney models. All kits are CC0 (kenney.nl).
 * Sizes were measured with `experiments/inspect-glb.mjs`: a hex tile is 1.0 wide (pointy-top), 0.2 thick.
 * `scale` normalises kits to that size: trees are ~1.7 tall in Nature Kit, characters ~0.7 in Mini Characters.
 * `scripts/copy-assets.mjs` greps the calls to the `m` helper below, so keep that exact shape.
 */
export type Kit = 'hexagon' | 'nature' | 'characters' | 'survival'
export type PlaceholderShape = 'hex' | 'box' | 'cone' | 'sphere'

export interface ModelDef {
  kit: Kit
  file: string
  scale: number
  /** Name of the clip to loop, if the model has animations. */
  anim?: string
  /** Shown while the model is missing or loading, so the game always runs. */
  placeholder: { shape: PlaceholderShape; color: number; size: number }
}

const m = (
  kit: Kit,
  file: string,
  scale: number,
  placeholder: ModelDef['placeholder'],
  anim?: string,
): ModelDef => ({ kit, file, scale, placeholder, anim })

export const catalog = {
  // Terrain (Hexagon Kit)
  'tile.meadow': m('hexagon', 'grass', 1, { shape: 'hex', color: 0x7cc35a, size: 1 }),
  'tile.forest': m('hexagon', 'grass-forest', 1, { shape: 'hex', color: 0x3f8f4a, size: 1 }),
  'tile.hill': m('hexagon', 'grass-hill', 1, { shape: 'hex', color: 0x8ccf6a, size: 1 }),
  'tile.rocks': m('hexagon', 'stone-rocks', 1, { shape: 'hex', color: 0x9a9a9a, size: 1 }),
  'tile.mountain': m('hexagon', 'stone-mountain', 1, { shape: 'hex', color: 0x7d7d85, size: 1 }),
  'tile.water': m('hexagon', 'water', 1, { shape: 'hex', color: 0x4aa3df, size: 1 }),
  'tile.field': m('hexagon', 'dirt', 1, { shape: 'hex', color: 0x9b6b3f, size: 1 }),

  // Props (Nature Kit)
  'tree.pine': m('nature', 'tree_pineDefaultA', 0.4, { shape: 'cone', color: 0x2f7d3a, size: 0.4 }),
  'tree.oak': m('nature', 'tree_default', 0.4, { shape: 'sphere', color: 0x4c9a3c, size: 0.4 }),
  'rock.large': m('nature', 'rock_largeA', 0.6, { shape: 'sphere', color: 0x888888, size: 0.3 }),
  'field.wheat': m('nature', 'crops_wheatStageB', 0.8, { shape: 'box', color: 0xe3c04a, size: 0.3 }),

  // Buildings (Hexagon Kit: ready-made one-hex buildings; Fantasy Town Kit is modular walls and roofs)
  'building.hq': m('hexagon', 'building-castle', 1, { shape: 'box', color: 0xc9a66b, size: 0.8 }),
  'building.woodcutter': m('hexagon', 'building-cabin', 1, { shape: 'box', color: 0x8b5a2b, size: 0.7 }),
  'building.sawmill': m('hexagon', 'dirt-lumber', 1, { shape: 'box', color: 0xa0723c, size: 0.7 }),
  'building.quarry': m('hexagon', 'building-mine', 1, { shape: 'box', color: 0x777777, size: 0.7 }),
  'building.mill': m('hexagon', 'building-mill', 1, { shape: 'box', color: 0xe8e0c8, size: 0.7 }, 'animation'),
  'building.bakery': m('hexagon', 'building-house', 1, { shape: 'box', color: 0xd98c5f, size: 0.7 }),
  'building.watchtower': m('hexagon', 'building-tower', 1, { shape: 'box', color: 0xb0b0c0, size: 0.6 }),

  // Settlers (Mini Characters)
  'character.carrier': m('characters', 'character-male-a', 0.7, { shape: 'cone', color: 0xe06666, size: 0.3 }, 'walk'),
  'character.worker': m('characters', 'character-worker', 0.7, { shape: 'cone', color: 0xe0a030, size: 0.3 }, 'idle'),

  // Carried items (Survival Kit)
  'item.log': m('survival', 'resource-wood', 1.6, { shape: 'box', color: 0x8b5a2b, size: 0.12 }),
  'item.plank': m('survival', 'resource-planks', 0.8, { shape: 'box', color: 0xd9b36c, size: 0.12 }),
  'item.stone': m('survival', 'resource-stone', 1.6, { shape: 'box', color: 0x999999, size: 0.12 }),
  'item.sack': m('survival', 'box', 0.6, { shape: 'box', color: 0xcfae7a, size: 0.12 }),
  'item.bread': m('survival', 'barrel', 0.5, { shape: 'box', color: 0xd9a24a, size: 0.12 }),
} satisfies Record<string, ModelDef>

export type ModelKey = keyof typeof catalog
