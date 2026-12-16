// Tests for the conditions added when a creature drops to 0 HP: added once,
// never stacked again by a later hit.
// Run: node tests/test-zero-hp.js   (or via tests/run-all.js)

const fs = require("fs");
const vm = require("vm");
const { createSandbox } = require("./sandbox");
const { assert, section, summary } = require("./test-helpers");

function trackEffects(ctx) {
  const added = [];
  ctx.api.addEffect = (name) => added.push(name);
  ctx.api.addEffects = (names) => added.push(...names);
  return added;
}

section("addZeroHpEffects: character");
{
  const ctx = createSandbox();
  const added = trackEffects(ctx);
  ctx.addZeroHpEffects({ recordType: "characters", effects: [] });
  assert("adds Unconscious and Prone", added, ["Unconscious", "Prone"]);

  added.length = 0;
  ctx.addZeroHpEffects({
    recordType: "characters",
    effects: [{ name: "Unconscious" }, { name: "Prone" }],
  });
  assert("already down: adds nothing", added, []);

  added.length = 0;
  ctx.addZeroHpEffects({ recordType: "characters", effects: [{ name: "prone" }] });
  assert("already prone: adds only Unconscious", added, ["Unconscious"]);

  added.length = 0;
  ctx.addZeroHpEffects({ recordType: "characters" });
  assert("no effects list: adds both", added, ["Unconscious", "Prone"]);
}

section("addZeroHpEffects: NPC");
{
  const ctx = createSandbox();
  const added = trackEffects(ctx);
  ctx.addZeroHpEffects({ recordType: "npcs", effects: [] });
  assert("adds Dead", added, ["Dead"]);
  added.length = 0;
  ctx.addZeroHpEffects({ recordType: "npcs", effects: [{ name: "Dead" }] });
  assert("already Dead: adds nothing", added, []);
}

section("applyDeathFailures: Dead added once");
{
  const ctx = createSandbox();
  const added = trackEffects(ctx);
  ctx.api.setValueOnToken = () => {};
  ctx.applyDeathFailures({ data: { curhp: 0, deathSaveFailures: 3 }, effects: [{ name: "Dead" }] });
  assert("already Dead: adds nothing", added, []);
  ctx.applyDeathFailures({ data: { curhp: 0, deathSaveFailures: 2 }, effects: [] });
  assert("third failure adds Dead", added, ["Dead"]);
}

section("damageScript.js: a hit on a character already at 0 HP");
{
  const ctx = createSandbox();
  const added = trackEffects(ctx);
  ctx.api.floatText = () => {};
  ctx.record.data = { curhp: 0, hitpoints: 20, tempHp: 0 };
  ctx.value = 5;
  const token = {
    recordType: "characters",
    effects: [{ name: "Unconscious" }, { name: "Prone" }],
  };
  ctx.api.getToken = () => token;
  const code = fs.readFileSync(__dirname + "/../rollhandlers/damageScript.js", "utf8");
  new vm.Script(`(function(){\n${code}\n})();`, { filename: "damageScript.js" }).runInContext(ctx);
  assert("no conditions stacked", added, []);
}

summary();
