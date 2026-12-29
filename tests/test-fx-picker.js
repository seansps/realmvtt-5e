// The shared animation picker (fx-picker.js): real effect and sound names, the looks
// it picks, hits and misses, and who sees what when it plays.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const dir = path.join(__dirname, "..", "rollhandlers");
const file = path.join(dir, "fx-picker.js");
const code = fs.readFileSync(file, "utf8");

function load() {
  const plays = [];
  const api = { playAnimation: (animation, from, to) => plays.push({ name: animation.animationName, from, to, animation }) };
  const ctx = vm.createContext({ api, console });
  new vm.Script(`${code}\nthis.FX = { named: FX_NAMED, elements: FX_ELEMENTS, colors: FX_COLORS, matter: FX_MATTER, namedTraits: FX_NAMED_TRAITS, traitCues: FX_TRAIT_CUES, wordCues: FX_WORD_CUES, traitElements: FX_TRAIT_ELEMENTS };`, { filename: file }).runInContext(ctx);
  return { ctx, plays };
}

// What Realm has built in (realm15-client: defaultAnimations.ts, soundCatalog.ts)
const ANIMATIONS = new Set(`
  air_1 arrow_1 arrow_2 bludgeon_1 bolt_1 bolt_2 bolt_3 bullet_1 bullet_2 bullet_3 claws_1 explosion_1 fire_1
  fire_2 healing_1 ice_1 lightning_1 necrotic_1 orb_1 pierce_1 radiant_1 shield_1 slash_1 slash_2 splash_1
  blast_1 beam_1 chain_1 arc_1 wave_1 notes_1 burst_1 sparks_1 shards_1 flash_1 wisps_1 motes_1 ring_1 column_1
  shimmer_1 dome_1 rise_1 mind_1 prism_1 mark_1 music_1 roar_1 surge_1 gale_1 leaves_1 door_1 portal_1 sear_1
  radiance_1 aegis_1 armor_1 mist_1 unravel_1 puff_1 engulf_1 doom_1 timestop_1 crosses_1 swirl_1 sigil_1
  charm_1 nova_1 shock_1 flames_area_1 frost_area_1 shockwave_area_1 meteors_area_1 lightning_area_1
  cloud_area_1 runes_area_1 firefall_area_1 lift_area_1 column_area_1 prism_area_1 strike_area_1 mind_area_1
`.trim().split(/\s+/));
const SOUNDS = new Set(`
  cast-arcane cast-dark cast-divine cast-nature spell-cast summon teleport ward buff inspire bard-strings
  sorcery rage-surge surge curse shadow gaze rain-call travel-arcane travel-dark travel-fire travel-frost
  travel-lightning travel-radiant wind-rush leaves breath-acid breath-fire breath-frost breath-gas
  breath-lightning heal holy-light holy-nova impact-fire-big impact-lightning impact-poison impact-psychic
  impact-small impact-wind spell-acid spell-force spell-necrotic spell-radiant stone-rise thunder trap-fire
  trap-frost trap-lightning trap-spores trap-thunder vines bow-shot arrow-hit swing-blade swing-blunt
  swing-creature swing-tentacle miss hit-bite hit-blunt hit-claw hit-pierce hit-slash hit-stab hit-thump
  grab-chain grab-grip grab-organic water_1
`.trim().split(/\s+/));

const { ctx } = load();
const pick = (name, options = {}) => ctx.fxPick({ name, isSpell: true, ...options });
const look = (...args) => {
  const a = pick(...args);
  return a && [a.animationName, a.impactAnimationName].filter(Boolean).join(" > ");
};

