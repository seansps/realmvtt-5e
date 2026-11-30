// Tests for 5e RIV (resistance / immunity / vulnerability) handling in
// rollhandlers/common.js — getRIV parsing plus the getDamageMacro damage math
// (resistance halves, immunity zeroes, vulnerability doubles, and the
// ignore-resistance / ignore-immunity bypass used by NPC actions & traits).
// Run: node tests/test-riv.js   (or via tests/run-all.js)

const vm = require("vm");
const { createSandbox, loadScript } = require("./sandbox");
const { assert, assertIncludes, section, summary } = require("./test-helpers");

const ctx = createSandbox();
const { getRIV, getDamageMacro, getAttackerRIVContext } = ctx;

// ---- getRIV parsing --------------------------------------------------------

section("getRIV — parses resistance / immunity / vulnerability strings");
{
  const riv = getRIV({
    data: { resistances: "Acid, Fire", immunities: "Poison", vulnerabilities: "Cold" },
  });
  assertIncludes("acid resistance parsed", riv.resistances, "acid");
  assertIncludes("fire resistance parsed", riv.resistances, "fire");
  assertIncludes("poison immunity parsed", riv.immunities, "poison");
  assertIncludes("cold vulnerability parsed", riv.vulnerabilities, "cold");
}

section("getRIV — 'BPS from nonmagical attacks' phrase expands (incl. silvered)");
{
  const riv = getRIV({
    data: { resistances: "bludgeoning, piercing, and slashing from nonmagical attacks" },
  });
  assertIncludes("bludgeoning", riv.resistances, "bludgeoning");
  assertIncludes("piercing", riv.resistances, "piercing");
  assertIncludes("slashing", riv.resistances, "slashing");
  assertIncludes("silveredslashing", riv.resistances, "silveredslashing");
}

// ---- getDamageMacro damage math --------------------------------------------

// Evaluate the generated Apply_Damage / Apply_Half_Damage macro against a dummy
// NPC (huge HP so it never drops / triggers death or concentration logic) and
// return how much damage it actually took. `rivStrings` are the target's
// resistances/immunities/vulnerabilities data fields.
function damageTaken(damageByType, options, rivStrings) {
  const macro = getDamageMacro("Apply_Damage", damageByType, options);
  // Strip the ```label ... ``` fences to get the runnable body.
  const body = macro.replace(/^```[^\n]*\n/, "").replace(/\n```$/, "");

  let captured = 1000;
  const target = {
    _id: "t1",
    recordType: "npcs",
    name: "Dummy",
    record: { name: "Dummy" },
    identified: true,
    data: { curhp: 1000, hitpoints: 1000, tempHp: 0, ...rivStrings },
    effects: [],
  };

  // Swap in a mock api for the duration of the eval; record=null + isGM so the
  // macro targets our dummy via getSelectedOrDroppedToken.
  ctx.api = {
    getSelectedOrDroppedToken: () => [target],
    getSelectedOwnedTokens: () => [],
    setValueOnToken: (t, path, val) => {
      if (path === "data.curhp") captured = val;
    },
    setValueOnTokenById: () => {},
    floatText: () => {},
    sendMessage: () => {},
    addEffect: () => {},
    addEffects: () => {},
    removeEffectById: () => {},
    editMessage: () => {},
    showNotification: () => {},
  };
  ctx.record = null;
  ctx.isGM = true;
  ctx.userId = "u1";

  new vm.Script(`(function(){\n${body}\n})();`, {
    filename: "apply-damage.js",
  }).runInContext(ctx);

  return 1000 - captured;
}

section("getDamageMacro — base RIV math");
{
  assert("no RIV → full damage", damageTaken({ acid: 20 }, {}, {}), 20);
  assert("resistance → half", damageTaken({ acid: 20 }, {}, { resistances: "acid" }), 10);
  assert("immunity → zero", damageTaken({ acid: 20 }, {}, { immunities: "acid" }), 0);
  assert(
    "vulnerability → double",
    damageTaken({ acid: 20 }, {}, { vulnerabilities: "acid" }),
    40,
  );
  assert(
    "RIV is type-scoped: fire resistance doesn't reduce acid damage",
    damageTaken({ acid: 20 }, {}, { resistances: "fire" }),
    20,
  );
}

