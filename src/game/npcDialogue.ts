export type NpcArchetype = 'noble' | 'commoner' | 'merchant' | 'artisan' | 'knight' | 'clergy' | 'rival';

export type PerceptionTier = 'Hostile' | 'Scornful' | 'Skeptical' | 'Neutral' | 'Friendly' | 'Admiring';

export interface NpcPerceptionRecord {
  id: number;
  archetype: NpcArchetype;
  trust: number; // -100 to +100
  timesTalked: number;
  lastTone?: 'bold' | 'humble' | 'curious' | 'defiant';
}

export interface NpcDialogueChoice {
  label: string;
  tag: string;
  tone: 'bold' | 'humble' | 'curious' | 'defiant';
  delta: number;
  globalDelta: number;
  reply: string;
}

export interface NpcFollowUpChoice {
  label: string;
  tag: string;
  delta: number;
  reply: string | null;
}

export type DialoguePlace = 'hage' | 'capital' | 'bulls' | 'bullsHall' | 'saussy' | 'dungeon' | 'none';

export interface DialogueContext {
  chapter: 1 | 2 | 3 | 4;
  place: DialoguePlace;
  demonDwellerUnlocked: boolean;
  storyFlags: Record<string, string>;
}

const DEFAULT_CTX: DialogueContext = {
  chapter: 2,
  place: 'capital',
  demonDwellerUnlocked: false,
  storyFlags: {},
};