// Every name it can use exists
const check = ([animation, sound], where) => {
  assert.ok(ANIMATIONS.has(animation), `${where}: no animation ${animation}`);
  assert.ok(sound === "" || SOUNDS.has(sound), `${where}: no sound ${sound}`);
};
Object.entries({ ...ctx.FX.elements, ...ctx.FX.matter }).forEach(([type, e]) => {
  ["travel", "impact", "area"].forEach((part) => check(e[part], `${type} ${part}`));
  if (e.breath) assert.ok(SOUNDS.has(e.breath));
  assert.ok(ctx.FX.colors[type], `${type} has a color`);
});
[...ctx.FX.named, ...ctx.FX.namedTraits].forEach(([pattern, cue]) => {
  ["travel", "impact", "area"].forEach((part) => cue[part] && check(cue[part], `${pattern} ${part}`));
  if (cue.cast) assert.ok(SOUNDS.has(cue.cast), `${pattern}: no sound ${cue.cast}`);
  if (typeof cue.color === "string") assert.ok(ctx.FX.colors[cue.color], `${pattern}: no color ${cue.color}`);
  assert.ok(!pattern.global, "a global pattern would match every other time");
});
[...ctx.FX.traitCues, ...ctx.FX.wordCues].forEach(([match, ...cues]) =>
  cues.filter(Boolean).forEach((cue) => {
    ["impact", "area"].forEach((part) => cue[part] && check(cue[part], `${match} ${part}`));
    if (cue.cast) assert.ok(SOUNDS.has(cue.cast), `${match}: no sound ${cue.cast}`);
    assert.ok(cue.color === null || ctx.FX.colors[cue.color], `${match}: no color ${cue.color}`);
  }),
);
ctx.FX.traitElements.forEach((type) => assert.ok(ctx.FX.matter[type] || ctx.FX.elements[type], `no element ${type}`));
["abjuration", "conjuration", "divination", "enchantment", "evocation", "illusion", "necromancy", "transmutation", ""].forEach((school) =>
  [true, false].forEach((hostile) => {
    const a = pick("Nameless", { school, hostile });
    check([a.animationName, a.sound], `${school} ${hostile}`);
    assert.ok(SOUNDS.has(a.castSound));
  }),
);

// Particular spells
assert.equal(look("Fireball", { damage: "8d6 fire", shape: "area", hostile: true }), "fire_2 > flames_area_1");
assert.equal(look("Eldritch Blast", { damage: "1d10 force", attack: true, ranged: true }), "blast_1 > burst_1");
assert.equal(look("Chain Lightning", { damage: "10d8 lightning" }), "chain_1 > sparks_1");
assert.equal(look("Sacred Flame", { damage: "1d8 radiant", hostile: true }), "column_1");
assert.equal(look("Meteor Swarm", { damage: "20d6 fire", shape: "area" }), "meteors_area_1");
assert.equal(look("Hunter’s Mark"), "mark_1", "a curly apostrophe is the same name");
assert.equal(pick("Magic Missile", { damage: "3d4 force" }).count, 3);
assert.equal(look("Cure Light Wounds", { damage: ["positive"], hostile: true }), "crosses_1");
assert.equal(look("Bless", { school: "Enchantment" }), "motes_1");

// Anything else goes by damage type and shape
assert.equal(look("Homebrew Bolt", { damage: "2d8 cold", attack: true, ranged: true }), "ice_1 > shards_1");
assert.equal(look("Homebrew Ray", { damage: "2d8 cold", attack: true, ranged: true }), "bolt_2 > shards_1");
assert.equal(pick("Homebrew Ray", { damage: "2d8 cold", attack: true, ranged: true }).stretchToDestination, true);
assert.equal(look("Homebrew Burst", { damage: "2d8 sonic", shape: "area" }), "wave_1 > shockwave_area_1");
assert.equal(look("Homebrew Curse", { school: "nec", hostile: true }), "wisps_1");
assert.equal(pick("Fire Breath", { damage: "6d6 fire", isSpell: false }).sound, "breath-fire");
assert.equal(look("Healing Light", { healing: true, damage: "1d8 vitality" }), "crosses_1", "healing wins over its damage type");
assert.equal(look("False Vigor", { healing: "temp" }), "dome_1");
assert.equal(ctx.fxPick({ name: "Second Story Work" }), null, "a feature it doesn't know plays nothing");
assert.equal(ctx.fxPick({ name: "Rage" }).animationName, "roar_1");
assert.deepEqual([...ctx.fxTypes("1d8 slashing + 1d6 electricity")], ["lightning", "physical"]);