section("getDamageMacro — ignore-resistance / ignore-immunity bypass");
{
  assert(
    "ignore resistance → full despite resistance",
    damageTaken({ acid: 20 }, { damageIgnoresResistances: ["acid"] }, { resistances: "acid" }),
    20,
  );
  assert(
    "ignore immunity → full despite immunity",
    damageTaken({ acid: 20 }, { damageIgnoresImmunities: ["acid"] }, { immunities: "acid" }),
    20,
  );
  assert(
    "ignore is type-scoped: ignoring acid doesn't bypass fire resistance",
    damageTaken({ fire: 20 }, { damageIgnoresResistances: ["acid"] }, { resistances: "fire" }),
    10,
  );
  assert(
    "mixed instance: acid resistance ignored (full) + fire resisted (half)",
    damageTaken(
      { acid: 20, fire: 20 },
      { damageIgnoresResistances: ["acid"] },
      { resistances: "acid, fire" },
    ),
    30,
  );
}

section("getDamageMacro — half damage (save for half) with RIV");
{
  assert("isHalf, no RIV → half", damageTaken({ acid: 20 }, { isHalf: true }, {}), 10);
  assert(
    "isHalf + resistance: floor(20/2)=10 then halved → 5",
    damageTaken({ acid: 20 }, { isHalf: true }, { resistances: "acid" }),
    5,
  );
  assert(
    "isHalf + immunity → 0",
    damageTaken({ acid: 20 }, { isHalf: true }, { immunities: "acid" }),
    0,
  );
}

// Absorption: a damage type the target absorbs deals no damage and instead
// heals it for that amount (capped at max HP). Sourced from an "absorption"
// modifier on a feature (e.g. Shambling Mound's Lightning Absorption). Returns
// the target's final curhp so both the no-damage and the healing are checked.
function finalHpWithAbsorption(damageByType, options, { curhp, hitpoints, features }) {
  const macro = getDamageMacro("Apply_Damage", damageByType, options);
  const body = macro.replace(/^```[^\n]*\n/, "").replace(/\n```$/, "");

  let captured = curhp;
  const target = {
    _id: "t1",
    recordType: "npcs",
    name: "Dummy",
    record: { name: "Dummy" },
    identified: true,
    data: { curhp, hitpoints, tempHp: 0, features: features || [] },
    effects: [],
  };

  ctx.api = {
    getSelectedOrDroppedToken: () => [target],
    getSelectedOwnedTokens: () => [],
    setValueOnToken: (t, path, val) => {
      if (path === "data.curhp") captured = val;
    },
    setValueOnTokenById: () => {},
    floatText: () => {},
    sendMessage: () => {},
    addEffect: () => {},
    addEffects: () => {},
    removeEffectById: () => {},
    editMessage: () => {},
    showNotification: () => {},
  };
  ctx.record = null;
  ctx.isGM = true;
  ctx.userId = "u1";

  new vm.Script(`(function(){\n${body}\n})();`, {
    filename: "apply-damage-absorption.js",
  }).runInContext(ctx);

  return captured;
}

section("getDamageMacro — absorption heals instead of damaging");
{
  const lightningAbsorption = [
    {
      name: "Lightning Absorption",
      data: {
        modifiers: [
          {
            data: {
              type: "absorption",
              valueType: "string",
              value: "lightning",
              active: true,
            },
          },
        ],
      },
    },
  ];

  assert(
    "absorbed type heals: 100 curhp + 15 lightning → 115",
    finalHpWithAbsorption(
      { lightning: 15 },
      {},
      { curhp: 100, hitpoints: 200, features: lightningAbsorption },
    ),
    115,
  );
  assert(
    "healing is capped at max HP",
    finalHpWithAbsorption(
      { lightning: 15 },
      {},
      { curhp: 195, hitpoints: 200, features: lightningAbsorption },
    ),
    200,
  );
  assert(
    "non-absorbed type still damages while absorbed type heals: -20 fire +15 lightning → 95",
    finalHpWithAbsorption(
      { fire: 20, lightning: 15 },
      {},
      { curhp: 100, hitpoints: 200, features: lightningAbsorption },
    ),
    95,
  );
  assert(
    "isHalf halves the absorbed healing: floor(15/2)=7 → 107",
    finalHpWithAbsorption(
      { lightning: 15 },
      { isHalf: true },
      { curhp: 100, hitpoints: 200, features: lightningAbsorption },
    ),
    107,
  );
}

// ---- Conditional RIV: attacker-effect gated (Rakshasa + Bless) ---------------

const RAKSHASA_VULN =
  "Piercing damage from weapons wielded by creatures under the effect of a Bless spell";
const blessedWeapon = { isWeaponAttack: true, attackerEffects: ["bless"] };

