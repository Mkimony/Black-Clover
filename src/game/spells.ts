/**
 * Spell registry: every caster has a magic ATTRIBUTE, and every spell they cast
 * is derived from that attribute (element, projectile kind, pattern, shout).
 * One character = one attribute = a full moveset, like the anime.
 */

export type BoltKind = 'wind' | 'bronze' | 'dark' | 'fire' | 'ice' | 'water' | 'smoke' | 'crystal';

export type SpellPattern = 'single' | 'twin' | 'triple' | 'spread' | 'random';

export interface SpellBolt {
  kind: BoltKind;
  /** angle offset in radians; use 'rand' for a random small offset, 'randSide' for a random ±side offset */
  angle: number | 'rand' | 'randSide';
}

export interface SpellDef {
  /** Name shouted aloud, e.g. "Water Magic: Sea Dragon's Roar!" */
  name: string;
  /** What the spell does, shown for flavour / debug */
  kind: 'attack' | 'barrage' | 'area' | 'recovery';
  bolts: SpellBolt[];
  /** Expanding ring at the caster (hex colour) */
  ring?: { radius: number; color: number };
  /** Only usable when enemy hp is at or below this (percent). Omit for always. */
  hpBelow?: number;
  /** Only usable in this phase (Mars / Heath). Omit for any phase. */
  phase?: number;
  /** Seconds until the next cast. Defaults to the caster's baseCooldown. */
  cooldown?: number;
}

export interface CasterKit {
  id: string;
  name: string;
  /** Full attribute title, shown in the shout banner */
  attribute: string;
  color: string;
  baseCooldown: number;
  sfx: { freq: number; dur: number; wave: OscillatorType; vol: number };
  spells: SpellDef[];
}

const b = (kind: BoltKind, angle: SpellBolt['angle'] = 0): SpellBolt => ({ kind, angle });