// A ruleset that sends a spell's traits gets looks from them
const traited = (name, traits, options = {}) => look(name, { traits, ...options });
assert.equal(traited("Tidal Surge", ["Water", "Concentrate"], { hostile: true }), "splash_1");
assert.equal(traited("Pulverizing Cascade", ["Water"], { damage: "6d6 bludgeoning", shape: "area", hostile: true }), "shockwave_area_1", "nothing flies there first");
assert.equal(traited("Hurtling Stone", ["Earth"], { damage: "1d6 bludgeoning", attack: true, ranged: true }), "bullet_1 > burst_1");
assert.equal(traited("Winter Bolt", ["Cold"], { damage: "1d12 piercing", attack: true, ranged: true }), "ice_1 > shards_1");
assert.equal(traited("Dimensional Steps", ["Teleportation"]), "door_1");
assert.equal(traited("Debilitating Terror", ["Emotion", "Fear", "Mental"], { hostile: true }), "doom_1", "fear isn't a charm");
assert.equal(traited("Jealous Hex", ["Curse", "Hex"], { hostile: true }), "wisps_1");
assert.equal(traited("Stoke the Heart", ["Emotion", "Hex", "Mental"]), "motes_1", "a helpful hex isn't a curse");
assert.equal(traited("Runic Weapon", ["Concentrate"]), "surge_1", "its name, when its traits say nothing");
assert.equal(traited("Kreven's Potent Web", ["Arcane"], { shape: "area" }), "cloud_area_1", "Level Up's rare spells are known by the spell they vary");
assert.equal(traited("Web of Influence", ["Detection"]), "shimmer_1");
assert.equal(traited("Divine Wrath", ["Spirit"], { damage: "4d10 spirit", shape: "area", hostile: true }), "column_area_1", "it isn't fire");
assert.notEqual(pick("Void Warp", { damage: "2d4 void", traits: ["Void"] }).hue, pick("Heal", { healing: true, traits: ["Healing"] }).hue);
assert.equal(look("Tidal Surge", { hostile: true }), "wisps_1", "without traits nothing changes");
[null, undefined, "Fire", [null, {}, 3], {}].forEach((traits) => assert.doesNotThrow(() => pick("Odd", { traits, damage: "1d6 slashing" })));

// Fire is already orange; other damage types color what's shared
assert.equal("hue" in pick("Fire Bolt", { damage: "1d10 fire", attack: true, ranged: true }), false);
assert.notEqual(pick("X", { damage: "acid", attack: true, ranged: true }).hue, pick("X", { damage: "necrotic", attack: true, ranged: true }).hue);

// Areas are drawn to size
assert.equal(ctx.fxAreaScale("a 20-foot-radius sphere"), 1);
assert.equal(ctx.fxAreaScale("20-ft.-radius spread"), 1);
assert.equal(ctx.fxAreaScale("each creature in a 20-foot cube"), 0.5);
assert.equal(ctx.fxAreaScale("a 10-foot emanation"), 0.5);
assert.equal(ctx.fxAreaScale("one creature"), 1);

// Who sees what
const played = (animation, targets) => {
  const { ctx: c, plays } = load();
  c.fxPlay(animation, "me", targets);
  plays.forEach((p) => assert.equal("fx" in p.animation, false, "the note isn't sent to Realm"));
  return plays;
};
const names = (plays) => plays.map((p) => `${p.name}@${p.to ?? "none"}`);
const fireball = pick("Fireball", { damage: "8d6 fire", shape: "area", hostile: true });
const crowd = [{ token: { _id: "far", x: 0, y: 0 } }, { token: { _id: "mid", x: 100, y: 0 } }, { token: { _id: "end", x: 210, y: 0 } }];
assert.deepEqual(names(played(fireball, crowd)), ["fire_2@mid", "engulf_1@far", "engulf_1@end"], "an area goes up once, in the middle");
const wave = pick("Thunderwave", { damage: "2d8 thunder", shape: "emanation", hostile: true });
assert.deepEqual(names(played(wave, ["a"])), ["shockwave_area_1@me", "burst_1@a"], "one around the caster stays on them");
assert.deepEqual(names(played(pick("Shield"), ["foe"])), ["ring_1@me"], "a self spell ignores the target");
assert.deepEqual(names(played(pick("Bless"), [])), ["motes_1@me"]);
assert.deepEqual(names(played(fireball, [])), ["motes_1@me"], "with no target, only the casting shows");
const bolts = played(pick("Eldritch Blast", { damage: "force", attack: true, ranged: true }), ["a", "b"]);
assert.deepEqual(bolts.map((p) => p.animation.castSound), ["cast-dark", ""], "one casting is heard once");
assert.deepEqual(names(played({ animationName: "ice_1" }, ["a"])), ["ice_1@a"], "a chosen animation plays as it always has");
assert.deepEqual(names(played({ animationName: "ice_1" }, [undefined])), ["ice_1@none"]);
assert.deepEqual(names(played(null, ["a"])), []);
assert.deepEqual(names(played({ animationName: "" }, ["a"])), []);

