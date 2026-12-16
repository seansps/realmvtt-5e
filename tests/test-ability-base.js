// Tests for the ability score Base: a typed score or a chosen increase must
// land in data.{ability}Base so recalcAttributeBonuses keeps it.
// Run: node tests/test-ability-base.js   (or via tests/run-all.js)

const { createSandbox, loadScript } = require("./sandbox");
const { assert, section, summary } = require("./test-helpers");

function setPath(obj, path, value) {
  const parts = path.split(".");
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur[parts[i]] === undefined || cur[parts[i]] === null) cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
}

function setup(data) {
  const ctx = createSandbox();
  loadScript(ctx, "feature-utils.js");
  const rec = {
    _id: "pc",
    type: "characters",
    data: { level: 1, proficiencyBonus: 2, features: [], inventory: [], ...data },
    fields: {},
  };
  ctx.record = rec;
  ctx.api.setValues = (obj, cb) => {
    Object.entries(obj || {}).forEach(([p, v]) => setPath(rec, p, v));
    if (cb) cb(rec);
  };
  // Realm writes the field's own value before its onchange runs.
  const type = (ability, value) => {
    rec.data[ability] = value;
    ctx.onAbilityScoreChanged(value, ability);
  };
  const recalc = () => {
    const fields = {};
    ctx.recalcAttributeBonuses(fields, rec);
    ctx.api.setValues(fields);
  };
  const strBonus = (n) => ({
    name: "Belt",
    data: { modifiers: [{ data: { type: "attributeBonus", field: "strength", value: n } }] },
  });
  return { ctx, rec, type, recalc, strBonus };
}

section("Typed score survives a later bonus change");
{
  const { rec, type, recalc, strBonus } = setup({
    strength: 10,
    strengthBase: 10,
    strengthBonus: 0,
  });
  type("strength", 16);
  assert("typing sets Base", rec.data.strengthBase, 16);
  assert("typed score kept", rec.data.strength, 16);
  assert("modifier follows the typed score", rec.data.strengthMod, "+3");

  rec.data.features.push(strBonus(2));
  recalc();
  assert("bonus added on top of typed score", rec.data.strength, 18);

  rec.data.features = [];
  recalc();
  assert("removing the bonus returns to the typed score", rec.data.strength, 16);
}

section("Typed score with a bonus already applied");
{
  const { rec, type, recalc, strBonus } = setup({
    strength: 12,
    strengthBase: 10,
    strengthBonus: 2,
    features: [],
  });
  rec.data.features.push(strBonus(2));
  type("strength", 17);
  assert("Base is typed score minus Bonus", rec.data.strengthBase, 15);
  rec.data.features = [];
  recalc();
  assert("dropping the bonus leaves Base", rec.data.strength, 15);
}

section("Typed score under an attributeSet floor");
{
  const { rec, type } = setup({
    constitution: 19,
    constitutionBase: 14,
    constitutionBonus: 0,
    constitutionSet: 19,
  });
  type("constitution", 15);
  assert("Base takes the typed score", rec.data.constitutionBase, 15);
  assert("score stays at the floor", rec.data.constitution, 19);
}

section("Character without a Base field (migration)");
{
  const { rec, type, recalc, strBonus } = setup({ strength: 8 });
  type("strength", 13);
  rec.data.features.push(strBonus(1));
  recalc();
  assert("typed score kept through first recalc", rec.data.strength, 14);
}

section("applyAbilityIncreasesToBase: feat and background ASIs");
{
  const { ctx, rec, recalc, strBonus } = setup({
    strength: 15,
    strengthBase: 13,
    strengthBonus: 2,
    dexterity: 12,
    constitution: 19,
    constitutionBase: 14,
    constitutionBonus: 0,
    constitutionSet: 19,
  });
  rec.data.features.push(strBonus(2));
  const scores = { "data.strength": 16, "data.dexterity": 14, "data.constitution": 20 };
  const baseFields = ctx.applyAbilityIncreasesToBase(scores, rec);
  assert("STR +1 moves Base", baseFields["data.strengthBase"], 14);
  assert("DEX +2 snapshots and moves Base", baseFields["data.dexterityBase"], 14);
  assert("CON +1 moves Base under the floor", baseFields["data.constitutionBase"], 15);
  assert("CON score stays at the floor", scores["data.constitution"], 19);
  assert("STR score unchanged", scores["data.strength"], 16);
  ctx.api.setValues({ ...scores, ...baseFields });
  recalc();
  assert("STR increase survives recalc", rec.data.strength, 16);
}

summary();