section("getRIV — conditional vulnerability resolves against attacker context");
{
  const rak = { data: { vulnerabilities: RAKSHASA_VULN } };

  const none = getRIV(rak);
  assert("no context → piercing not vulnerable", none.vulnerabilities.includes("piercing"), false);
  assert("no context → phrase not left as a junk entry", none.vulnerabilities.length, 0);

  assertIncludes(
    "blessed weapon attacker → piercing vulnerable",
    getRIV(rak, blessedWeapon).vulnerabilities,
    "piercing",
  );
  assert(
    "weapon attacker without Bless → not vulnerable",
    getRIV(rak, { isWeaponAttack: true, attackerEffects: ["haste"] }).vulnerabilities.includes("piercing"),
    false,
  );
  assert(
    "blessed attacker but not a weapon attack → not vulnerable",
    getRIV(rak, { isWeaponAttack: false, attackerEffects: ["bless"] }).vulnerabilities.includes("piercing"),
    false,
  );
  assert(
    "only the named type is granted (no slashing)",
    getRIV(rak, blessedWeapon).vulnerabilities.includes("slashing"),
    false,
  );
}

section("getRIV — conditional entry coexists with plain entries");
{
  const riv = getRIV(
    { data: { vulnerabilities: `Cold; ${RAKSHASA_VULN}`, resistances: "Fire" } },
    { isWeaponAttack: true, attackerEffects: [] },
  );
  assertIncludes("plain cold vulnerability still parsed", riv.vulnerabilities, "cold");
  assert("conditional unmet → only cold", riv.vulnerabilities.length, 1);
  assertIncludes("resistances unaffected", riv.resistances, "fire");

  const met = getRIV(
    { data: { vulnerabilities: `Cold; ${RAKSHASA_VULN}` } },
    blessedWeapon,
  );
  assertIncludes("met → cold", met.vulnerabilities, "cold");
  assertIncludes("met → piercing", met.vulnerabilities, "piercing");
}

section("getRIV — phrase variants (no 'damage', 'an', multiple types)");
{
  const riv = getRIV(
    {
      data: {
        vulnerabilities:
          "bludgeoning and piercing from weapons wielded by creatures under the effect of an Enlarge/Reduce spell",
      },
    },
    { isWeaponAttack: true, attackerEffects: ["enlarge-reduce"] },
  );
  assertIncludes("bludgeoning", riv.vulnerabilities, "bludgeoning");
  assertIncludes("piercing", riv.vulnerabilities, "piercing");
}

section("getRIV — BPS nonmagical phrase is not mistaken for a conditional");
{
  const riv = getRIV(
    { data: { resistances: "bludgeoning, piercing, and slashing from nonmagical attacks" } },
    blessedWeapon,
  );
  assertIncludes("bludgeoning", riv.resistances, "bludgeoning");
  assertIncludes("silveredpiercing", riv.resistances, "silveredpiercing");
}

section("getAttackerRIVContext — snapshots weapon flag and slugged effect names");
{
  const c = getAttackerRIVContext(
    { effects: [{ name: "Bless" }, { name: "Shield of Faith" }] },
    true,
  );
  assert("isWeaponAttack true", c.isWeaponAttack, true);
  assertIncludes("bless slug", c.attackerEffects, "bless");
  assertIncludes("multi-word slug", c.attackerEffects, "shield-of-faith");
  assert("non-true weapon flag → false", getAttackerRIVContext({ effects: [] }, undefined).isWeaponAttack, false);
  assert("no token → empty effects", getAttackerRIVContext(null, true).attackerEffects.length, 0);
}

// ---- damage.js end-to-end: roll → Apply_Damage macro → HP ------------------