// Hits and misses
const bolt = pick("Fire Bolt", { damage: "1d10 fire", attack: true, ranged: true });
assert.deepEqual(ctx.fxOutcome(bolt, "hit"), bolt);
assert.equal(ctx.fxOutcome(bolt, "miss").impactAnimationName, "");
assert.equal(ctx.fxOutcome(bolt, "miss").impactSound, "miss");
assert.deepEqual(ctx.fxOutcome(bolt, ""), bolt, "nothing given away when the card doesn't say");
const touch = pick("Inflict Wounds", { damage: "3d10 necrotic", attack: true });
assert.equal(ctx.fxOutcome(touch, "miss").fx.self, true, "a touch that misses never lands");
const chosen = { animationName: "blast_1" };
assert.equal(ctx.fxOutcome(chosen, "miss"), chosen, "a chosen animation is left alone");

// Weapons keep their look; a hit adds how it landed
const sword = ctx.fxFor({ name: "Flame Tongue", damage: "1d8 slashing + 2d6 fire" }, () => ({ animationName: "slash_1", sound: "slash_2" }));
assert.equal(sword.animationName, "slash_1");
assert.equal(ctx.fxOutcome(sword, "hit").impactAnimationName, "engulf_1");
assert.equal(ctx.fxOutcome(sword, "miss").impactAnimationName, "");
const whip = ctx.fxFor({ name: "Whip", damage: "1d4 slashing" }, () => ({ animationName: "slash_1", sound: "whip_1" }));
assert.equal(ctx.fxOutcome(whip, "hit").sound, "whip_1");
assert.equal(ctx.fxOutcome(whip, "hit").impactSound, "hit-slash");