export interface CapitalNpcMeta {
  id: number;
  name: string;
  role: string;
  lines: string[];
  x: number;
  z: number;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

export function classifyArchetype(npc: Pick<CapitalNpcMeta, 'id' | 'name' | 'role'>): NpcArchetype {
  if (npc.id === -1 || npc.name === 'Yuno') return 'rival';
  const r = npc.role.toLowerCase();
  if (/noble|duke|lady|lord|baron|count|heir|socialite|scholar|royal|aristocrat/.test(r)) return 'noble';
  if (/captain|knight|guard|sentry|patrol|recruit|squire|commander|warden/.test(r)) return 'knight';
  if (/sister|priest|monk|cleric|chapel|cathedral|choir|deacon/.test(r)) return 'clergy';
  if (/blacksmith|smith|baker|miller|carpenter|mason|tailor|weaver|jeweler|apothecary|artisan|potter|armorer|florist|cobbler|herbalist/.test(r)) return 'artisan';
  if (/merchant|vendor|trader|peddler|innkeeper|bartender|grocer|brewer|shop|keeper|broker|stable|butcher|fishmonger|crier/.test(r)) return 'merchant';
  return 'commoner';
}

export function getInitialTrust(archetype: NpcArchetype, npcId: number): number {
  const jitter = ((Math.abs(npcId) * 19) % 19) - 9;
  switch (archetype) {
    case 'rival':
      return 34;
    case 'noble':
      return -30 + jitter;
    case 'knight':
      return -12 + jitter;
    case 'clergy':
      return 14 + jitter;
    case 'artisan':
      return 8 + jitter;
    case 'merchant':
      return 2 + jitter;
    case 'commoner':
    default:
      return -3 + jitter;
  }
}

export function getPerceptionTier(trust: number): PerceptionTier {
  if (trust <= -50) return 'Hostile';
  if (trust <= -22) return 'Scornful';
  if (trust <= -5) return 'Skeptical';
  if (trust < 18) return 'Neutral';
  if (trust < 48) return 'Friendly';
  return 'Admiring';
}

export function getPerceptionColor(tier: PerceptionTier): string {
  switch (tier) {
    case 'Hostile':
      return '#e62e49';
    case 'Scornful':
      return '#f07154';
    case 'Skeptical':
      return '#d9a441';
    case 'Neutral':
      return '#b8b0a0';
    case 'Friendly':
      return '#67c78e';
    case 'Admiring':
      return '#e4ba59';
  }
}

export function createPerceptionTracker() {
  const records = new Map<number, NpcPerceptionRecord>();
  let globalReputation = -8;

  const ensure = (npc: Pick<CapitalNpcMeta, 'id' | 'name' | 'role'>): NpcPerceptionRecord => {
    let rec = records.get(npc.id);
    if (!rec) {
      const archetype = classifyArchetype(npc);
      rec = {
        id: npc.id,
        archetype,
        trust: getInitialTrust(archetype, npc.id),
        timesTalked: 0,
      };
      records.set(npc.id, rec);
    }
    return rec;
  };

  const applyDelta = (
    npc: Pick<CapitalNpcMeta, 'id' | 'name' | 'role'>,
    delta: number,
    globalDelta: number,
    tone?: 'bold' | 'humble' | 'curious' | 'defiant',
  ) => {
    const rec = ensure(npc);
    const beforeTier = getPerceptionTier(rec.trust);
    const effective = Math.round(delta + (delta > 0 && globalReputation > 20 ? 2 : 0));
    rec.trust = Math.max(-100, Math.min(100, rec.trust + effective));
    rec.timesTalked += 1;
    if (tone) rec.lastTone = tone;
    globalReputation = Math.max(-100, Math.min(100, globalReputation + globalDelta));
    const afterTier = getPerceptionTier(rec.trust);
    return {
      beforeTier,
      afterTier,
      trust: rec.trust,
      delta: effective,
      globalReputation,
      globalTier: getPerceptionTier(globalReputation),
    };
  };

  const getStatus = (npc: Pick<CapitalNpcMeta, 'id' | 'name' | 'role'>) => {
    const rec = ensure(npc);
    const tier = getPerceptionTier(rec.trust);
    return {
      archetype: rec.archetype,
      trust: rec.trust,
      tier,
      color: getPerceptionColor(tier),
      timesTalked: rec.timesTalked,
      lastTone: rec.lastTone,
      globalReputation,
      globalTier: getPerceptionTier(globalReputation),
    };
  };

  const reset = () => {
    records.clear();
    globalReputation = -8;
  };

  const exportState = () => ({
    globalReputation,
    records: Array.from(records.values()).map((r) => ({ ...r })),
  });

  const importState = (state?: {
    globalReputation?: number;
    records?: Array<{
      id: number;
      archetype: string;
      trust: number;
      timesTalked: number;
      lastTone?: 'bold' | 'humble' | 'curious' | 'defiant';
    }>;
  }) => {
    records.clear();
    globalReputation =
      typeof state?.globalReputation === 'number'
        ? Math.max(-100, Math.min(100, Math.round(state.globalReputation)))
        : -8;
    if (!Array.isArray(state?.records)) return;
    const validArch: NpcArchetype[] = ['noble', 'commoner', 'merchant', 'artisan', 'knight', 'clergy', 'rival'];
    for (const r of state.records) {
      if (typeof r?.id !== 'number' || typeof r?.trust !== 'number') continue;
      const archetype = validArch.includes(r.archetype as NpcArchetype)
        ? (r.archetype as NpcArchetype)
        : 'commoner';
      records.set(r.id, {
        id: r.id,
        archetype,
        trust: Math.max(-100, Math.min(100, Math.round(r.trust))),
        timesTalked: Math.max(0, Math.round(r.timesTalked || 0)),
        lastTone: r.lastTone,
      });
    }
  };

  return {
    ensure,
    applyDelta,
    getStatus,
    reset,
    exportState,
    importState,
    getGlobalRep: () => globalReputation,
  };
}

function getCityDirection(npc: CapitalNpcMeta): string {
  if (npc.z > 74) {
    if (npc.x < -30) return 'St. Clover Cathedral sits here in the southwest. Go East to Royal Boulevard, then straight North over the canal bridge.';
    if (npc.x > 30) return 'The Grand Bazaar Rotunda is bustling here! Head West to Royal Boulevard and straight North across the bridge.';
    return 'From Herald Square, walk straight North across the Royal Canal bridge and follow the golden arrows.';
  }
  if (npc.x < -75) return 'This is the Windmill & Grain Quarter. Follow any East avenue back to Royal Boulevard, then turn North.';
  if (npc.x > 75) return 'Welcome to the Magic Knights Barracks & Training Yard! Take the West avenue back to the Boulevard and go North.';
  if (npc.x < -38) return 'The Clockwork Bell Tower marks our West Quarter. Go East until you hit the golden arrows heading North.';
  if (npc.x > 38) return 'The Blacksmith Forge lies in our East Quarter. Follow the street West to Royal Boulevard, then North.';
  return 'Follow the glowing golden chevrons straight North up Royal Boulevard to the Colosseum Gate.';
}

function getToneMemoryLine(lastTone?: 'bold' | 'humble' | 'curious' | 'defiant', tier?: PerceptionTier): string | null {
  if (!lastTone) return null;
  if (lastTone === 'defiant') {
    if (tier === 'Hostile' || tier === 'Scornful') return 'I still haven’t forgotten how sharply you spoke to me last time.';
    return 'You were pretty blunt with me before… at least you seem calmer now.';
  }
  if (lastTone === 'humble') {
    return 'I remember how respectful you were last time we spoke.';
  }
  if (lastTone === 'bold') {
    return 'Still carrying that same fearless fire you showed me before, huh?';
  }
  return 'Always asking sharp questions—just like last time!';
}

function getZoneDirection(npc: CapitalNpcMeta, ctx: DialogueContext): string {
  if (ctx.place === 'dungeon') {
    return ctx.demonDwellerUnlocked
      ? 'The Golden Vault lies straight North past the rune pillars—keep your second blade ready!'
      : 'Follow the central stone runner straight North toward the pulsing Golden Vault Gate. Stay alert for traps.';
  }
  if (ctx.place === 'saussy') {
    return 'The village square sits right in the center. Check around the cottages and the timber well for folks needing help.';
  }
  if (ctx.place === 'bulls') {
    return 'Head straight North to the great oak doors to step inside the Black Bulls Great Hall!';
  }
  if (ctx.place === 'bullsHall') {
    return 'Step South back out through the oak doors to reach the Courtyard, or talk to the squad around the hearth.';
  }
  if (ctx.place === 'hage') {
    return 'The Parish Church sits behind the square, and the Grimoire Tower rises along the lane to the North.';
  }
  return getCityDirection(npc);
}

export function buildOpeningLine(
  npc: CapitalNpcMeta,
  tier: PerceptionTier,
  timesTalked: number,
  ctx: DialogueContext = DEFAULT_CTX,
  lastTone?: 'bold' | 'humble' | 'curious' | 'defiant',
): string {
  const arch = classifyArchetype(npc);
  const seed = hashSeed(`${npc.name}|${npc.role}|${ctx.place}|${ctx.chapter}|${timesTalked}`);
  const lore = npc.lines[0] ?? 'Busy day out here.';
  const mem = timesTalked > 0 ? getToneMemoryLine(lastTone, tier) : null;
  const dwellerNote = ctx.demonDwellerUnlocked ? ' That second black blade feels heavy with power.' : '';

  // ----- Non-Capital Locations: Strictly zone- & story-aware (NO Colosseum lines!) -----
  if (ctx.place === 'dungeon') {
    if (npc.name === 'Yuno') {
      if (mem) return `${mem} Stay sharp—the mana inside this vault is thickening.`;
      if (ctx.storyFlags.ch4_reunion === 'rival') {
        return 'Still racing me, Asta? Good. Let’s see who reaches the treasure chamber first.';
      }
      if (ctx.storyFlags.ch4_reunion === 'team') {
        return 'Watching each other’s backs makes sense down here. Keep your guard up—someone else is inside.';
      }
      return ctx.demonDwellerUnlocked
        ? `Two blades from a five-leaf grimoire… you keep surprising me, Asta.${dwellerNote}`
        : 'Don’t let your guard drop. This ruin isn’t empty—I feel hostile mana ahead by the vault.';
    }
    if (npc.name === 'Klaus Lunettes') {
      if (lastTone === 'defiant' && timesTalked > 0) {
        return 'Mind your manners inside an active mission, Black Bull! Watch the pillars for traps.';
      }
      if (tier === 'Friendly' || tier === 'Admiring' || ctx.storyFlags.ch4_reunion === 'team') {
        return 'Hmph… perhaps the Black Bulls have more discipline than rumors claim. Stay in formation toward the Golden Vault.';
      }
      return 'Do not rush recklessly into the vault chamber! These border ruins are crawling with ancient traps.';
    }
    if (npc.name === 'Mimosa Vermillion') {
      if (mem) return `${mem} Are you holding up alright in this damp ruin air?`;
      if (ctx.storyFlags.ch4_reunion === 'treasure') {
        return 'Sending any gold back to your village church is really sweet, Asta! Stay close if you need healing.';
      }
      return ctx.demonDwellerUnlocked
        ? 'That new sword you awakened radiates such incredible Anti-Magic… stay safe against the Diamond mages!'
        : 'Strong, cold mana is radiating past the pillars up north. My Plant Recovery Magic is ready whenever you need it.';
    }
    if (npc.name === 'Noelle Silva') {
      if (lastTone === 'defiant' && timesTalked > 0) {
        return 'Hmph! After how rude you were earlier, don’t expect me to praise you, Bakasta!';
      }
      if (ctx.storyFlags.ch3_heath === 'team') {
        return 'I still remember you telling me to trust my magic in Saussy Village… I won’t hold you back in this dungeon.';
      }
      return ctx.demonDwellerUnlocked
        ? 'W-Well, two weird black swords is kind of impressive… n-not that I’m complimenting you!'
        : 'Keep your eyes open, Bakasta! The air around that golden vault feels heavy with foreign mana.';
    }
    if (npc.name === 'Luck Voltia') {
      if (mem && lastTone === 'bold') return 'Haha, I like your energy! Wanna race ahead and fight whoever’s hiding by the vault?!';
      return 'Ooh, ooh! Do you feel it?! Someone super strong is lurking behind those pillars! Let’s go!';
    }
    if (mem) return `${mem} Let’s clear this border ruin together.`;
    return lore;
  }

  if (ctx.place === 'saussy') {
    if (npc.name === 'Noelle Silva') {
      if (ctx.storyFlags.ch3_heath === 'team') {
        return mem
          ? `${mem} Thank you again for believing in me when the mist closed in.`
          : 'The villagers are safe now… and my Sea Dragon’s Nest actually held! Not bad, right?';
      }
      return mem ? `${mem} Saussy looks so much warmer with the ice mist gone.` : lore;
    }
    if (npc.name === 'Magna Swing') {
      if (ctx.storyFlags.ch3_baptism === 'rush') {
        return 'Heh, still charging headfirst like during your baptism! Glad these villagers are safe now.';
      }
      if (mem) return `${mem} Ready for our next squad mission, rookie?`;
      return 'Man, clearing out Heath’s freezing mist felt awesome! Wait till Captain Yami hears about this!';
    }
    if (mem) return `${mem} Saussy Village owes the Black Bulls everything.`;
    return ctx.demonDwellerUnlocked
      ? 'Whoa—is that a second black sword? The villagers here still talk about how you shattered that ice blizzard!'
      : lore;
  }

  if (ctx.place === 'bulls' || ctx.place === 'bullsHall') {
    if (npc.name === 'Captain Yami') {
      if (lastTone === 'defiant' && timesTalked > 0) {
        return 'Got a smart mouth today, kid? Good. Just make sure you back it up when I toss you into a real mission.';
      }
      if (ctx.chapter >= 4 || ctx.demonDwellerUnlocked) {
        return 'Hear you pulled a second magic-nullifying blade out of a border dungeon. Not bad—try not to wreck my hall with it.';
      }
      if (ctx.storyFlags.ch2_vow === 'vow') {
        return 'Still shouting about being Wizard King, huh? Then surpass your limits right here, rookie.';
      }
      return mem ? `${mem} Quit slacking around the hideout.` : lore;
    }
    if (npc.name === 'Magna Swing') {
      if (mem) return `${mem} Say the word and we’ll run another fireball drill outside!`;
      if (ctx.storyFlags.ch3_baptism === 'parry') {
        return 'Still can’t believe you guarded every fireball in your baptism! Got guts, Asta!';
      }
      return lore;
    }
    if (npc.name === 'Noelle Silva') {
      if (lastTone === 'defiant' && timesTalked > 0) {
        return 'You’re even louder and blunter than last time! Remember—I am royalty!';
      }
      if (ctx.storyFlags.ch3_heath === 'team') {
        return 'A-Asta… I’ve been practicing my water control every day since Saussy. Don’t fall behind.';
      }
      return mem ? `${mem} Don’t knock over the hearth table!` : lore;
    }
    if (npc.name === 'Luck Voltia') {
      return mem ? `${mem} Spar with me! Come on, just one round!` : lore;
    }
    if (npc.name === 'Vanessa Enoteca') {
      return mem ? `${mem} Looking sharp as ever, little rookie.` : lore;
    }
    if (npc.name === 'Finral Roulacase') {
      return mem ? `${mem} Whenever you’re heading on another mission, my portals are ready!` : lore;
    }
    return mem ? `${mem} ${lore}` : lore;
  }

  if (ctx.place === 'hage') {
    if (npc.name === 'Yuno') {
      if (ctx.demonDwellerUnlocked) {
        return 'Came back home to show off a second sword, Asta? Fine—next time I’ll be even further ahead.';
      }
      return mem ? `${mem} Hage still feels quiet compared to our missions.` : lore;
    }
    if (npc.name === 'Father Orsi') {
      return mem
        ? `${mem} Every time you return to Hage, you look stronger than before!`
        : lore;
    }
    if (npc.name === 'Sister Lily') {
      return mem
        ? `${mem} Please stay safe out there, Asta—we’re always praying for you and Yuno.`
        : lore;
    }
    if (npc.name === 'Nash') {
      return ctx.chapter >= 3 || ctx.demonDwellerUnlocked
        ? 'W-Whoa, you actually became a Magic Knight AND got a second sword?! Maybe you really aren’t just loud!'
        : mem
          ? `${mem} You’d better actually prove me wrong someday!`
          : lore;
    }
    return mem ? `${mem} ${lore}` : lore;
  }

  // ----- Royal Capital (Entrance Exam Free Roam) -----
  if (arch === 'rival') {
    if (timesTalked > 0) {
      if (lastTone === 'defiant') return 'Still shouting? Save that fire for the Colosseum arena behind me.';
      return tier === 'Admiring'
        ? 'Look at you—even the capital locals are smiling. Let’s walk in there together.'
        : 'Enough chatting. The Colosseum gate is right behind me whenever you’re ready.';
    }
    return 'Half the nobles here think we don’t belong. Let’s prove them wrong inside the Colosseum.';
  }

  if (timesTalked > 0) {
    if (mem) return `${mem} ${tier === 'Hostile' ? 'Move along.' : tier === 'Admiring' ? 'Rooting for you!' : 'What else is on your mind?'}`;
    const repeats: Record<PerceptionTier, string[]> = {
      Admiring: [
        `Back again, future Wizard King? ${npc.name} is rooting for you all the way!`,
        `Always glad to see your grin! Need a tip before the Captains call your number?`,
        `Word about you is spreading fast down my street. Good luck inside!`,
      ],
      Friendly: [
        `Hey, good to see you again! Feeling ready for the Entrance Exam?`,
        `Oh, it’s you! Didn’t expect you to stop back by my corner of town.`,
        `Still exploring the Capital? There’s a lot more across the canal if you’ve got time.`,
      ],
      Neutral: [
        `Back so soon? Hope you’re not lost on your way to the Colosseum.`,
        `Hm? Need something else before the bells ring?`,
        `Still wandering these avenues? You’ve got guts taking your time before the exam.`,
      ],
      Skeptical: [
        `You again? Talk quick—I’ve got better things to do.`,
        `Still hanging around? The arena is North, not here.`,
        `Didn’t we finish speaking already?`,
      ],
      Scornful: [
        `Back to waste more of my afternoon? Move along.`,
        `Honestly, you have no shame walking up to me again.`,
        `Take that loud energy straight to the exam and away from me.`,
      ],
      Hostile: [
        `Get out of my sight before I summon the Watch!`,
        `Do not speak to me again, peasant.`,
      ],
    };
    return pick(repeats[tier], seed);
  }

  // Role-flavored first meetings in Royal Capital
  const rl = npc.role.toLowerCase();
  if (rl.includes('baker') || rl.includes('miller')) {
    return pick([
      `Smell that fresh rye? Hard work feeds this kingdom—mana or not! ${lore}`,
      `Dusty boots from the road, eh? Nothing beats warm bread before a fight. ${lore}`,
    ], seed);
  }
  if (rl.includes('herbalist')) {
    return pick([
      `Looking for calming tea before the exam, or just curious about my herbs? ${lore}`,
      `Sage, mint, and starflower—keep your breath steady when you step inside! ${lore}`,
    ], seed);
  }
  if (rl.includes('messenger') || rl.includes('porter')) {
    return pick([
      `Outta the way—wait, you’re an examinee! Ha, love that sword! ${lore}`,
      `I run every street from the Windmill to the Barracks. Seen folks from every corner today! ${lore}`,
    ], seed);
  }
  if (rl.includes('weaver')) {
    return pick([
      `I’ve stitched linings for three Magic Knight squads. Golden Dawn thread is pure silk! ${lore}`,
      `Every captain’s cloak tells a story. Wonder which color will suit you? ${lore}`,
    ], seed);
  }

  if (arch === 'noble') {
    if (tier === 'Friendly' || tier === 'Admiring') {
      return `Rumors say a commoner with iron nerve arrived today... perhaps that’s you. ${lore}`;
    }
    return pick([
      `Watch your step on marble—this quarter isn’t a dirt village. ${lore}`,
      `Another hopeful from the outer realms? Surely you aren’t wasting a Captain’s gaze. ${lore}`,
      `Hmph. That oversized scrap of iron looks painfully unrefined. ${lore}`,
    ], seed);
  }

  if (arch === 'knight') {
    return pick([
      `Eyes forward, examinee. Only disciplined fighters pass the gate today. ${lore}`,
      `Carry yourself like a knight even outside the arena. ${lore}`,
      `Busy crowd across the wards today—state your business. ${lore}`,
    ], seed);
  }

  if (arch === 'clergy') {
    return pick([
      `Peace be with you, young traveler. Your spirit burns brightly. ${lore}`,
      `St. Clover watches over every courageous heart that walks these steps. ${lore}`,
    ], seed);
  }

  return pick([
    lore,
    `Whoa, came all this way from the outer realm? You’ve got nerve! ${lore}`,
    `Never seen a black greatsword like that around our market! ${lore}`,
    `Everyone in the ward is buzzing about today’s Entrance Exam! ${lore}`,
  ], seed);
}

export function buildNpcChoices(
  npc: CapitalNpcMeta,
  tier: PerceptionTier,
  ctx: DialogueContext = DEFAULT_CTX,
  lastTone?: 'bold' | 'humble' | 'curious' | 'defiant',
): NpcDialogueChoice[] {
  const arch = classifyArchetype(npc);
  const s = hashSeed(`${npc.name}|${npc.role}|${ctx.place}|${ctx.chapter}`);
  const dir = getZoneDirection(npc, ctx);

  // ----- Non-Capital Context Choices (NO Colosseum lines!) -----
  if (ctx.place === 'dungeon') {
    const isSnob = npc.name === 'Klaus Lunettes' || npc.name === 'Noelle Silva';
    const isWarm = npc.name === 'Mimosa Vermillion';
    const isRival = npc.name === 'Yuno';
    const isLuck = npc.name === 'Luck Voltia';
    if (isRival) {
      return [
        {
          label: '“I’m beating you to that vault, Yuno!”',
          tag: 'Bold',
          tone: 'bold',
          delta: 10,
          globalDelta: 1,
          reply: lastTone === 'bold'
            ? 'Still fired up as ever. Try not to trip over a trap on the way.'
            : 'Heh. Good luck keeping up once I open my wind spells.',
        },
        {
          label: '“Watch my back in here—I sense something huge.”',
          tag: 'Humble',
          tone: 'humble',
          delta: 14,
          globalDelta: 2,
          reply: 'Always. Let’s clear this ruin and make sure nobody falls.',
        },
        {
          label: '“What do you think lies behind the Golden Vault?”',
          tag: 'Curious',
          tone: 'curious',
          delta: 8,
          globalDelta: 0,
          reply: 'Ancient magic items… and probably whoever triggered this dungeon’s alarm.',
        },
        {
          label: '“Stay out of my way—I’ll solo the whole chamber!”',
          tag: 'Blunt',
          tone: 'defiant',
          delta: -8,
          globalDelta: 0,
          reply: 'Tch. Reckless as always. Don’t complain when you step on a rune trap.',
        },
      ];
    }
    return [
      {
        label: isLuck
          ? '“Race me straight to the strongest mage in here!”'
          : '“No trap or foreign mage is stopping us!”',
        tag: 'Bold',
        tone: 'bold',
        delta: isLuck ? 20 : isSnob && tier !== 'Friendly' && tier !== 'Admiring' ? 4 : 14,
        globalDelta: 2,
        reply: isLuck
          ? 'Yes! Now we’re talking! I’m already tingling with excitement!'
          : isWarm
            ? 'Your bravery keeps everyone steady—just let me patch you up if you get hit!'
            : 'Honestly… your nerve is terrifying. Stay sharp ahead by the vault!',
      },
      {
        label: '“Thanks for sticking together in this ruin.”',
        tag: 'Humble',
        tone: 'humble',
        delta: 18,
        globalDelta: 2,
        reply: isSnob
          ? 'Hmph… I suppose teamwork is the proper knightly protocol. Very well.'
          : isWarm
            ? 'Of course, Asta! We’re all protecting the Clover Kingdom together.'
            : 'Sure thing! Now let’s make sure we all walk out rich and intact!',
      },
      {
        label: '“Which way to the Golden Vault Gate?”',
        tag: 'Curious',
        tone: 'curious',
        delta: 10,
        globalDelta: 1,
        reply: dir,
      },
      {
        label: '“Quit lecturing and keep up!”',
        tag: 'Blunt',
        tone: 'defiant',
        delta: -16,
        globalDelta: -2,
        reply: isSnob
          ? 'How utterly rude! You really have zero grace!'
          : 'Whoa, easy! No need to snap at your allies inside a trap-filled dungeon!',
      },
    ];
  }

  if (ctx.place === 'saussy') {
    return [
      {
        label: '“We’ll protect Saussy no matter how strong the enemy!”',
        tag: 'Bold',
        tone: 'bold',
        delta: 16,
        globalDelta: 2,
        reply: lastTone === 'bold'
          ? 'You always say that—and somehow you always pull it off!'
          : 'That spirit drove back a blizzard! The whole village cheered for you.',
      },
      {
        label: '“Are everyone and the kids warm and safe now?”',
        tag: 'Humble',
        tone: 'humble',
        delta: 18,
        globalDelta: 2,
        reply: 'Yes! Once that icy mist broke, everyone finally stepped back outside smiling.',
      },
      {
        label: '“How did you manage to stay calm during the attack?”',
        tag: 'Curious',
        tone: 'curious',
        delta: 10,
        globalDelta: 1,
        reply: 'Seeing the Black Bulls refuse to run gave all of us courage.',
      },
      {
        label: '“That fight wasn’t even a challenge.”',
        tag: 'Blunt',
        tone: 'defiant',
        delta: -12,
        globalDelta: -1,
        reply: 'Whoa, slow down there! A little humility looks better on a Magic Knight.',
      },
    ];
  }

  if (ctx.place === 'bulls' || ctx.place === 'bullsHall') {
    return [
      {
        label: '“I’m going to surpass my limits and make this squad proud!”',
        tag: 'Bold',
        tone: 'bold',
        delta: 16,
        globalDelta: 2,
        reply: npc.name === 'Captain Yami'
          ? 'Good. Words are cheap—show me on the next mission.'
          : 'Haha, that’s the Black Bulls spirit! Don’t forget to bring back souvenirs!',
      },
      {
        label: '“I’m honestly glad I ended up in the Black Bulls.”',
        tag: 'Humble',
        tone: 'humble',
        delta: 18,
        globalDelta: 2,
        reply: npc.name === 'Noelle Silva'
          ? 'H-Hmph… well, it’s not the worst squad, I suppose.'
          : 'Aww, hear that? Our loud little rookie finally feels at home!',
      },
      {
        label: ctx.place === 'bulls' ? '“How do I get inside the Great Hall?”' : '“Where should we head next?”',
        tag: 'Curious',
        tone: 'curious',
        delta: 8,
        globalDelta: 1,
        reply: dir,
      },
      {
        label: '“Outta my way—I’m gonna tear up the training yard!”',
        tag: 'Blunt',
        tone: 'defiant',
        delta: npc.name === 'Luck Voltia' ? 14 : -14,
        globalDelta: -1,
        reply: npc.name === 'Luck Voltia'
          ? 'YES! Tear it up! Let me join in!'
          : 'Hey! We JUST finished patching that wall yesterday!',
      },
    ];
  }

  if (ctx.place === 'hage') {
    return [
      {
        label: '“One day I’m coming back to Hage as the Wizard King!”',
        tag: 'Bold',
        tone: 'bold',
        delta: 15,
        globalDelta: 2,
        reply: npc.name === 'Nash'
          ? 'Hmph… you keep shouting that, and I’m starting to think you might pull it off!'
          : 'We’ll save the biggest celebration feast right here at the church!',
      },
      {
        label: '“Thank you all for raising me and never giving up on me.”',
        tag: 'Humble',
        tone: 'humble',
        delta: 20,
        globalDelta: 3,
        reply: 'Oh, Asta… no matter how far you travel, Hage will always be your home.',
      },
      {
        label: '“How has everyone been doing since we left?”',
        tag: 'Curious',
        tone: 'curious',
        delta: 12,
        globalDelta: 1,
        reply: 'Harvest has been steady, and the kids brag nonstop that their brother is a Magic Knight!',
      },
      {
        label: '“I don’t have time to hang around a quiet village!”',
        tag: 'Blunt',
        tone: 'defiant',
        delta: -18,
        globalDelta: -2,
        reply: 'Asta! Don’t forget where you came from just because you carry a big sword!',
      },
    ];
  }

  // ----- Royal Capital Choices -----
  if (arch === 'rival') {
    return [
      {
        label: '“I’ll beat you and become the Wizard King!”',
        tag: 'Bold',
        tone: 'bold',
        delta: 10,
        globalDelta: 1,
        reply: 'Heh. Not if I reach the throne first. Don’t you dare fall behind inside.',
      },
      {
        label: '“Folks here doubt us—let’s show them Hage Village.”',
        tag: 'Humble',
        tone: 'humble',
        delta: 14,
        globalDelta: 2,
        reply: 'Good. Let them stare now. Once the Captains see us, they’ll remember our names.',
      },
      {
        label: '“What do you think of William Vangeance?”',
        tag: 'Curious',
        tone: 'curious',
        delta: 8,
        globalDelta: 0,
        reply: 'Captain of the Golden Dawn. That silver-and-gold mask makes him look untouchable—maybe I’ll aim for his squad.',
      },
      {
        label: '“Race me straight through the portal!”',
        tag: 'Blunt',
        tone: 'defiant',
        delta: 4,
        globalDelta: 0,
        reply: 'Tch. Always shouting. Step through whenever you’re ready.',
      },
    ];
  }

  if (arch === 'noble') {
    const nobleBold = [
      {
        label: '“Even without noble blood, I’ll stand at the top!”',
        reply: tier === 'Friendly' || tier === 'Admiring'
          ? 'Ha... terrifying confidence. Somehow I’m curious to watch you try.'
          : 'Absurd. A village nobody dreaming of the Wizard King’s mantle? Spare me.',
      },
      {
        label: '“Magic isn’t everything—strength can be forged!”',
        reply: tier === 'Friendly' || tier === 'Admiring'
          ? 'An unorthodox philosophy... perhaps refreshing, in its own loud way.'
          : 'What a charmingly naive peasant delusion. Magic defines rank in Clover.',
      },
      {
        label: '“Remember my name, because you’ll hear it in the arena.”',
        reply: tier === 'Friendly' || tier === 'Admiring'
          ? 'Very well, Asta. I shall watch closely from the viewing gallery.'
          : 'Oh, I’ll remember it alright—if you stumble face-first on the sand.',
      },
    ];
    const nobleHumble = [
      {
        label: '“I admire the Capital’s craft. I’m here to prove myself fairly.”',
        reply: 'Well spoken—far more poise than I expected from the Forsaken Realm. Very well.',
      },
      {
        label: '“May I ask which Magic Knight squad honors true grit?”',
        reply: 'Hmm. Most praise the Golden Dawn, yet the Crimson Lions respect raw fighting spirit.',
      },
      {
        label: '“Excuse my boots—I walked days to stand in this city.”',
        reply: 'Days on foot? Hmph... I suppose I can respect that kind of persistence.',
      },
    ];
    const nobleBlunt = [
      {
        label: '“Keep looking down on me—I’ll shatter that pride.”',
        reply: 'How insolent! Guards ought to drag you straight back outside the South Gate!',
      },
      {
        label: '“Fancy robes don’t win real battles.”',
        reply: 'Bite your tongue, commoner! Noble blood has protected this realm for centuries.',
      },
    ];
    const b = pick(nobleBold, s);
    const h = pick(nobleHumble, s + 3);
    const d = pick(nobleBlunt, s + 7);
    return [
      { label: b.label, tag: 'Bold', tone: 'bold', delta: tier === 'Friendly' ? 14 : -10, globalDelta: tier === 'Friendly' ? 2 : -1, reply: b.reply },
      { label: h.label, tag: 'Humble', tone: 'humble', delta: 16, globalDelta: 2, reply: h.reply },
      { label: '“Which way from this ward to the Colosseum?”', tag: 'Curious', tone: 'curious', delta: 8, globalDelta: 1, reply: dir },
      { label: d.label, tag: 'Blunt', tone: 'defiant', delta: -18, globalDelta: -2, reply: d.reply },
    ];
  }

  if (arch === 'knight') {
    const kBold = [
      { label: '“Put me in front of a squad captain—I won’t back down!”', reply: 'Good fire! Keep that nerve when nine Captains stare straight down at you.' },
      { label: '“I’ve done thousands of swings just to reach this gate!”', reply: 'Hard work shows in your shoulders, kid. Don’t burn out before the duels!' },
      { label: '“Tell Captain Yami I’m coming for the Knights!”', reply: 'Ha! If you yell like that around Yami, he’ll either laugh or throw you through a wall.' },
    ];
    const kCurious = [
      { label: '“What’s Captain William Vangeance like?”', reply: 'Calm, brilliant, and revered. Beneath that silver-and-gold mask stands the strongest prodigy squad—Golden Dawn.' },
      { label: '“What should I expect in the Entrance Exam?”', reply: 'Brooms, control, and sparring duels. Raw heart counts—just don’t freeze under pressure.' },
      { label: '“How do I reach the Colosseum fastest from here?”', reply: dir },
    ];
    const kHumble = [
      { label: '“Thank you for keeping these streets safe.”', reply: 'Appreciate that, recruit. Polite applicants are a rare sight on Exam Day.' },
      { label: '“Any advice for someone from Hage Village?”', reply: 'Ignore the nobles’ sneers. Let your fighting speak louder than their crests.' },
    ];
    const kBlunt = [
      { label: '“Step aside—I’m not here to chat with guards.”', reply: 'Watch that attitude, rookie. Discipline keeps Knights alive.' },
      { label: '“Do knights ever actually fight, or just stand here?”', reply: 'Cheeky brat! Try saying that inside the Training Yard next time.' },
    ];
    const b = pick(kBold, s + 1);
    const h = pick(kHumble, s + 4);
    const c = pick(kCurious, s + 2);
    const d = pick(kBlunt, s + 5);
    return [
      { label: b.label, tag: 'Bold', tone: 'bold', delta: 14, globalDelta: 2, reply: b.reply },
      { label: h.label, tag: 'Humble', tone: 'humble', delta: 18, globalDelta: 2, reply: h.reply },
      { label: c.label, tag: 'Curious', tone: 'curious', delta: 9, globalDelta: 1, reply: c.reply },
      { label: d.label, tag: 'Blunt', tone: 'defiant', delta: -16, globalDelta: -2, reply: d.reply },
    ];
  }

  if (arch === 'clergy') {
    return [
      {
        label: '“I’m fighting so nobody back home ever feels powerless.”',
        tag: 'Bold',
        tone: 'bold',
        delta: 20,
        globalDelta: 3,
        reply: 'A noble vow from a humble village. Carry that warmth onto the arena sands!',
      },
      {
        label: '“May I ask for a quick blessing before the Exam?”',
        tag: 'Humble',
        tone: 'humble',
        delta: 18,
        globalDelta: 2,
        reply: 'Faith, hope, and love—may the clover shelter your heart through every trial.',
      },
      {
        label: '“How do I find the Colosseum from the Cathedral?”',
        tag: 'Curious',
        tone: 'curious',
        delta: 10,
        globalDelta: 1,
        reply: dir,
      },
      {
        label: '“I trust my sword more than prayers.”',
        tag: 'Blunt',
        tone: 'defiant',
        delta: -6,
        globalDelta: 0,
        reply: 'Stubborn child... steel strikes hard, yet kindness holds a squad together.',
      },
    ];
  }

  const rl = npc.role.toLowerCase();
  const artisanBold = rl.includes('baker') || rl.includes('miller')
    ? { label: '“Save your best loaf for when I’m Wizard King!”', reply: 'Hah! Deal! First fresh batch off the hearth is yours on the house!' }
    : rl.includes('herbalist')
      ? { label: '“I don’t need calming herbs—I fight at full volume!”', reply: 'Ha! Keep a pouch handy anyway—shouting ten rounds dries your throat!' }
      : rl.includes('weaver')
        ? { label: '“Measure me for a Wizard King cloak someday!”', reply: 'Bold promise! If you pull it off, I’ll stitch gold clover leaves down the hem!' }
        : { label: '“I’m Asta from Hage—I’ll shock this whole kingdom!”', reply: 'Ha! Somebody finally rattling the nobles’ cages! Go knock ’em flat, kid!' };

  const cBoldBank = [
    artisanBold,
    { label: '“Watch the arena—I never give up, no matter the odds!”', reply: 'Now that’s the grit we love down in the lower wards! Make us proud!' },
    { label: '“No magic? Doesn’t matter—I’ll carve my own path!”', reply: 'Whoa, seriously? Takes crazy guts walking in here like that. I’m rooting for you!' },
  ];
  const cHumbleBank = [
    { label: '“You all keep this huge city running. Respect.”', reply: 'Hear that? Nobody from the upper terrace ever says that to us. Thank you!' },
    { label: '“I’m nervous, honestly—just glad folk are kind.”', reply: 'Take a deep breath, kid. Every big legend started with shaking knees.' },
    { label: '“Sorry for blocking the lane—just taking it all in.”', reply: 'Take your time! Seeing the Capital for the first time is unforgettable.' },
  ];
  const cCuriousBank = [
    { label: '“Which ward should I check out before heading North?”', reply: 'Across the Royal Canal you’ll find St. Clover Cathedral and the Grand Bazaar—or head West for the giant Windmill!' },
    { label: '“What do folks here think of the Magic Knights?”', reply: 'Golden Dawn dazzles the nobles, Crimson Lions roar loud, and the Black Bulls break every window they pass.' },
    { label: '“Which street leads straight to the Colosseum?”', reply: dir },
  ];
  const cBluntBank = [
    { label: '“Quit staring and move—I’ve got an exam to win!”', reply: 'Whoa, slow down! Talk like that and nobody in this ward will cheer for you!' },
    { label: '“Small talk wastes my training time.”', reply: 'Sheesh, fine! Don’t come crying when you lose your way in this giant city.' },
  ];

  const b = pick(cBoldBank, s);
  const h = pick(cHumbleBank, s + 3);
  const c = pick(cCuriousBank, s + 5);
  const d = pick(cBluntBank, s + 7);
  return [
    { label: b.label, tag: 'Bold', tone: 'bold', delta: arch === 'artisan' ? 18 : 15, globalDelta: 2, reply: b.reply },
    { label: h.label, tag: 'Humble', tone: 'humble', delta: 16, globalDelta: 2, reply: h.reply },
    { label: c.label, tag: 'Curious', tone: 'curious', delta: 10, globalDelta: 1, reply: c.reply },
    { label: d.label, tag: 'Blunt', tone: 'defiant', delta: -20, globalDelta: -3, reply: d.reply },
  ];
}

export function buildFollowUpChoices(
  npc: CapitalNpcMeta,
  tier: PerceptionTier,
  ctx: DialogueContext = DEFAULT_CTX,
): NpcFollowUpChoice[] {
  const s = hashSeed(`${npc.name}|${ctx.place}|followup`);
  const inCapital = ctx.place === 'capital';
  const dir = getZoneDirection(npc, ctx);

  const neutralLine = inCapital
    ? 'Still deciding. Words are easy—let’s see what you prove inside the Colosseum.'
    : ctx.place === 'dungeon'
      ? 'You’ve got fire, sure. Let’s see how you hold up once the real vault guardians appear.'
      : ctx.place === 'saussy'
        ? 'You seem brave enough—stay steady out there for the village.'
        : 'Still sizing you up, rookie. Keep proving yourself on missions!';

  const admiringLine = inCapital
    ? `Honestly? You’re the kind of hero this city needs. I’ll shout your name louder than the trumpets!`
    : ctx.place === 'dungeon'
      ? `You’ve completely earned my trust. If we face a Diamond Kingdom mage, I’m fighting at your side!`
      : `Truth be told, you’ve won me over completely. Clover is lucky to have a knight like you!`;

  const opinionReplies: Record<PerceptionTier, string[]> = {
    Admiring: [
      admiringLine,
      `Truth be told, you’ve won me completely. Keep charging forward with that heart!`,
    ],
    Friendly: [
      `You’ve surprised me! Loud, stubborn, sure—but you’ve got a genuine spirit.`,
      `I like you, kid. Way more grounded than half the nobles out there.`,
    ],
    Neutral: [
      neutralLine,
      `Hard to say yet, honestly. Show me what you’re made of!`,
    ],
    Skeptical: [
      `Right now? You seem more noise than skill. Prove me wrong when it counts.`,
      `If I’m blunt, you’ve got a long climb before winning my respect.`,
    ],
    Scornful: [
      `What do I think? You came across arrogant and rude. Leave me be.`,
      `Honestly, I hope someone teaches you some manners soon.`,
    ],
    Hostile: [
      inCapital ? `Nothing pleasant. Step away before I call the city patrol.` : `Nothing pleasant. Keep your distance until you cool off.`,
    ],
  };

  const routeLabel =
    ctx.place === 'dungeon'
      ? '“Where is the Golden Vault?”'
      : ctx.place === 'bulls'
        ? '“How do I enter the Great Hall?”'
        : ctx.place === 'bullsHall'
          ? '“How do I step back outside?”'
          : ctx.place === 'saussy'
            ? '“Where are the villagers?”'
            : ctx.place === 'hage'
              ? '“Point me around Hage?”'
              : '“Point me toward the Colosseum?”';

  return [
    {
      label: '“What do you think of me now?”',
      tag: 'Opinion',
      delta: 2,
      reply: pick(opinionReplies[tier], s),
    },
    {
      label: routeLabel,
      tag: 'Route',
      delta: 1,
      reply: dir,
    },
    {
      label: '“See you around!”',
      tag: 'Leave',
      delta: 0,
      reply: null,
    },
  ];
}
