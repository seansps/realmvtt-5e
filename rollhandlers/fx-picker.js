// Picks an animation for a spell, power or attack that has none set, and plays it.
// The same file ships in the 5e, Level Up, PF1e, PF2e, 4e, Draw Steel and Shadowdark
// rulesets (in Draw Steel it's part of animations.js): change it in all of them.
//
// fxFor      a guess for anything: weapons keep their classic look, the rest is fxPick
// fxPick     a spell's or power's look, from its name, damage type, shape and school
// fxOutcome  the same guess once the attack is known to hit or miss
// fxPlay     plays a guess: an area goes up once, a self spell plays on its caster
//
// A guess carries an `fx` note for fxPlay, which takes it off before playing. An
// animation someone chose has no `fx` and is never changed here.
//
// Nothing here can stop a roll or a casting: an error only means no animation.

function fxSafely(run, otherwise = null) {
  try {
    return run();
  } catch (error) {
    if (typeof console !== "undefined") console.log("No animation:", error?.message);
    return otherwise;
  }
}

// Hue, and how far it's mixed toward white
const FX_COLORS = {
  fire: [22, 0.08], cold: [200, 0.55], acid: [97, 0.12], poison: [83, 0.19], lightning: [214, 0.5],
  thunder: [231, 0.62], force: [278, 0.25], necrotic: [129, 0.38], radiant: [45, 0.6], psychic: [315, 0.4],
  arcane: [262, 0.45], physical: [40, 0.75],
  heal: [129, 0.35], ward: [207, 0.55], curse: [275, 0.25], bless: [42, 0.5], nature: [109, 0.4], silver: [222, 0.82],
  abjuration: [206, 0.5], conjuration: [40, 0.35], divination: [187, 0.55], enchantment: [323, 0.42],
  evocation: [45, 0.6], illusion: [256, 0.48], necromancy: [127, 0.4], transmutation: [34, 0.25],
  thorns: [94, 0.14], blood: [352, 0.15], earth: [36, 0.45], ice: [207, 0.7], air: [205, 0.8],
  water: [203, 0.35], metal: [215, 0.7], plant: [104, 0.25], void: [272, 0.1], tech: [178, 0.4], strength: [24, 0.2],
};

// What flies, what lands and what fills an area, by damage type: [animation, sound]
const FX_ELEMENTS = {
  fire: { travel: ["fire_1", "travel-fire"], impact: ["engulf_1", "trap-fire"], area: ["flames_area_1", "impact-fire-big"], breath: "breath-fire" },
  cold: { travel: ["ice_1", "travel-frost"], impact: ["shards_1", "trap-frost"], area: ["frost_area_1", "trap-frost"], breath: "breath-frost" },
  acid: { travel: ["orb_1", "travel-arcane"], impact: ["splash_1", "spell-acid"], area: ["cloud_area_1", "spell-acid"], breath: "breath-acid" },
  poison: { travel: ["orb_1", "travel-arcane"], impact: ["puff_1", "impact-poison"], area: ["cloud_area_1", "trap-spores"], breath: "breath-gas" },
  lightning: { travel: ["beam_1", "travel-lightning"], impact: ["sparks_1", "impact-lightning"], area: ["lightning_area_1", "trap-lightning"], breath: "breath-lightning" },
  thunder: { travel: ["wave_1", "wind-rush"], impact: ["burst_1", "trap-thunder"], area: ["shockwave_area_1", "trap-thunder"] },
  force: { travel: ["blast_1", "travel-arcane"], impact: ["burst_1", "spell-force"], area: ["shockwave_area_1", "spell-force"] },
  necrotic: { travel: ["orb_1", "travel-dark"], impact: ["wisps_1", "spell-necrotic"], area: ["cloud_area_1", "spell-necrotic"] },
  radiant: { travel: ["orb_1", "travel-radiant"], impact: ["flash_1", "spell-radiant"], area: ["column_area_1", "spell-radiant"] },
  psychic: { travel: ["wave_1", "travel-dark"], impact: ["mind_1", "impact-psychic"], area: ["mind_area_1", "impact-psychic"] },
  arcane: { travel: ["bolt_1", "travel-arcane"], impact: ["burst_1", "impact-small"], area: ["shockwave_area_1", "spell-force"] },
  physical: { travel: ["bullet_1", "travel-arcane"], impact: ["burst_1", "hit-thump"], area: ["shockwave_area_1", "impact-wind"] },
};

// The same for what a spell is made of, which only its traits tell: water that deals
// bludgeoning damage should splash, not look like a stone
const FX_MATTER = {
  water: { travel: ["orb_1", ""], impact: ["splash_1", "water_1"], area: ["shockwave_area_1", "water_1"] },
  earth: { travel: ["bullet_1", "swing-blunt"], impact: ["burst_1", "hit-thump"], area: ["shockwave_area_1", "stone-rise"] },
  air: { travel: ["air_1", "wind-rush"], impact: ["gale_1", "impact-wind"], area: ["lift_area_1", "wind-rush"] },
  metal: { travel: ["arrow_2", "swing-blade"], impact: ["sparks_1", "hit-slash"], area: ["shockwave_area_1", "hit-slash"] },
  plant: { travel: ["orb_1", "leaves"], impact: ["leaves_1", "vines"], area: ["cloud_area_1", "vines"] },
  void: { travel: ["orb_1", "travel-dark"], impact: ["wisps_1", "spell-necrotic"], area: ["cloud_area_1", "spell-necrotic"] },
  blood: { travel: ["orb_1", "travel-dark"], impact: ["burst_1", "hit-stab"], area: ["cloud_area_1", "hit-stab"] },
};

// Traits, and Level Up's secondary schools, in this file's words
const FX_TRAIT_NAMES = {
  electricity: "lightning", sonic: "thunder", sound: "thunder", wood: "plant", plants: "plant", fungus: "plant",
  vitality: "radiant", holy: "radiant", spirit: "radiant", good: "radiant", sanctified: "radiant", light: "radiant",
  necrotic: "void", shadow: "void", darkness: "void", undead: "void", unholy: "void", evil: "void",
  psychic: "mental", telepathy: "linguistic", communication: "linguistic", compulsion: "charm",
  summoning: "summon", incarnate: "summon", thrall: "summon", shapechanging: "polymorph", morph: "polymorph",
  scrying: "detection", prediction: "detection", revelation: "detection", knowledge: "detection", senses: "detection",
  planar: "extradimensional",
};

// What a spell's traits make it, for one whose damage is physical or untyped
const FX_TRAIT_ELEMENTS = ["fire", "cold", "lightning", "acid", "thunder", "water", "earth", "air", "metal", "plant", "poison", "force", "void", "radiant"];

// Other games' names for the same damage
const FX_TYPE_NAMES = {
  electricity: "lightning", electric: "lightning", sonic: "thunder", mental: "psychic",
  negative: "necrotic", void: "necrotic", corruption: "necrotic", shadow: "necrotic",
  positive: "radiant", vitality: "radiant", holy: "radiant", spirit: "radiant",
  bludgeoning: "physical", piercing: "physical", slashing: "physical", bleed: "physical",
};

// Already the right color with no hue set
const FX_NATURAL = {
  fire: ["fire_1", "fire_2", "engulf_1", "flames_area_1", "firefall_area_1", "meteors_area_1", "explosion_1"],
  lightning: ["beam_1", "chain_1", "arc_1", "sparks_1", "shock_1", "lightning_area_1", "strike_area_1"],
};

const FX_RAY = ["bolt_2", "travel-arcane"];
const FX_SCHOOLS = { abj: "abjuration", con: "conjuration", div: "divination", enc: "enchantment", evo: "evocation", ill: "illusion", nec: "necromancy", trs: "transmutation", tra: "transmutation" };

