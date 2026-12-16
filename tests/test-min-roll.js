// Tests for minRoll (e.g. Reliable Talent, Indomitable Might style floors) in
// the d20 roll handlers: the raised die is the one the card shows, and the
// outcome is worked out from the raised total.
// Run: node tests/test-min-roll.js   (or via tests/run-all.js)

const fs = require("fs");
const vm = require("vm");
const { createSandbox } = require("./sandbox");
const { assert, section, summary } = require("./test-helpers");

function runHandler(file, roll) {
  const ctx = createSandbox();
  const sent = [];
  ctx.api.sendMessage = (message, sentRoll) => sent.push({ message, roll: sentRoll });
  ctx.data = { roll };
  // Handlers are function bodies (some use top-level return), so run wrapped.
  const code = fs.readFileSync(__dirname + "/../rollhandlers/" + file, "utf8");
  new vm.Script(`(function(){\n${code}\n})();`, { filename: file }).runInContext(ctx);
  return sent;
}

section("setD20InRollString");
{
  const { setD20InRollString } = createSandbox();
  assert("single d20", setD20InRollString("1d20+5@(3)", 3, 10), "1d20+5@(10)");
  assert(
    "finds the d20 after another die",
    setD20InRollString("1d4+1d20+7@(3,4)", 4, 10),
    "1d4+1d20+7@(3,10)",
  );
  assert(
    "advantage: raises the kept die",
    setD20InRollString("2d20kh1+7@(2,6)", 6, 10),
    "2d20kh1+7@(2,10)",
  );
  assert("no values tail: unchanged", setD20InRollString("1d20+7", 3, 10), "1d20+7");
  assert("no matching d20: unchanged", setD20InRollString("1d20+5@(12)", 3, 10), "1d20+5@(12)");
}

section("attack.js: minRoll can turn a miss into a hit");
{
  // d20 rolled 3, +5 = 8 vs AC 14. minRoll 10 makes it 15: a hit.
  const sent = runHandler("attack.js", {
    total: 8,
    rollString: "1d20+5@(3)",
    dice: [{ type: 20, value: 3 }],
    types: [],
    metadata: { attack: "Longsword", dc: 14, minRoll: 10, damageModifiers: [] },
  });
  const card = sent[sent.length - 1];
  assert("reports a HIT from the raised total", /\]HIT\[/.test(card.message), true);
  assert("does not report a MISS", /MISS/.test(card.message), false);
  assert("card total is raised", card.roll.total, 15);
  assert("card die is raised", card.roll.rollString, "1d20+5@(10)");
}

section("attack.js: without minRoll the total decides as before");
{
  const sent = runHandler("attack.js", {
    total: 8,
    rollString: "1d20+5@(3)",
    dice: [{ type: 20, value: 3 }],
    types: [],
    metadata: { attack: "Longsword", dc: 14, damageModifiers: [] },
  });
  const card = sent[sent.length - 1];
  assert("reports a MISS", /\]MISS\[/.test(card.message), true);
  assert("rollString untouched", card.roll.rollString, "1d20+5@(3)");
}

section("save.js: raised die shown on the card");
{
  const sent = runHandler("save.js", {
    total: 6,
    rollString: "1d20+4@(2)",
    dice: [{ type: 20, value: 2 }],
    types: [],
    metadata: { rollName: "Strength Save", dc: 13, minRoll: 10 },
  });
  const card = sent[sent.length - 1];
  assert("total raised", card.roll.total, 14);
  assert("rollString die raised", card.roll.rollString, "1d20+4@(10)");
  assert("success from the raised total", /SUCCESS/.test(card.message), true);
}

section("concentration.js: raised die shown on the card");
{
  const sent = runHandler("concentration.js", {
    total: 5,
    rollString: "1d20+2@(3)",
    dice: [{ type: 20, value: 3 }],
    types: [],
    metadata: { dc: 10, minRoll: 10 },
  });
  const card = sent[sent.length - 1];
  assert("total raised", card.roll.total, 12);
  assert("rollString die raised", card.roll.rollString, "1d20+2@(10)");
}

summary();
