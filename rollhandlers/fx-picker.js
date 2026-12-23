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
 * isSpell  a spell with no damage still gets a look; anything else needs a name we know
 */
function fxPick(options) {
  return fxSafely(() => fxPickLook(options || {}));
}

function fxPickLook({ name = "", damage = "", healing = false, attack = false, ranged = false, shape = "", scale = 1, hostile = false, self = false, school = "", source = "", isSpell = false } = {}) {
  const called = fxName(name);
  if (!called) return null;
  if (!shape && /\bbreath\b/.test(called)) shape = "cone";
  const hasDamage = Array.isArray(damage) ? damage.length > 0 : !!damage;
  const kind = FX_SCHOOLS[fxName(school)] || fxName(school);
  const named = (FX_NAMED.find(([pattern]) => pattern.test(called)) || [])[1];
  if (!named && !hasDamage && !healing && !isSpell) return null;

  const type = fxTypes(damage)[0] || (hasDamage ? "arcane" : "");
  const element = FX_ELEMENTS[type];
  let cue;
  if (healing) {
    cue = healing === "temp" ? { color: "ward", impact: ["dome_1", "ward"] } : { color: "heal", impact: ["crosses_1", "heal"] };
    cue.friendly = true;
  } else if (element) {
    cue = { type, impact: element.impact };
    const ray = /\b(ray|beam)\b/.test(called);
    if (shape === "line") cue.travel = type === "lightning" ? element.travel : ["bolt_2", element.travel[1]];
    else if (shape === "cone") cue.travel = [element.travel[0], (/\bbreath\b/.test(called) && element.breath) || element.travel[1]];
    else if (shape === "area" || shape === "emanation") {
      cue.area = element.area;
      if (type !== "radiant") cue.travel = element.travel;
    } else if (attack && ranged) cue.travel = ray ? [FX_RAY[0], element.travel[1]] : element.travel;
    else if (attack && type === "lightning") cue.travel = ["arc_1", "travel-lightning"];
    else if (type === "radiant" && hostile) cue.impact = ["column_1", "spell-radiant"];
  } else {
    cue = fxPlainCue(called, kind, hostile, source);
    cue.friendly = !hostile;
    if (attack && ranged) cue.travel = FX_RAY;
  }
  if (named) cue = { ...cue, ...named, ...(named.type && !named.color ? { color: named.type } : {}) };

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

// A weapon's classic look, noted so fxOutcome can add how it lands
function fxWeapon(animation, { name = "", damage = "" } = {}) {
  if (!animation?.animationName) return animation || null;
  const energy = fxTypes(damage).find((t) => t !== "physical") || "";
  return { ...animation, fx: { weapon: true, energy, name: fxName(name) } };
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
    const energy = FX_ELEMENTS[fx.energy]?.impact;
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