// Looks for particular spells and features, first match wins. `travel`, `impact` and
// `area` are [animation, sound]; null takes that part away. `type` colors it as a damage
// type, `color` as anything in FX_COLORS. `self` always plays on the caster, `friendly`
// does when nothing is targeted.
const FX_NAMED = [
  // Fire
  [/\bfireball\b/, { type: "fire", at: true, travel: ["fire_2", "travel-fire"], area: ["flames_area_1", "impact-fire-big"] }],
  [/\bmeteor (swarm|storm)\b|\bfalling stars\b/, { type: "fire", at: true, travel: null, area: ["meteors_area_1", "travel-fire"], areaLands: "impact-fire-big" }],
  [/\bflame strike\b|\bdivine wrath\b/, { type: "fire", at: true, travel: null, area: ["firefall_area_1", "impact-fire-big"], cast: "cast-divine" }],
  [/\b(fire ?storm|wall of fire|incendiary cloud)\b/, { type: "fire", at: true, travel: null, area: ["flames_area_1", "impact-fire-big"] }],
  [/\bhellish rebuke\b/, { type: "fire", travel: null, impact: ["engulf_1", "trap-fire"], cast: "cast-dark" }],
  [/\bscorching ray\b|\bblazing bolt\b/, { type: "fire", travel: ["bolt_2", "travel-fire"] }],
  // Cold
  [/\bice knife\b/, { type: "cold", travel: ["arrow_2", "travel-frost"], impact: ["shards_1", "trap-frost"] }],
  [/\b(ice storm|sleet storm|wall of ice)\b/, { type: "cold", at: true, travel: null, area: ["frost_area_1", "trap-frost"] }],
  [/\bray of frost\b|\bpolar ray\b/, { type: "cold", travel: ["bolt_2", "travel-frost"] }],
  // Lightning and thunder
  [/\bchain lightning\b/, { type: "lightning", travel: ["chain_1", "travel-lightning"] }],
  [/\belectric arc\b/, { type: "lightning", travel: ["arc_1", "travel-lightning"], impact: ["shock_1", "impact-lightning"] }],
  [/\bcall lightning\b|\bstorm of vengeance\b/, { type: "lightning", at: true, travel: null, area: ["strike_area_1", "trap-lightning"], cast: "cast-nature" }],
  [/\bshocking (grasp|touch)\b|\bjolting grasp\b/, { type: "lightning", travel: ["arc_1", "travel-lightning"], impact: ["shock_1", "impact-lightning"] }],
  [/\bshatter\b|\bsound burst\b/, { type: "thunder", at: true, travel: null, area: ["shockwave_area_1", "trap-thunder"] }],
  // Force
  [/\bmagic missile\b|\bforce barrage\b/, { type: "force", travel: ["orb_1", "travel-arcane"], impact: ["burst_1", "impact-small"], count: 3 }],
  [/\beldritch blast\b/, { type: "force", travel: ["blast_1", "travel-dark"], impact: ["burst_1", "spell-force"], cast: "cast-dark" }],
  [/\bdisintegrat/, { color: [120, 0.12], travel: ["beam_1", "travel-arcane"], impact: ["sparks_1", "spell-force"] }],
  [/\b(spiritual weapon|spiritual armament|arcane sword|mage's sword)\b/, { travel: null, impact: ["burst_1", "spell-force"] }],
  // Acid and poison
  [/\bacid (arrow|grip)\b/, { type: "acid", travel: ["arrow_2", "travel-arcane"], impact: ["splash_1", "spell-acid"] }],
  [/\bpoison spray\b|\bpuff of poison\b/, { type: "poison", travel: null, impact: ["puff_1", "impact-poison"] }],
  [/\b(cloudkill|stinking cloud|toxic cloud|acid fog)\b/, { type: "poison", at: true, travel: null, area: ["cloud_area_1", "breath-gas"] }],
  // Light
  [/\bsacred flame\b|\bdivine lance\b/, { type: "radiant", travel: null, impact: ["column_1", "spell-radiant"], cast: "cast-divine" }],
  [/\bguiding bolt\b|\bsearing light\b/, { type: "radiant", travel: ["orb_1", "travel-radiant"], impact: ["flash_1", "spell-radiant"], cast: "cast-divine" }],
  [/\b(divine smite|shining smite|smite evil|branding smite)\b/, { type: "radiant", travel: null, impact: ["column_1", "spell-radiant"] }],
  [/\b(moonbeam|dawn|sunburst|daylight)\b/, { type: "radiant", at: true, travel: null, area: ["column_area_1", "spell-radiant"] }],
  [/\bturn (undead|the unholy)\b/, { type: "radiant", self: true, impact: ["nova_1", "holy-nova"], cast: "cast-divine" }],
  [/\b(color|colour) spray\b|\bprismatic (spray|sphere)\b|\bvibrant pattern\b/, { color: null, travel: null, impact: ["prism_1", "spell-radiant"] }],
  // Death
  [/\bpower word:? kill\b|\bfinger of death\b|\bdisrupt life\b|^harm$/, { type: "necrotic", travel: null, impact: ["doom_1", "curse"], cast: "cast-dark" }],
  [/\b(chill touch|void warp|vampiric touch|inflict wounds|ghoulish touch)\b/, { type: "necrotic", travel: null, impact: ["wisps_1", "spell-necrotic"], cast: "cast-dark" }],
  [/\bray of (enfeeblement|exhaustion)\b|\benfeeble\b/, { color: "curse", travel: ["bolt_2", "travel-dark"], impact: ["wisps_1", "curse"], cast: "cast-dark" }],
  [/\bray of sickness\b/, { type: "poison", travel: ["bolt_2", "travel-dark"], impact: ["puff_1", "impact-poison"] }],
  // Mind
  [/\bvicious mockery\b|\bcutting words\b|\bbiting words\b/, { type: "psychic", travel: ["notes_1", "bard-strings"], impact: ["mind_1", "impact-psychic"], cast: "" }],
  [/\b(dissonant whispers|phantasmal killer|vision of death|weird)\b/, { type: "psychic", travel: ["wave_1", "travel-dark"], impact: ["mind_1", "impact-psychic"] }],
  [/\bmind (spike|sliver|blast)\b|\bdaze\b/, { type: "psychic", travel: null, impact: ["mind_1", "impact-psychic"] }],
  [/\b(hold|charm|dominate) (person|monster|animal|beast)\b|^(charm|suggestion|mass suggestion|command|sleep|dominate|paralyze|friends)$|\bhideous laughter\b|\blaughing fit\b/, { color: "enchantment", travel: null, impact: ["charm_1", "curse"] }],
  // Nature
  [/\b(entangle|entangling flora|black tentacles|spike growth|wall of thorns|web)\b/, { color: "thorns", at: true, travel: null, area: ["cloud_area_1", "vines"] }],
  [/\b(barkskin|oaken resilience|stoneskin|mountain resilience)\b/, { color: "earth", friendly: true, travel: null, impact: ["armor_1", "stone-rise"] }],
  [/\b(fog cloud|obscuring mist|^mist$|gaseous form)\b/, { color: "silver", at: true, friendly: true, travel: null, area: ["cloud_area_1", "wind-rush"] }],
  [/^(magical )?darkness$/, { color: "curse", at: true, travel: null, area: ["cloud_area_1", "shadow"], cast: "cast-dark" }],
  [/\bgust of wind\b|\bwind wall\b|\bhydraulic push\b/, { color: "air", travel: ["wave_1", "wind-rush"], impact: ["gale_1", "impact-wind"] }],
  [/\bearthquake\b/, { color: "earth", at: true, travel: null, area: ["shockwave_area_1", "stone-rise"] }],
  [/\breverse gravity\b/, { color: "arcane", at: true, travel: null, area: ["lift_area_1", "wind-rush"] }],
  // Wards and blessings
  [/^shield$|^shield \(|\bbrace\b/, { color: "ward", self: true, impact: ["ring_1", "ward"], cast: "" }],
  [/\bmage armor\b|\bmystic armor\b|\barmor of agathys\b/, { color: "ward", friendly: true, travel: null, impact: ["armor_1", "ward"] }],
  [/\b(shield of faith|sanctuary|protection from evil|protection from good|spirit link|warding bond)\b/, { color: "bless", friendly: true, travel: null, impact: ["aegis_1", "ward"], cast: "cast-divine" }],
  [/^(mass )?(bless|aid|heroism|guidance|prayer|divine favor|benediction|heroes' feast)\b/, { color: "bless", friendly: true, travel: null, impact: ["motes_1", "buff"], cast: "cast-divine" }],
  [/\bhaste\b|\bexpeditious retreat\b|\blongstrider\b|\bfleet step\b|\btailwind\b|^(mass )?fly$|\blevitate\b/, { color: "air", friendly: true, travel: null, impact: ["swirl_1", "wind-rush"] }],
  [/\bcounterspell\b|\bdispel magic\b|\bremove curse\b/, { color: "ward", travel: null, impact: ["unravel_1", "spell-force"] }],
  [/\btime stop\b/, { color: "ward", self: true, impact: ["timestop_1", "ward"] }],
  [/\bhunter's mark\b|\bhunters mark\b|\bhunt prey\b|\bhunter's quarry\b/, { color: [10, 0.2], travel: null, impact: ["mark_1", "curse"], cast: "" }],
  [/^(hex|bane|bestow curse|curse of.*|doom|fear|cause fear|warlock's curse)$/, { color: "curse", travel: null, impact: ["wisps_1", "curse"], cast: "cast-dark" }],
  // Travel by magic
  [/\bmisty step\b|\bfey step\b/, { color: "silver", self: true, impact: ["mist_1", "teleport"] }],
  [/\bdimension(al)? door\b|\btranslocate\b/, { color: "conjuration", self: true, impact: ["door_1", "teleport"] }],
  [/\bteleport(ation)?\b|\bplane shift\b|\binterplanar teleport\b|\bword of recall\b|^gate$/, { color: "illusion", friendly: true, travel: null, impact: ["portal_1", "teleport"] }],
  // Healing, for games that count it as positive damage
  [/\bcure\b.*\bwounds\b|^(mass )?heal$|\bhealing word\b/, { color: "heal", friendly: true, travel: null, impact: ["crosses_1", "heal"] }],
  // Back from the dead
  [/\b(revivify|raise dead|resurrection|resurrect|breath of life|spare the dying|stabilize)\b/, { color: "bless", friendly: true, travel: null, impact: ["column_1", "heal"], cast: "cast-divine" }],
  [/\blay on hands\b|\bpreserve life\b|\bdivine spark\b/, { color: "bless", friendly: true, travel: null, impact: ["radiance_1", "heal"], cast: "cast-divine" }],
  // Class features
  [/^(rage|raging|bloodrage|reckless attack)$/, { color: [8, 0.1], self: true, impact: ["roar_1", "rage-surge"], cast: "" }],
  [/\bbardic inspiration\b|\bbardic performance\b|\binspire (courage|competence|heroics|greatness)\b|\bcourageous anthem\b|\bcountercharm\b/, { color: "bless", friendly: true, travel: ["notes_1", ""], impact: ["music_1", "inspire"], cast: "bard-strings" }],
  [/^(action surge|haste action|indomitable|relentless endurance)$/, { color: [24, 0.2], self: true, impact: ["surge_1", "surge"], cast: "" }],
  [/^(second wind|patient defense|step of the wind|flurry of blows)$/, { color: "air", self: true, impact: ["gale_1", "wind-rush"], cast: "" }],
  [/\bchannel divinity\b/, { color: "bless", self: true, impact: ["column_1", "spell-radiant"], cast: "cast-divine" }],
  [/^wild shape$/, { color: "nature", self: true, impact: ["leaves_1", "leaves"], cast: "cast-nature" }],
  [/^(innate sorcery|font of magic)$/, { color: "arcane", self: true, impact: ["swirl_1", "sorcery"], cast: "" }],
];

// Particular names again, for a spell that comes with traits. These go before FX_NAMED.
const FX_NAMED_TRAITS = [
  [/^(wish|miracle|alter reality|manifestation)$/, { color: "bless", friendly: true, travel: null, impact: ["nova_1", "holy-nova"] }],
  [/\bdivine wrath\b|\bdivine decree\b/, { type: "radiant", travel: null, area: ["column_area_1", "spell-radiant"], cast: "cast-divine" }],
  [/\bshatter mind\b/, { type: "psychic", travel: ["wave_1", "travel-dark"], impact: ["mind_1", "impact-psychic"] }],
  [/\bentangle fate\b/, { color: "curse", travel: null, impact: ["mark_1", "curse"] }],
  [/\bweb of (influence|eyes)\b/, { color: "divination", travel: null, impact: ["shimmer_1", "buff"] }],
  [/\bvitality web\b/, { color: "heal", friendly: true, travel: null, impact: ["radiance_1", "heal"] }],
  [/\bproduce flame\b/, { area: null }],
  [/\b(flame blade|blazing blade|blazing armory|infernal weapon)\b/, { self: true, area: null, impact: ["surge_1", "trap-fire"] }],
  [/\bfire shield\b/, { type: "fire", self: true, area: null, impact: ["dome_1", "trap-fire"] }],
  [/\bmeld into stone\b/, { color: "earth", self: true, impact: ["armor_1", "stone-rise"] }],
  [/\bfaithful hound\b/, { color: "conjuration", travel: null, impact: ["rise_1", "summon"] }],
  [/\b(insect plague|pestilence|murder of crows)\b/, { color: "thorns", travel: null, area: ["cloud_area_1", "swing-creature"], impact: ["burst_1", "hit-bite"] }],
  [/\bwall of flesh\b/, { color: "blood", at: true, travel: null, area: ["cloud_area_1", "grab-organic"], impact: ["burst_1", "hit-stab"] }],
  [/\b(glyph of warding|rune trap|symbol|zone of truth|ring of truth|forbiddance|hallow|magic circle)\b/, { color: "ward", at: true, travel: null, area: ["runes_area_1", "ward"] }],
  [/\bantilife shell\b/, { color: "ward", travel: null, area: ["runes_area_1", "ward"] }],
  [/\bpower word:? (?!kill)/, { type: "psychic", travel: null, impact: ["mind_1", "impact-psychic"] }],
  [/\bdivine word\b/, { type: "radiant", travel: null, impact: ["nova_1", "holy-nova"], cast: "cast-divine" }],
  [/^(create undead|animate dead)$/, { color: "void", travel: null, impact: ["rise_1", "summon"], cast: "cast-dark" }],
  [/\banimate (objects?|rope|armor)\b/, { color: "conjuration", travel: null, impact: ["rise_1", "summon"] }],
  [/^blight$/, { color: "void", travel: null, impact: ["wisps_1", "spell-necrotic"], cast: "cast-dark" }],
  [/^(light|everlight|dancing lights)$/, { color: "radiant", friendly: true, travel: null, area: null, impact: ["flash_1", "holy-light"] }],
  [/\bspeak with (plants|animals|stones|water)\b/, { color: "plant", friendly: true, travel: null, impact: ["shimmer_1", "buff"] }],
  [/^locate\b/, { color: "divination", travel: null, impact: ["shimmer_1", "buff"] }],
  [/\bfreedom of movement\b/, { color: "air", friendly: true, travel: null, impact: ["gale_1", "wind-rush"] }],
  [/^knock$/, { color: "arcane", travel: null, impact: ["unravel_1", "spell-force"] }],
  [/^geas$/, { color: "enchantment", travel: null, impact: ["charm_1", "curse"] }],
  [/\bfalse (life|vitality)\b/, { color: "ward", friendly: true, travel: null, impact: ["dome_1", "ward"] }],
  [/^slow$/, { color: "curse", travel: null, impact: ["timestop_1", "curse"] }],
  [/\bmagic stone\b/, { color: "bless", friendly: true, travel: null, impact: ["surge_1", "buff"] }],
  [/\bprismatic wall\b|\bchromatic wall\b|\bhypnotic pattern\b/, { color: null, at: true, travel: null, area: ["prism_area_1", "spell-radiant"], impact: ["prism_1", "spell-radiant"] }],
];

// What a spell with no damage does, by its traits: the first it has wins. Each is
// [traits, what it looks like, what it looks like when it's hostile]
const FX_TRAIT_CUES = [
  [["negation"], { color: "ward", impact: ["unravel_1", "spell-force"], area: ["runes_area_1", "spell-force"] }],
  [["healing"], { color: "heal", impact: ["crosses_1", "heal"], area: ["column_area_1", "heal"] }],
  [["teleportation"], { color: "conjuration", impact: ["door_1", "teleport"] }],
  [["summon"], { color: "conjuration", impact: ["rise_1", "summon"] }],
  [["polymorph"], { color: "transmutation", impact: ["swirl_1", "buff"] }, { color: "transmutation", impact: ["swirl_1", "curse"] }],
  [["fear"], { color: "curse", impact: ["doom_1", "curse"], area: ["cloud_area_1", "curse"] }],
  [["illusion"], { color: "illusion", impact: ["shimmer_1", "sorcery"], area: ["mind_area_1", "sorcery"] }],
  [["composition"], { color: "bless", impact: ["music_1", "inspire"], cast: "bard-strings" }, { color: "psychic", impact: ["music_1", "impact-psychic"], cast: "bard-strings" }],
  [["sleep"], { color: "illusion", impact: ["shimmer_1", "sorcery"], area: ["mind_area_1", "sorcery"] }],
  [["death"], { color: "void", impact: ["doom_1", "curse"], area: ["cloud_area_1", "curse"] }],
  [["disease", "poison"], { color: "poison", impact: ["puff_1", "impact-poison"], area: ["cloud_area_1", "trap-spores"] }],
  [["hex"], null, { color: "curse", impact: ["wisps_1", "curse"], area: ["cloud_area_1", "curse"] }],
  [["curse", "misfortune"], { color: "curse", impact: ["wisps_1", "curse"], area: ["cloud_area_1", "curse"] }],
  [["consecration"], { color: "bless", impact: ["sigil_1", "holy-light"], area: ["runes_area_1", "holy-light"] }],
  [["time"], { color: "ward", impact: ["timestop_1", "ward"] }, { color: "curse", impact: ["timestop_1", "curse"] }],
  [["fire"], { color: "fire", impact: ["surge_1", "trap-fire"], area: ["flames_area_1", "trap-fire"] }, { color: "fire", impact: ["engulf_1", "trap-fire"], area: ["flames_area_1", "trap-fire"] }],
  [["cold"], { color: "cold", impact: ["ring_1", "trap-frost"], area: ["frost_area_1", "trap-frost"] }, { color: "cold", impact: ["shards_1", "trap-frost"], area: ["frost_area_1", "trap-frost"] }],
  [["lightning"], { color: "lightning", impact: ["shock_1", "impact-lightning"], area: ["lightning_area_1", "trap-lightning"] }],
  [["water"], { color: "water", impact: ["splash_1", "water_1"], area: ["cloud_area_1", "rain-call"] }],
  [["plant"], { color: "plant", impact: ["leaves_1", "leaves"], area: ["cloud_area_1", "vines"] }],
  [["earth"], { color: "earth", impact: ["rise_1", "stone-rise"], area: ["shockwave_area_1", "stone-rise"] }, { color: "earth", impact: ["burst_1", "stone-rise"], area: ["shockwave_area_1", "stone-rise"] }],
  [["air"], { color: "air", impact: ["gale_1", "wind-rush"], area: ["lift_area_1", "wind-rush"] }],
  [["metal"], { color: "metal", impact: ["armor_1", "ward"], area: ["runes_area_1", "ward"] }, { color: "metal", impact: ["sparks_1", "grab-chain"], area: ["shockwave_area_1", "grab-chain"] }],
  [["radiant"], { color: "radiant", impact: ["radiance_1", "holy-light"], area: ["column_area_1", "holy-light"] }, { color: "radiant", impact: ["flash_1", "spell-radiant"], area: ["column_area_1", "spell-radiant"] }],
  [["void"], { color: "void", impact: ["wisps_1", "shadow"], area: ["cloud_area_1", "shadow"] }],
  [["force"], { color: "force", impact: ["ring_1", "spell-force"], area: ["runes_area_1", "spell-force"] }, { color: "force", impact: ["burst_1", "spell-force"], area: ["shockwave_area_1", "spell-force"] }],
  [["prismatic"], { color: null, impact: ["prism_1", "spell-radiant"], area: ["prism_area_1", "spell-radiant"] }],
  [["charm"], { color: "enchantment", impact: ["charm_1", "sorcery"], area: ["mind_area_1", "sorcery"] }, { color: "enchantment", impact: ["charm_1", "curse"], area: ["mind_area_1", "curse"] }],
  [["thunder"], { color: "thunder", impact: ["music_1", "inspire"] }, { color: "thunder", impact: ["burst_1", "trap-thunder"], area: ["shockwave_area_1", "trap-thunder"] }],
  [["fortune"], { color: "bless", impact: ["shimmer_1", "buff"] }],
  [["emotion"], { color: "bless", impact: ["motes_1", "inspire"], area: ["mind_area_1", "inspire"] }, { color: "enchantment", impact: ["charm_1", "curse"], area: ["mind_area_1", "curse"] }],
  [["detection"], { color: "divination", impact: ["shimmer_1", "buff"] }, null],
  [["extradimensional"], { color: "illusion", impact: ["portal_1", "teleport"] }],
  [["mental"], { color: "enchantment", impact: ["shimmer_1", "buff"], area: ["mind_area_1", "buff"] }, { color: "psychic", impact: ["mind_1", "impact-psychic"], area: ["mind_area_1", "impact-psychic"] }],
  [["linguistic"], { color: "enchantment", impact: ["shimmer_1", "buff"] }],
  [["movement"], { color: "air", impact: ["gale_1", "wind-rush"] }],
  [["obscurement"], { color: "silver", impact: ["mist_1", "buff"], area: ["cloud_area_1", "wind-rush"] }],
  [["protection"], { color: "ward", impact: ["dome_1", "ward"], area: ["runes_area_1", "ward"] }],
  [["weaponry", "unarmed"], { color: "strength", impact: ["surge_1", "surge"] }],
  [["beasts"], { color: "plant", impact: ["leaves_1", "leaves"] }],
  [["enhancement"], { color: "bless", impact: ["surge_1", "buff"] }, null],
  [["transformation"], { color: "transmutation", impact: ["swirl_1", "buff"] }],
];

// The same by words in its name, for one whose traits say nothing
const FX_WORD_CUES = [
  [/\b(counter(?!part)\w*|nullify|disjunction|negat\w*|unravel\w*|dispel\w*|antimagic|cleans\w*|purif\w*|unfetter\w*|freedom|erase|delete|redact|dismantle|disarm\w*|banish\w*|begone)\b/, { color: "ward", impact: ["unravel_1", "spell-force"], area: ["runes_area_1", "spell-force"] }],
  [/\b(time|temporal|stasis|stagnate|freeze|quicken|accelerat\w*|rewind\w*|moment|reset|paradox|hasted)\b/, { color: "ward", impact: ["timestop_1", "ward"] }, { color: "curse", impact: ["timestop_1", "curse"] }],
  [/\b(virus|hack|hat trick|algorithm|protocols?|bugfix|data|code|system|machine|computers?|tech\w*|nanites?|satellite|pga|turbocharg\w*|supercharg\w*|overclock|hyperlink|emoji|\w*moji|emoticon|paywall|optics|holo\w*|generator|dash nine|targetfinder|junk\w*|scrap|armor pga)\b/, { color: "tech", impact: ["surge_1", "surge"] }, { color: "tech", impact: ["sparks_1", "impact-lightning"] }],
  [/\b(armou?r|skin|scales|carapace|hidebound|panoply|cloak|augmentation|ablation)\b/, { color: "ward", impact: ["armor_1", "ward"] }],
  [/\b(ward\w*|shield\w*|protect\w*|barrier|aegis|guard\w*|shelter\w*|sanctu\w*|defen[sd]\w*|immunity|resist\w*|bulwark|absor\w*|endur\w*|fortif\w*|reinforc\w*|indestruct\w*|countermeasure|dampening|deflect\w*|bubble|sphere|globe|dome|wall|buffer|sacrifice|persistence|precaution|alarm|safe|safeguard|lock)\b/, { color: "ward", impact: ["dome_1", "ward"], area: ["runes_area_1", "ward"] }],
  [/\b(jump|leap|rush|steps?|stride|sprint|dash|flight|wings?|fleet|speed\w*|feet|movement|climb|gecko|retreat|landing|glid\w*|float\w*|aloft|gravity|passage|haul|motion|shift|transit|carriage|rapid|agile|push|pull|airlift|velocity|stumble|tether|acrobat\w*)\b/, { color: "air", impact: ["gale_1", "wind-rush"], area: ["lift_area_1", "wind-rush"] }],
  [/\b(blood\w*|sanguine|flesh|gore)\b/, { color: "blood", impact: ["wisps_1", "curse"], area: ["cloud_area_1", "curse"] }],
  [/\b(weapons?|strikes?|might|strength|boost|surge|battle\w*|trance|perfect\w*|enhance\w*|empower\w*|muscle|assault|blades?|fists?|axes?|bullets?|ammo|shot|staff|flourish|hero\w*|rush|fury|athletic|physical|cutting|reload|triumph|siege)\b/, { color: "strength", impact: ["surge_1", "surge"] }, { color: "physical", impact: ["burst_1", "hit-slash"] }],
  [/\b(\w*sights?|\w*vision|eyes?|\w*sens\w*|akashic|mind\w*|read\w*|know\w*|lore|memor\w*|memories|secrets?|truth|true\w*|translate|detect|signs?|track\w*|reveal\w*|foresee\w*|anticipat\w*|hypercognition|recall|recollections?|transcri\w*|scribe|cartography|speak|message|messenger|fact|discern\w*|glimpse|observation|measure|intuition|identify|commune|contact)\b/, { color: "divination", impact: ["shimmer_1", "buff"] }, { color: "curse", impact: ["wisps_1", "curse"], area: ["cloud_area_1", "curse"] }],
  [/\b(bones?|graves?|corpse|death\w*|undead|undeath\w*|ghost\w*|skelet\w*|reanimat\w*|souls?|spirits?|ecto\w*|plague)\b/, { color: "void", impact: ["wisps_1", "spell-necrotic"], area: ["cloud_area_1", "spell-necrotic"] }],
  [/\b(mend\w*|repairs?|restor\w*|renew\w*|remedy|healer's|rebirth|recovery)\b/, { color: "heal", impact: ["motes_1", "heal"] }],
  [/\b(invisib\w*|disappear\w*|vanish\w*|disguise|hide|camouflage|veil|mists?|fog|smoke)\b/, { color: "silver", impact: ["mist_1", "buff"], area: ["cloud_area_1", "wind-rush"] }],
  [/\b(luck\w*|fate|fated|odds|fortune)\b/, { color: "bless", impact: ["shimmer_1", "buff"] }, { color: "curse", impact: ["mark_1", "curse"] }],
  [/\b(create|creation|conjur\w*|build|summon\w*|servants?|servitor|companion|familiar|eidolon|mount|instant|duplicate|clone|double|temporary|tool\w*|cabin|food|victuals|rations|feast|portal|call|vessel|ally|sentinel|twin|marvelous)\b/, { color: "conjuration", impact: ["rise_1", "summon"], area: ["runes_area_1", "summon"] }],
  [/\b(lights?|glow\w*|trail|lights|lantern|star\w*|sun\w*|moon\w*|angelic|halo|radian\w*)\b/, { color: "radiant", impact: ["flash_1", "holy-light"], area: ["column_area_1", "holy-light"] }],
  [/\b(toads?|bees?|insects?|beasts?|animals?|wild\w*|fey|leaves|vines?|trees?|roots?|toys|swarm\w*|monkeys|verminous|nature's|primal|forag\w*|dinosaur)\b/, { color: "plant", impact: ["leaves_1", "leaves"], area: ["cloud_area_1", "leaves"] }],
  [/\b(songs?|hymn|raga|howl|chorus|music\w*|composition|melody|anthem|ballad|cackle)\b/, { color: "bless", impact: ["music_1", "inspire"] }, { color: "psychic", impact: ["music_1", "impact-psychic"] }],
  [/\b(hand|telekinetic|adhere|apprentice|levitat\w*|kinetic|comet|charge)\b/, { color: "force", impact: ["ring_1", "spell-force"] }],
  [/\b(edict|oath|pact|covenant|seal|atone|rites?|binding|ley|link\w*|bond\w*|heartbond|synchronize|insignia|token|contingency|swear|supplication)\b/, { color: "bless", impact: ["sigil_1", "sorcery"], area: ["runes_area_1", "sorcery"] }],
  [/\b(elemental|arcane|magic|spell\w*|runic|rune|sigil|glyph)\b/, { color: "arcane", impact: ["sigil_1", "sorcery"], area: ["runes_area_1", "sorcery"] }],
];

function fxName(name) {
  return String(name || "").toLowerCase().replace(/[’‘]/g, "'").trim();
}

// The damage types named in text or a list, in FX_ELEMENTS' terms, energy before physical
function fxTypes(damage) {
  const words = (Array.isArray(damage) ? damage.join(" ") : String(damage || "")).toLowerCase().match(/[a-z]+/g) || [];
  const types = words.map((w) => FX_TYPE_NAMES[w] || w).filter((w, i, all) => FX_ELEMENTS[w] && w !== "arcane" && all.indexOf(w) === i);
  return [...types.filter((t) => t !== "physical"), ...types.filter((t) => t === "physical")];
}

// Whether a spell's text gives it an area
function fxIsArea(text) {
  return /\d+[-\s]*(?:foot|feet|ft\.?)[-\s]*(?:high|tall|wide)?[-\s]*(?:radius|sphere|cylinder|cube|square|burst|spread)|\bradius of \d+/i.test(String(text || ""));
}

// How far an area reaches, as a scale: 1 is a 20-foot radius
function fxAreaScale(text) {
  const words = String(text || "").toLowerCase();
  const found =
    words.match(/(\d+)[-\s]*(?:foot|feet|ft\.?|')[-\s]*(?:radius|emanation|burst|spread|sphere|cylinder|cube|square)/) ||
    words.match(/radius[^.\d]{0,12}(\d+)/);
  if (!found) return 1;
  const feet = parseInt(found[1], 10) / (/cube|square/.test(found[0]) ? 2 : 1);
  return Math.min(2.5, Math.max(0.25, feet / 20));
}

// `source` is who casts it: divine, primal or nature, occult or dark, else arcane
function fxCastSound(source, school) {
  const from = fxName(source);
  if (/divine|cleric|paladin|priest|conduit|censor/.test(from) && !/arcane|wizard|sorcerer|warlock|druid|ranger/.test(from)) return "cast-divine";
  if (/primal|nature|druid|ranger|shaman|warden/.test(from) && !/arcane|wizard|sorcerer|warlock|cleric/.test(from)) return "cast-nature";
  if (school === "necromancy" || /dark|shadow/.test(from)) return "cast-dark";
  return "cast-arcane";
}

// A spell with no damage or healing: by what it does and its school
function fxPlainCue(name, school, hostile, source) {
  if (/\b(summon|conjure|animate|find (familiar|steed)|create undead|planar (ally|binding))\b/.test(name)) return { color: school || "conjuration", impact: ["rise_1", "summon"] };
  if (/\b(teleport|blink|transport|ethereal)/.test(name)) return { color: school || "illusion", impact: ["swirl_1", "teleport"] };
  if (school === "abjuration") return { color: school, impact: ["sigil_1", "ward"], area: ["runes_area_1", "ward"] };
  if (school === "necromancy") return { color: hostile ? "curse" : school, impact: ["wisps_1", "curse"], area: ["cloud_area_1", "curse"] };
  if (school === "enchantment") return { color: school, impact: ["charm_1", hostile ? "curse" : "buff"] };
  if (school === "illusion" || school === "divination") return { color: school, impact: ["shimmer_1", "buff"] };
  if (school === "conjuration") return { color: school, impact: ["rise_1", "summon"], area: ["runes_area_1", "summon"] };
  if (school === "transmutation") return hostile ? { color: school, impact: ["wisps_1", "curse"] } : { color: school, impact: ["swirl_1", "buff"] };
  if (school) return { color: FX_COLORS[school] ? school : "arcane", impact: ["motes_1", "buff"] };
  return hostile ? { color: "curse", impact: ["wisps_1", "curse"] } : { color: { "cast-divine": "bless", "cast-nature": "nature", "cast-dark": "curse" }[fxCastSound(source, "")] || "arcane", impact: ["motes_1", "buff"] };
}

// A spell's traits in this file's words: [its own, and what they stand for]
function fxTraits(traits) {
  const words = (Array.isArray(traits) ? traits : []).map((trait) => fxName(trait?.name || trait)).filter(Boolean);
  return [...new Set(words.flatMap((word) => [word, FX_TRAIT_NAMES[word] || word]))];
}

// The names to look for: Level Up's "Kreven's Potent Web" is also "potent web" and "web"
function fxNames(called) {
  const [, after] = called.match(/^\S+'s? (.+)$/) || [];
  return after ? [called, after, after.replace(/^\S+ /, "")] : [called];
}

// What a spell that comes with traits looks like when it deals no damage
function fxTraitCue(name, has, school, hostile) {
  const side = ([, friendly, unfriendly = friendly]) => (hostile ? unfriendly : friendly);
  const all = school === "illusion" ? [...has, school] : has;
  const cue =
    side(FX_TRAIT_CUES.find((row) => row[0].some((trait) => all.includes(trait)) && side(row)) || []) ||
    side(FX_WORD_CUES.find(([pattern]) => pattern.test(name)) || []);
  return cue ? { ...cue } : null;
}

// What a damaging spell is made of, when its damage alone (a blow, or none named) doesn't say
function fxMatter(name, damage, type, has) {
  const words = `${damage}`.toLowerCase();
  if (/\bvoid\b/.test(words) && type === "necrotic") return "void";
  if (type !== "physical" && type !== "arcane") return type;
  const made = FX_TRAIT_ELEMENTS.find((trait) => has.includes(trait));
  if (made) return made;
  if (/\bbleed\b/.test(words)) return "blood";
  if (/\btelekinetic\b|\bgravity\b/.test(name)) return "force";
  return has.includes("mental") ? "psychic" : type;
}

/**
 * A spell's or power's animation, or null when nothing fits.
 * name     what it's called
 * damage   text or a list with its damage types; empty when it deals none
 * healing  true, or "temp" for temporary hit points
 * attack   it's an attack roll
 * ranged   it reaches past touch
 * shape    "line", "cone", "emanation" (around the caster), "area" (around a point) or ""
 * scale    how big that area is, from fxAreaScale
 * hostile  it's an attack or allows a save
 * self     it only affects its caster
 * school, source   see fxPlainCue and fxCastSound
 * traits   the spell's traits (or secondary schools), if the ruleset has them: what
 *          it's made of and what it does, for looks its damage and school don't tell
 * isSpell  a spell with no damage still gets a look; anything else needs a name we know
 */
function fxPick(options) {
  return fxSafely(() => fxPickLook(options || {}));
}

function fxPickLook({ name = "", damage = "", healing = false, attack = false, ranged = false, shape = "", scale = 1, hostile = false, self = false, school = "", source = "", isSpell = false, traits = null } = {}) {
  const called = fxName(name);
  if (!called) return null;
  if (!shape && /\bbreath\b/.test(called)) shape = "cone";
  const hasDamage = Array.isArray(damage) ? damage.length > 0 : !!damage;
  const kind = FX_SCHOOLS[fxName(school)] || fxName(school);
  const has = Array.isArray(traits) ? fxTraits(traits) : null;
  const find = (rows, names) => (rows.find(([pattern]) => names.some((n) => pattern.test(n))) || [])[1];
  const named = (has && find(FX_NAMED_TRAITS, fxNames(called))) || find(FX_NAMED, has ? fxNames(called) : [called]);
  if (!named && !hasDamage && !healing && !isSpell) return null;

  const dealt = fxTypes(damage)[0] || (hasDamage ? "arcane" : "");
  const type = has && dealt ? fxMatter(called, damage, dealt, has) : dealt;
  const element = FX_MATTER[type] || FX_ELEMENTS[type];
  // Stone, water and blades go up where they strike; nothing flies there first
  const solid = !!has && (type === "physical" || !!FX_MATTER[type]);
  let cue;
  if (healing) {
    cue = healing === "temp" ? { color: "ward", impact: ["dome_1", "ward"] } : { color: "heal", impact: ["crosses_1", "heal"] };
    if (has && healing !== "temp") cue.area = ["column_area_1", "heal"];
    cue.friendly = true;
  } else if (element) {
    cue = { type, impact: element.impact };
    const ray = /\b(ray|beam)\b/.test(called);
    if (solid && type === "physical") {
      const blow = /slash/.test(damage) ? "hit-slash" : /pierc/.test(damage) ? "hit-pierce" : "hit-blunt";
      cue.impact = [element.impact[0], blow];
    }
    if (has?.includes("summon")) {
      cue = { color: "conjuration", impact: ["rise_1", "summon"] };
      if (shape === "area") cue.area = ["shockwave_area_1", "summon"];
    } else if (solid && (shape === "cone" || (shape === "line" && !["water", "void"].includes(type)))) {
      cue.travel = type === "air" ? element.travel : ["wave_1", "impact-wind"];
    } else if (solid && type === "physical" && attack && ranged && /pierc|slash/.test(damage)) {
      cue.travel = ["arrow_2", "swing-blade"];
    } else if (shape === "line") cue.travel = type === "lightning" ? element.travel : ["bolt_2", element.travel[1]];
    else if (shape === "cone") cue.travel = [element.travel[0], (/\bbreath\b/.test(called) && element.breath) || element.travel[1]];
    else if (shape === "area" || shape === "emanation") {
      cue.area = element.area;
      if (type !== "radiant" && !solid) cue.travel = element.travel;
    } else if (attack && ranged) cue.travel = ray ? [FX_RAY[0], element.travel[1]] : element.travel;
    else if (attack && type === "lightning") cue.travel = ["arc_1", "travel-lightning"];
    else if (type === "radiant" && hostile) cue.impact = ["column_1", "spell-radiant"];
  } else {
    cue = (has && fxTraitCue(called, has, kind, hostile || !!named?.travel)) || fxPlainCue(called, kind, hostile, source);
    // A spell known by name goes up over an area only if that's its look
    if (has && named) delete cue.area;
    cue.friendly = !hostile;
    if (attack && ranged) cue.travel = FX_RAY;
  }
  if (named) cue = { ...cue, ...named, ...(named.type && !named.color ? { color: named.type } : {}) };

  if (has && cue.type === "necrotic" && fxMatter(called, damage, "necrotic", has) === "void") cue.color = "void";

  const around = shape === "emanation" && !!cue.area;
  const hasArea = !!cue.area && (around || shape === "area" || !!cue.at);
  const onSelf = !!cue.self || (self && !hasArea && !cue.travel && !hostile);
  const travel = around || onSelf ? null : cue.travel;
  const main = travel || (hasArea ? cue.area : cue.impact);
  const lands = travel ? (hasArea ? cue.area : cue.impact) : null;
  const colorName = cue.color === undefined ? cue.type : cue.color;
  const color = Array.isArray(colorName) ? colorName : FX_COLORS[colorName];
  const natural = FX_NATURAL[colorName] || [];
  const tinted = (...names) => (color && !names.filter(Boolean).every((n) => natural.includes(n)) ? { hue: color[0], contrast: 1, brightness: color[1] } : {});

  const flight = { moveToDestination: true, stretchToDestination: travel?.[0] === "bolt_2", destinationOnly: false, startAtCenter: false };
  const inPlace = { moveToDestination: false, stretchToDestination: false, destinationOnly: true, startAtCenter: true };
  const animation = {
    animationName: main[0],
    sound: main[1],
    castSound: cue.cast ?? fxCastSound(source, kind),
    impactAnimationName: lands ? lands[0] : "",
    impactSound: lands ? lands[1] : "",
    ...(travel ? flight : inPlace),
    ...tinted(main[0], lands?.[0]),
    ...(cue.count ? { count: cue.count } : {}),
  };
  if (hasArea) {
    if (lands) animation.impactScale = scale;
    else animation.scale = scale;
    if (!lands && cue.areaLands) animation.impactSound = cue.areaLands;
  }
  animation.fx = {
    ...(onSelf ? { self: true } : {}),
    ...(around ? { around: true } : {}),
    ...(cue.friendly ? { friendly: true } : {}),
    // What the rest of an area's targets show
    ...(hasArea ? { others: { animationName: cue.impact[0], sound: cue.impact[1], castSound: "", impactAnimationName: "", impactSound: "", ...inPlace, ...tinted(cue.impact[0]) } } : {}),
  };
  return animation;
}

// Natural attacks and weapons known by name, whatever damage they deal
const FX_WEAPON_NAMES = /\b(\w*bow|\w*sword|\w*axe|\w*hammer|\w*mace|\w*spear|\w*staff|dagger|rapier|scimitar|whip|javelin|sling|pistol|\w*rifle|musket|arquebus|shotgun|revolver|gun|grenade|dynamite|bomb|gunpowder|arrows?|claws?|bite|rend|talons?|slam|tail|fists?|gore|horns?|sting|hoof|hooves|tentacles?|unarmed)\b/;

function fxIsWeapon({ name = "", damage = "", isSpell = false, healing = false, weapon = false } = {}) {
  if (isSpell || healing) return false;
  if (weapon) return true;
  const types = fxTypes(damage);
  return types.includes("physical") || (!types.length && !!damage) || FX_WEAPON_NAMES.test(fxName(name).replace(/\b(elbow|rainbow)\b/g, ""));
}

// What an attack's name says is in the attacker's hand, as Realm's own weapon
// names, first match wins. Natural attacks hold nothing (FX_BODY).
const FX_ARMS = [
  // What shoots, before the swords and spears some are named for
  [/\b(hand|pistol|one-handed) crossbow|crossbow,? \(?hand\b/, "hand_crossbow"],
  [/\b(heavy|siege|great|arbalest) ?crossbow|crossbow,? \(?heavy\b|\barbalest\b|\bballista\b/, "heavy_crossbow"],
  [/\b\w*crossbows?\b|\bcrossbolts?\b/, "light_crossbow"],
  [/\b(long|great|war|oath|composite long)bows?\b|\bdaikyu\b/, "longbow"],
  [/\b(?!elbow|rainbow|crossbow)\w*bows?\b/, "shortbow"],
  [/\bblow ?guns?\b|\bblowpipes?\b/, "blowgun"],
  [/\b(musket|arquebus|jezail|blunderbuss|long gun)s?\b/, "musket"],
  [/\b(pistol|pepperbox|derringer|flintlock)s?\b/, "pistol"],
  [/\b(halfling )?slings?( ?staff)?\b|\b(staff|stitched) ?sling\b/, "sling"],
  [/\bdarts?\b/, "dart"],
  // Named for another weapon, so ahead of it
  [/\b(sword ?breaker|parrying|punching|throwing|butterfly)? ?(dagger|knife|knives|dirk|stiletto|kukri|main-gauche|poniard|kris|katar|tanto|pugio|shiv|seax|sais?)s?\b/, "dagger"],
  [/\b(pole-?axe?|halberd|bardiche|guisarme|glaive-guisarme|fauchard|voulge|lochaber axe|bec de corbin|lucerne hammer|bill)s?\b/, "halberd"],
  [/\b(glaive|naginata|guandao|war scythe|polearm|horsechopper)s?\b/, "glaive"],
  [/\b(hand ?axe?|hatchet|tomahawk|(throwing|light) axe?)s?\b/, "handaxe"],
  [/\b(great ?axe?|(double|dire|giant|executioner'?s?) axe?)s?\b/, "greataxe"],
  [/\b(war ?pick|pick-?axe?|(heavy|light|great|ice) ?pick|pick|mattock|crow'?s beak)s?\b/, "war_pick"],
  [/\b(\w*axe|(battle|war)? ?ax)s?\b/, "battleaxe"],
  // Blades
  [/\b(great ?sword|two-?handed sword|claymore|zweihander|flamberge|no-?dachi|(o|ō)dachi|full ?blade|executioner'?s sword)s?\b/, "greatsword"],
  [/\b(short ?sword|gladius|wakizashi|dogslicer)(e?s)?\b/, "shortsword"],
  [/\b(rapier|estoc|small ?sword|sword cane|spadone)s?\b/, "rapier"],
  [/\b(scimitar|sab(er|re)|cutlass|falchion|falcata|shamshir|talwar|khopesh|katana|machete)(e?s)?\b/, "scimitar"],
  [/\b\w*swords?\b|\b(aldori|elven curve|sun|moon|star|soul|frost|flame|pact) ?blade\b/, "longsword"],
  [/\b(sickle|kama)s?\b/, "sickle"],
  [/\bscythes?\b/, "scythe"],
  // Heavy heads
  [/\b(earth ?breaker|sledge ?(hammer)?|great ?hammer|war ?maul)s?\b/, "maul"],
  [/\b(meteor hammer|\w*flails?|nunchaku|(ball and|spiked) chain)\b/, "flail"],
  [/\b(light|throwing) hammers?\b|\bhammer,? \(?light\b/, "light_hammer"],
  [/\b\w*hammers?\b/, "warhammer"],
  [/\bmorning ?stars?\b/, "morningstar"],
  [/\b(war|great|light|heavy|battle)? ?maces?\b/, "mace"],
  [/\b(great ?clubs?|tetsubo)\b/, "greatclub"],
  [/\b(war ?clubs?|clubs?|cudgel|baton|truncheon|nightstick)\b/, "club"],
  // Points on poles
  [/\b(trident|ranseur|pitchfork|(military|infernal|hell|war) ?fork)s?\b/, "trident"],
  [/\b(javelin|pilum|pila)s?\b/, "javelin"],
  [/\b(pike|sarissa)s?\b/, "pike"],
  [/\b\w*spears?\b|\bharpoons?\b|\bpartisan\b|\bspetum\b/, "spear"],
  [/\blances?\b/, "lance"],
  [/\b(quarter|war|battle|fighting|bo)? ?(staff|staves|stave)\b/, "quarterstaff"],
  [/(?<!\bpistol )\bwhips?\b/, "whip"],
];

// A body part or a plant. "Tail whip" and "hammer fist" are no weapon either.
const FX_BODY = /\b(claws?|talons?|bites?|jaws?|fangs?|teeth|maws?|beak|horns?|antlers?|tusks?|gore|tails?|tentacles?|tendrils?|tongues?|pseudopods?|slams?|fists?|punch|kick|hoof|hooves|foot|feet|legs?|arms?|wings?|fins?|pincers?|mandibles?|stingers?|spines?|quills?|unarmed|vines?|roots?|thorns?|branch(es)?|web|hair)\b/;

// Realm's guns are flintlocks: nothing stands in for a laser or a machine gun
const FX_MODERN = /\b(laser|plasma|arc|sonic|cryo\w*|zero|beam|gyrojet|semi-?auto\w*|auto\w*|assault|sniper|antimatter|machine|gauss|magnetar|rail|coil\w*|pulse\w*|coldstar|acid|shock|stun)\b/;
const FX_GUN = /\b(\w*guns?|\w*rifles?|\w*cannons?|\w*pistols?|carbine|revolver|blaster|launcher|shooter|repeater)\b/;

// A ruleset's weapon group, for a name that says nothing ("Dorn-Dergar", in the flails)
const FX_ARM_GROUPS = [
  [/crossbow/, "light_crossbow"], [/\bbows?\b/, "longbow"], [/\bslings?\b/, "sling"], [/\bdarts?\b/, "dart"], [/\bkni(fe|ves)\b/, "dagger"],
  [/light ?blade|blades ?light/, "shortsword"], [/\bswords?\b|heavy ?blade|blades ?heavy/, "longsword"], [/\baxes?\b/, "battleaxe"], [/\bpicks?\b/, "war_pick"],
  [/\bflails?\b/, "flail"], [/\bhammers?\b/, "warhammer"], [/\bmaces?\b/, "mace"], [/\bclubs?\b/, "club"], [/\bpolearms?\b/, "halberd"], [/\bspears?\b/, "spear"], [/\bsta(ff|ves)\b/, "quarterstaff"],
];

const FX_SHOOTERS = ["hand_crossbow", "light_crossbow", "heavy_crossbow", "longbow", "shortbow", "blowgun", "musket", "pistol", "sling"];

/** The weapon an attack is made with, or "" when nothing says. `group` is the ruleset's weapon group, if it has them. */
function fxArm({ name = "", damage = "", group = "", ranged = false } = {}) {
  const called = fxName(name);
  const kind = fxName(Array.isArray(group) ? group.join(" ") : group).replace(/([a-z])[-_]([a-z])/g, "$1 $2");
  // Hitting someone with a bow isn't shooting it, and a dagger pistol is a dagger up close
  const find = (rows, text) => (rows.find(([pattern, arm]) => (ranged || !FX_SHOOTERS.includes(arm)) && pattern.test(text)) || [])[1] || "";
  const grouped = kind ? find(FX_ARM_GROUPS, kind) : "";
  if (FX_BODY.test(called) && !grouped) return "";
  // A bear mauls too, but only the weapon crushes
  const maul = /\bmauls?\b/.test(called) && (grouped || /bludgeon/i.test(String(damage))) ? "maul" : "";
  const arm = maul || find(FX_ARMS, called) || grouped;
  const flintlock = arm === "pistol" || arm === "musket";
  if (flintlock && (FX_MODERN.test(called) || (kind && !/firearm/.test(kind)))) return "";
  // A gun with an axe on it is fired, not thrown
  if (ranged && !FX_SHOOTERS.includes(arm) && arm !== "dart" && (/firearm/.test(kind) || FX_GUN.test(called))) return "";
  return arm;
}

const fxIsThrown = (arm, ranged) => !!ranged && arm !== "whip" && !FX_SHOOTERS.includes(arm);

const FX_THROW = { moveToDestination: true, stretchToDestination: false, destinationOnly: false, startAtCenter: false };

/** An attack's animation with the weapon in it: swung or shot, or thrown when a weapon that doesn't shoot is used at range. */
function fxArmed(animation, options) {
  return fxSafely(() => {
    const arm = animation?.animationName ? fxArm(options) : "";
    if (!arm) return animation;
    // Realm throws a weapon whose animation travels, so one used up close can't have such a look
    if (!options.ranged && (animation.moveToDestination || animation.stretchToDestination)) return animation;
    return { ...animation, weapon: arm, ...(fxIsThrown(arm, options.ranged) ? FX_THROW : {}) };
  }, animation);
}

/** An animation someone chose, for an attack at range: a weapon set to swing is thrown instead. */
function fxChosen(animation, ranged) {
  return fxSafely(() => {
    if (!animation?.weapon || !animation.animationName || !fxIsThrown(animation.weapon, ranged) || animation.moveToDestination || animation.stretchToDestination) return animation;
    const { rotation, animationSpeed, moveSpeed, opacity, hue, contrast, brightness, ...kept } = animation;
    // The FX control saves a slash's own blue with it; any other color was chosen
    const colored = hue !== undefined && hue !== null && { slash_1: 170, slash_2: 240 }[animation.animationName] !== hue;
    return { ...kept, animationName: "arrow_1", scale: 0.3, ...(colored ? { hue, contrast, brightness } : {}), ...FX_THROW };
  }, animation);
}

// A weapon's classic look with the weapon itself, noted so fxOutcome can add how it lands
function fxWeapon(animation, options = {}) {
  const { name = "", damage = "" } = options;
  if (!animation?.animationName) return animation || null;
  const energy = fxTypes(damage).find((t) => t !== "physical") || "";
  return { ...fxArmed(animation, options), fx: { weapon: true, energy, name: fxName(name) } };
}

/** A guess for anything. `classic` gives a weapon's look from before these effects. */
function fxFor(options, classic) {
  return fxSafely(() => (fxIsWeapon(options) ? fxWeapon(classic(), options) : fxPick(options)));
}

const FX_WEAPON_SOUNDS = {
  arrow_1: ["bow-shot", "arrow-hit"],
  arrow_2: ["swing-blade", "hit-pierce"],
  bludgeon_1: ["swing-blunt", "hit-blunt"],
  pierce_1: ["swing-blade", "hit-pierce"],
  slash_1: ["swing-blade", "hit-slash"],
  slash_2: ["swing-blade", "hit-slash"],
  claws_1: ["swing-creature", "hit-claw"],
};

/** A guess once the attack is known to "hit" or "miss"; anything else changes nothing. */
function fxOutcome(animation, outcome) {
  return fxSafely(() => fxLand(animation, outcome), animation);
}

function fxLand(animation, outcome) {
  const fx = animation?.fx;
  if (!fx || (outcome !== "hit" && outcome !== "miss")) return animation;
  if (fx.weapon) {
    let [swing, hit] = FX_WEAPON_SOUNDS[animation.animationName] || [animation.sound, "hit-thump"];
    if (/\b(bite|jaws|fangs?)\b/.test(fx.name)) [swing, hit] = ["swing-creature", "hit-bite"];
    // Whips, guns and Starfinder's weapons keep their own sound
    if (!["slash_1", "slash_2", "bludgeon_1", "arrow_1", "bolt_1"].includes(animation.sound)) swing = animation.sound;
    if (outcome === "miss") return { ...animation, sound: swing, impactAnimationName: "", impactSound: "miss" };
    // A ruleset can say how a weapon lands: fx.impact, [animation, sound]
    const energy = fx.impact || FX_ELEMENTS[fx.energy]?.impact;
    return { ...animation, sound: swing, impactAnimationName: energy ? energy[0] : "", impactSound: energy ? energy[1] : hit };
  }
  if (outcome === "hit") return animation;
  // An area still goes up when it misses someone; it just doesn't touch them
  if (fx.other) return null;
  if (fx.others) return { ...animation, fx: { ...fx, others: undefined } };
  // A touch that misses never lands: only the casting shows
  if (!animation.moveToDestination && !animation.stretchToDestination) return { ...fxCasting(animation), sound: "miss" };
  return { ...animation, impactAnimationName: "", impactSound: "miss" };
}

// The caster's own flourish, for a spell with nothing targeted
function fxCasting({ castSound, hue, contrast, brightness }) {
  return {
    animationName: "motes_1", sound: castSound || "spell-cast", castSound: "", impactAnimationName: "", impactSound: "",
    moveToDestination: false, stretchToDestination: false, destinationOnly: true, startAtCenter: true,
    ...(hue !== undefined ? { hue, contrast, brightness } : {}),
    fx: { self: true },
  };
}

// The target nearest the middle of them all, where an area goes up
function fxMiddle(targets) {
  const at = (t) => {
    const p = t?.position || t;
    return Number.isFinite(p?.x) && Number.isFinite(p?.y) ? p : null;
  };
  const points = targets.map(at);
  if (targets.length < 3 || points.some((p) => !p)) return targets[0];
  const x = points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const y = points.reduce((sum, p) => sum + p.y, 0) / points.length;
  const far = (p) => (p.x - x) ** 2 + (p.y - y) ** 2;
  return targets[points.indexOf(points.reduce((best, p) => (far(p) < far(best) ? p : best)))];
}

/** What one more target of the same area shows, when each target is rolled on its own. */
function fxOther(animation) {
  return animation?.fx?.others ? { ...animation.fx.others, fx: { other: true } } : animation;
}

// Realm refuses one when there's no scene to play it on; that's nothing to report
function fxSend(look, from, to) {
  const sent = to === undefined ? api.playAnimation(look, from) : api.playAnimation(look, from, to);
  sent?.catch?.(() => {});
}

/**
 * Plays an animation from a token to its targets (token ids, tokens or getTargets
 * rows). One without an `fx` note plays at each target as it always has.
 */
function fxPlay(animation, tokenId, targets = []) {
  fxSafely(() => fxPlayAll(animation, tokenId, targets));
}

function fxPlayAll(animation, tokenId, targets) {
  if (!animation?.animationName || !tokenId || typeof api.playAnimation !== "function") return;
  const { fx, ...look } = animation;
  const list = (Array.isArray(targets) ? targets : [targets]).map((t) => t?.token || t).filter(Boolean).slice(0, 12);
  const id = (t) => t?._id || t;
  if (!fx) {
    if (list.length) list.forEach((t) => fxSend(look, tokenId, id(t)));
    else fxSend(look, tokenId);
    return;
  }
  if (fx.self) return void fxSend(look, tokenId, tokenId);
  if (fx.around) {
    fxSend(look, tokenId, tokenId);
    if (fx.others) list.filter((t) => id(t) !== tokenId).forEach((t) => fxSend(fx.others, tokenId, id(t)));
    return;
  }
  if (!list.length) {
    if (fx.friendly && !look.moveToDestination) fxSend(look, tokenId, tokenId);
    else if (fx.weapon) {
      if (!look.moveToDestination && !look.stretchToDestination && !look.destinationOnly) fxSend(look, tokenId);
    } else {
      const { fx: _, ...casting } = fxCasting(animation);
      fxSend(casting, tokenId, tokenId);
    }
    return;
  }
  const first = fx.others ? fxMiddle(list) : list[0];
  fxSend(look, tokenId, id(first));
  // One casting is heard once, however many it reaches
  const rest = fx.others || { ...look, castSound: "", sound: "" };
  list.filter((t) => t !== first).forEach((t) => fxSend(rest, tokenId, id(t)));
}