export const CASTER_KITS: Record<string, CasterKit> = {
  yuno: {
    id: 'yuno',
    name: 'Yuno',
    attribute: 'Wind Magic',
    color: '#4ce6a6',
    baseCooldown: 1.48,
    sfx: { freq: 390, dur: 0.18, wave: 'triangle', vol: 0.06 },
    spells: [
      { name: 'Wind Creation Magic: Towering Tornado!', kind: 'attack', bolts: [b('wind', -0.18), b('wind', 0.18)] },
      { name: 'Wind Magic: Crescent Kamaitachi!', kind: 'attack', bolts: [b('wind', 'rand')] },
      {
        name: 'Wind Creation Magic: Spirit of Zephyr!',
        kind: 'barrage',
        hpBelow: 60,
        bolts: [b('wind', -0.26), b('wind', 0), b('wind', 0.26)],
      },
    ],
  },
  magna: {
    id: 'magna',
    name: 'Magna',
    attribute: 'Fire Magic',
    color: '#ff6b35',
    baseCooldown: 1.52,
    sfx: { freq: 210, dur: 0.22, wave: 'sawtooth', vol: 0.07 },
    spells: [
      { name: 'Fire Magic: Exploding Fireball!', kind: 'attack', bolts: [b('fire', 0)] },
      { name: 'Fire Magic: Vanishing Fireball!', kind: 'attack', bolts: [b('fire', 'randSide')] },
      { name: 'Fire Magic: Flame Roar Drive!', kind: 'attack', bolts: [b('fire', -0.14), b('fire', 0.14)] },
      {
        name: 'Fire Magic: Prison Fireball Volley!',
        kind: 'barrage',
        hpBelow: 62,
        bolts: [b('fire', -0.24), b('fire', 0), b('fire', 0.24)],
        ring: { radius: 1.15, color: 0xff6b35 },
      },
      {
        name: 'Fire Magic: Magnum Fireball Barrage!',
        kind: 'barrage',
        hpBelow: 42,
        bolts: [b('fire', -0.3), b('fire', -0.1), b('fire', 0.1), b('fire', 0.3)],
        ring: { radius: 1.3, color: 0xff8c2e },
      },
    ],
  },
  heath: {
    id: 'heath',
    name: 'Heath',
    attribute: 'Ice Magic',
    color: '#7fe4ff',
    baseCooldown: 1.52,
    sfx: { freq: 560, dur: 0.18, wave: 'sine', vol: 0.065 },
    spells: [
      { name: 'Ice Magic: Frost Fang!', kind: 'attack', bolts: [b('ice', 0), b('ice', 'randSide')] },
      { name: 'Ice Magic: Heavenly Ice Spears!', kind: 'attack', cooldown: 1.48, bolts: [b('ice', -0.16), b('ice', 0.16)] },
      { name: 'Ice Magic: Mist Needle Volley!', kind: 'attack', phase: 1, bolts: [b('ice', -0.22), b('ice', 0.22)] },
      {
        name: 'Ice Magic: Freezing Mist Barrage!',
        kind: 'barrage',
        phase: 2,
        cooldown: 1.62,
        bolts: [b('ice', -0.26), b('ice', 0), b('ice', 0.26)],
        ring: { radius: 1.2, color: 0x7fe4ff },
      },
      {
        name: 'Ice Magic: Endless Ice Spears!',
        kind: 'barrage',
        phase: 2,
        hpBelow: 40,
        cooldown: 1.72,
        bolts: [b('ice', -0.32), b('ice', -0.11), b('ice', 0.11), b('ice', 0.32)],
        ring: { radius: 1.4, color: 0xaef0ff },
      },
      {
        name: 'Ice Magic: Absolute Clockwork Hail!',
        kind: 'barrage',
        phase: 2,
        hpBelow: 34,
        cooldown: 1.68,
        bolts: [b('ice', -0.28), b('ice', 0), b('ice', 0.28)],
      },
    ],
  },
  noelle: {
    id: 'noelle',
    name: 'Noelle',
    attribute: 'Water Magic',
    color: '#3bb8ff',
    baseCooldown: 1.68,
    sfx: { freq: 310, dur: 0.2, wave: 'sine', vol: 0.065 },
    spells: [
      { name: 'Water Creation Magic: Sea Dragon’s Roar!', kind: 'attack', bolts: [b('water', -0.22), b('water', 0.22)] },
      { name: 'Water Magic: Tidal Surge!', kind: 'attack', bolts: [b('water', 0)] },
      { name: 'Water Magic: Erratic Vortex!', kind: 'barrage', bolts: [b('water', -0.32), b('water', 0), b('water', 0.32)] },
    ],
  },
  lotus: {
    id: 'lotus',
    name: 'Lotus',
    attribute: 'Smoke Magic',
    color: '#b8a4d4',
    baseCooldown: 1.58,
    sfx: { freq: 185, dur: 0.22, wave: 'sawtooth', vol: 0.06 },
    spells: [
      { name: 'Smoke Magic: Fallen Smoky Prison!', kind: 'area', bolts: [b('smoke', -0.22), b('smoke', 0.22)] },
      { name: 'Smoke Magic: King of the Fallen!', kind: 'barrage', bolts: [b('smoke', -0.28), b('smoke', 0), b('smoke', 0.28)] },
      { name: 'Smoke Magic: Smoke Veil Blade!', kind: 'attack', bolts: [b('smoke', 'rand')] },
      {
        name: 'Smoke Magic: Cursed Smoke Mirage!',
        kind: 'barrage',
        hpBelow: 55,
        bolts: [b('smoke', -0.3), b('smoke', 0), b('smoke', 0.3)],
        ring: { radius: 1.25, color: 0x7b56a8 },
      },
    ],
  },
  marsP1: {
    id: 'marsP1',
    name: 'Mars',
    attribute: 'Mineral Creation Magic',
    color: '#3de2ff',
    baseCooldown: 1.5,
    sfx: { freq: 490, dur: 0.2, wave: 'triangle', vol: 0.07 },
    spells: [
      { name: 'Mineral Creation Magic: Talos Lance!', kind: 'attack', bolts: [b('crystal', -0.16), b('crystal', 0.16)] },
      { name: 'Mineral Creation Magic: Harpe!', kind: 'attack', bolts: [b('crystal', 0), b('crystal', 'randSide')] },
      { name: 'Mineral Creation Magic: Titan Shard Wall!', kind: 'barrage', bolts: [b('crystal', -0.24), b('crystal', 0), b('crystal', 0.24)] },
    ],
  },
  marsP2: {
    id: 'marsP2',
    name: 'Mars',
    attribute: 'Mineral & Fire Magic',
    color: '#ff7645',
    baseCooldown: 1.58,
    sfx: { freq: 490, dur: 0.2, wave: 'triangle', vol: 0.07 },
    spells: [
      {
        name: 'Mineral & Fire Magic: Laevateinn!',
        kind: 'barrage',
        bolts: [b('crystal', -0.24), b('fire', 0), b('crystal', 0.24)],
      },
      { name: 'Mineral Creation Magic: Harpe!', kind: 'barrage', bolts: [b('crystal', -0.28), b('crystal', 0), b('crystal', 0.28)] },
      {
        name: 'Fire Recovery Magic: Phoenix Feathers!',
        kind: 'recovery',
        bolts: [b('fire', -0.18), b('fire', 0.18)],
        ring: { radius: 1.3, color: 0xff6e40 },
      },
    ],
  },
  yami: {
    id: 'yami',
    name: 'Yami',
    attribute: 'Dark Magic',
    color: '#8a4cff',
    baseCooldown: 1.58,
    sfx: { freq: 92, dur: 0.3, wave: 'sawtooth', vol: 0.075 },
    spells: [
      { name: 'Dark Magic: Dark Cloaked Avidya Slash!', kind: 'attack', bolts: [b('dark', 'rand')] },
      {
        name: 'Dark Magic: Black Moon Eruption!',
        kind: 'area',
        bolts: [b('dark', 'randSide')],
        ring: { radius: 0.95, color: 0x8a4cff },
      },
      {
        name: 'Dark Magic: Dark Cloaked Dimension Slash!',
        kind: 'barrage',
        hpBelow: 62,
        bolts: [b('dark', -0.2), b('dark', 0.2)],
        ring: { radius: 1.25, color: 0x8a4cff },
      },
    ],
  },
};

/** Spells currently usable given enemy hp (%) and phase. Falls back to all spells if the filter empties the list. */
export function availableSpells(kit: CasterKit, hp: number, phase = 0): SpellDef[] {
  const list = kit.spells.filter(
    (s) => (s.hpBelow === undefined || hp <= s.hpBelow) && (s.phase === undefined || s.phase === phase),
  );
  return list.length ? list : kit.spells.filter((s) => s.phase === undefined);
}

/** Split "Water Magic: Sea Dragon’s Roar!" into the attribute prefix and the shouted spell name. */
export function splitSpellName(full: string): { prefix: string; shout: string } {
  const i = full.indexOf(':');
  if (i === -1) return { prefix: '', shout: full };
  return { prefix: full.slice(0, i).trim(), shout: full.slice(i + 1).trim() };
}