// Runs rollhandlers/damage.js for a damage roll with the given metadata, pulls
// the Apply_Damage (or Apply_Half_Damage) macro out of the chat message, and
// runs it against a dummy target. Returns damage taken.
function damageJsTaken(types, metadata, targetData, macroName = "Apply_Damage") {
  const dctx = createSandbox();
  let posted = "";
  dctx.api.sendMessage = (msg) => {
    if (!posted) posted = msg;
  };
  dctx.data = {
    roll: { total: types.reduce((a, t) => a + t.value, 0), types, metadata },
  };
  loadScript(dctx, "damage.js");

  const m = posted.match(new RegExp("```" + macroName + "\\n([\\s\\S]*?)\\n```\\n"));
  if (!m) throw new Error(`${macroName} macro not found in damage message`);

  let captured = 1000;
  const target = {
    _id: "t1",
    recordType: "npcs",
    name: "Dummy",
    record: { name: "Dummy" },
    identified: true,
    data: { curhp: 1000, hitpoints: 1000, tempHp: 0, ...targetData },
    effects: [],
  };
  dctx.api = {
    ...dctx.api,
    getSelectedOrDroppedToken: () => [target],
    getSelectedOwnedTokens: () => [],
    setValueOnToken: (t, path, val) => {
      if (path === "data.curhp") captured = val;
    },
    setValueOnTokenById: () => {},
    floatText: () => {},
    sendMessage: () => {},
    addEffect: () => {},
    addEffects: () => {},
    removeEffectById: () => {},
    editMessage: () => {},
    showNotification: () => {},
  };
  dctx.record = null;
  dctx.isGM = true;
  dctx.userId = "u1";
  new vm.Script(`(function(){\n${m[1]}\n})();`, { filename: macroName + ".js" }).runInContext(dctx);
  return 1000 - captured;
}

section("damage.js — base RIV math unchanged (regression)");
{
  const p10 = [{ type: "piercing", value: 10 }];
  assert("no RIV → full", damageJsTaken(p10, {}, {}), 10);
  assert("resistance → half", damageJsTaken(p10, {}, { resistances: "piercing" }), 5);
  assert("immunity → zero", damageJsTaken(p10, {}, { immunities: "piercing" }), 0);
  assert("vulnerability → double", damageJsTaken(p10, {}, { vulnerabilities: "piercing" }), 20);
  assert(
    "ignore resistance metadata still bypasses",
    damageJsTaken(p10, { damageIgnoresResistances: "piercing" }, { resistances: "piercing" }),
    10,
  );
  assert(
    "spell vulnerability still keyed off isSpell",
    damageJsTaken([{ type: "fire", value: 10 }], { isSpell: true }, { vulnerabilities: "spell" }),
    20,
  );
}

section("damage.js — Rakshasa Bless vulnerability");
{
  const rak = { vulnerabilities: RAKSHASA_VULN };
  const p10 = [{ type: "piercing", value: 10 }];
  const blessedMeta = { isWeaponAttack: true, attackerEffects: ["bless"] };

  assert("blessed weapon piercing → doubled", damageJsTaken(p10, blessedMeta, rak), 20);
  assert("unblessed weapon piercing → normal", damageJsTaken(p10, { isWeaponAttack: true, attackerEffects: [] }, rak), 10);
  assert("old roll with no context metadata → normal", damageJsTaken(p10, {}, rak), 10);
  assert(
    "blessed non-weapon (e.g. spell) piercing → normal",
    damageJsTaken(p10, { isWeaponAttack: false, attackerEffects: ["bless"], isSpell: true }, rak),
    10,
  );
  assert(
    "blessed weapon, slashing → normal",
    damageJsTaken([{ type: "slashing", value: 10 }], blessedMeta, rak),
    10,
  );
  assert(
    "mixed: 10 piercing (x2) + 6 radiant → 26",
    damageJsTaken([{ type: "piercing", value: 10 }, { type: "radiant", value: 6 }], blessedMeta, rak),
    26,
  );
  assert(
    "half-damage macro: floor(10/2)=5 x2 → 10",
    damageJsTaken(p10, blessedMeta, rak, "Apply_Half_Damage"),
    10,
  );
}

section("attack.js — forwards weapon/Bless context into the Roll Damage button");
{
  const actx = createSandbox();
  let posted = "";
  actx.api.sendMessage = (msg) => {
    if (!posted) posted = msg;
  };
  actx.data = {
    roll: {
      total: 25,
      dice: [{ type: 20, value: 15 }],
      types: [],
      metadata: {
        attack: "Longsword",
        dc: 17,
        damage: "1d8 piercing",
        damageModifiers: [],
        isWeaponAttack: true,
        attackerEffects: ["bless"],
      },
    },
  };
  // attack.js is a handler body (uses top-level return), so run it wrapped.
  const attackCode = require("fs").readFileSync(__dirname + "/../rollhandlers/attack.js", "utf8");
  new vm.Script(`(function(){\n${attackCode}\n})();`, { filename: "attack.js" }).runInContext(actx);
  assert("damage button carries isWeaponAttack", /"isWeaponAttack":true/.test(posted), true);
  assert("damage button carries attackerEffects", /"attackerEffects":\["bless"\]/.test(posted), true);
}

process.exit(summary());