// The weapon in hand, by name: Realm's own names (realm15-client: weaponMotions.ts)
const WEAPONS = new Set(`
  dagger shortsword longsword greatsword rapier scimitar sickle scythe handaxe battleaxe greataxe club greatclub mace
  morningstar flail light_hammer warhammer maul war_pick spear javelin trident pike lance glaive halberd quarterstaff
  shortbow longbow hand_crossbow light_crossbow heavy_crossbow pistol musket blowgun sling dart whip
`.trim().split(/\s+/));
{
  const { arms, groups, shooters } = vm.runInContext("({ arms: FX_ARMS, groups: FX_ARM_GROUPS, shooters: FX_SHOOTERS })", ctx);
  [...arms, ...groups].forEach(([, arm]) => assert.ok(WEAPONS.has(arm), arm));
  shooters.forEach((arm) => assert.ok(WEAPONS.has(arm), arm));
  WEAPONS.forEach((arm) => assert.ok(arms.some(([, a]) => a === arm) || arm === "maul", `${arm} is picked by some name`));

  const arm = (name, more) => ctx.fxArm({ name, ...more });
  const shot = { ranged: true };
  Object.entries({
    "+1 Longsword": "longsword", "Greatsword (Two-Handed)": "greatsword", "Longsword (two hands)": "longsword", Shortsword: "shortsword", "Main-Gauche": "dagger",
    "Dwarven Waraxe": "battleaxe", "Hand Axe": "handaxe", "Orc Double Axe": "greataxe", Pickaxe: "war_pick", Halberd: "halberd", "Bec de Corbin": "halberd",
    "Quarterstaff": "quarterstaff", "Staff of Fire": "quarterstaff", Longspear: "spear", "Lucerne Hammer": "halberd", "Light Hammer": "light_hammer", Whip: "whip", Lance: "lance",
  }).forEach(([name, want]) => assert.equal(arm(name), want, name));
  Object.entries({
    "Hand Crossbow": "hand_crossbow", "Crossbow, Heavy": "heavy_crossbow", "Light Crossbow": "light_crossbow", Oathbow: "longbow", "Composite Shortbow": "shortbow",
    "Flintlock Musket": "musket", "Dagger Pistol": "pistol", "Halfling Sling Staff": "sling", Blowgun: "blowgun", "Poison Dart": "dart", Javelin: "javelin",
  }).forEach(([name, want]) => assert.equal(arm(name, shot), want, name));

  // Bodies, plants and the unknown hold nothing
  ["Claw", "Bite", "Tail Whip", "Vine Whip", "Hammer Fist", "Slam", "Rend", "Jax", "Rainbow", "Elbow", "Pistol Whip", "", null, 5].forEach((name) => assert.equal(arm(name), "", String(name)));
  assert.equal(arm("Maul", { damage: "2d6 slashing" }), "", "a bear's maul");
  assert.equal(arm("Maul", { damage: "2d6 Bludgeoning" }), "maul");
  // A gun like no flintlock, and one with an axe on it
  ["Laser Pistol", "Semi-Auto Pistol", "Shotgun", "Hammer Gun", "Laser Rifle"].forEach((name) => assert.equal(arm(name, shot), "", name));
  assert.equal(arm("Dagger Pistol"), "dagger", "up close it's a dagger");
  assert.equal(arm("Longbow"), "", "hitting someone with a bow isn't shooting it");
  // A group tells when the name doesn't
  assert.equal(arm("Dorn-Dergar", { group: "flail" }), "flail");
  assert.equal(arm("Fist", { group: "brawling" }), "");
  assert.equal(arm("Rapier", { group: "sword" }), "rapier");
  assert.equal(arm("Zero Pistol", { group: "cryo", ranged: true }), "");

  // Swung in hand, thrown at range, shot from a bow
  const melee = { animationName: "pierce_1", sound: "slash_1", moveToDestination: false };
  const far = { animationName: "arrow_1", sound: "swing-blade", moveToDestination: true };
  assert.deepEqual({ ...ctx.fxArmed(melee, { name: "Dagger" }) }, { ...melee, weapon: "dagger" });
  const thrown = ctx.fxArmed({ ...melee, destinationOnly: true }, { name: "Dagger", ranged: true });
  assert.deepEqual([thrown.weapon, thrown.moveToDestination, thrown.destinationOnly], ["dagger", true, false]);
  assert.deepEqual({ ...ctx.fxArmed(far, { name: "Longbow", ranged: true }) }, { ...far, weapon: "longbow" });
  assert.equal(ctx.fxArmed(far, { name: "Dagger" }).weapon, undefined, "a look that travels would throw it");
  assert.equal(ctx.fxArmed(null, { name: "Dagger" }), null);
  assert.equal(ctx.fxOutcome(ctx.fxFor({ name: "Longsword", damage: "1d8 slashing" }, () => ({ animationName: "slash_1", sound: "slash_2" })), "miss").weapon, "longsword", "a miss still swings");

  // One set in the FX control to swing is thrown at range, with only a color someone chose
  const set = { animationName: "slash_1", weapon: "handaxe", hue: 170, contrast: 1, brightness: 0.2, moveSpeed: 5, sound: "swing-blade", impactSound: "hit-slash" };
  assert.equal(ctx.fxChosen(set, false), set);
  const hurled = ctx.fxChosen(set, true);
  assert.deepEqual([hurled.animationName, hurled.weapon, hurled.moveToDestination, hurled.hue, hurled.moveSpeed, hurled.impactSound], ["arrow_1", "handaxe", true, undefined, undefined, "hit-slash"]);
  assert.equal(ctx.fxChosen({ ...set, hue: 16 }, true).hue, 16);
  [undefined, null, { animationName: "" }, { animationName: "fire_1" }, { ...set, weapon: "longbow" }, { ...set, weapon: "whip" }, { ...set, animationName: "fire_1", moveToDestination: true }].forEach((own) => assert.equal(ctx.fxChosen(own, true), own));
}

// Rolled target by target, only the first carries the area
assert.equal(ctx.fxOther(fireball).animationName, "engulf_1");
assert.equal(ctx.fxOutcome(ctx.fxOther(fireball), "miss"), null);
assert.equal(ctx.fxOutcome(fireball, "miss").impactAnimationName, "flames_area_1", "an area goes up even if it misses someone");
assert.equal(ctx.fxOther(bolt), bolt);

// Nothing it's handed can stop a roll
const odd = [undefined, null, "", 0, [], {}, { name: 5 }, { name: {}, damage: {}, school: 3, source: [] }, { name: "Fireball", damage: 7, shape: 9, scale: "x" }, { name: ["a"], damage: [null, {}] }];
const quiet = vm.createContext({ api: { playAnimation: () => { throw new Error("no scene"); } } });
new vm.Script(code, { filename: file }).runInContext(quiet);
odd.forEach((o) => {
  assert.doesNotThrow(() => quiet.fxPlay(quiet.fxOutcome(quiet.fxPick(o), "hit"), "me", o));
  assert.doesNotThrow(() => quiet.fxPlay(quiet.fxFor(o, () => { throw new Error("x"); }), "me", [o]));
  assert.doesNotThrow(() => quiet.fxPlay(o, o, o));
});

console.log("fx picker tests: ok");
