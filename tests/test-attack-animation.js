// An attack roll's animation from end to end: attack.js picks one when none is
// set, and its impact plays only on a hit (fx-picker.js).
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createSandbox } = require("./sandbox");
const make = () => createSandbox();

const attackJs = fs.readFileSync(path.join(__dirname, "..", "rollhandlers", "attack.js"), "utf8");
function attack(d20, metadata) {
  const ctx = make();
  const plays = [];
  ctx.api.playAnimation = (animation, from, to) => plays.push({ from, to, ...animation });
  ctx.data = {
    roll: {
      total: d20 + 5,
      dice: [{ type: 20, value: d20 }],
      types: [],
      metadata: { rollName: "Attack", dc: 15, tokenId: "me", targetId: "foe", damageModifiers: [], ...metadata },
    },
  };
  new vm.Script(`(function () {\n${attackJs}\n})();`, { filename: "attack.js" }).runInContext(ctx);
  return plays;
}

const sword = { attack: "Longsword", damage: "1d8 slashing", isRanged: false };
let [play] = attack(14, sword);
assert.equal(play.animationName, "slash_1");
assert.equal(play.impactSound, "hit-slash");
[play] = attack(5, sword);
assert.equal(play.impactSound, "miss");
[play] = attack(14, { ...sword, dc: 0 });
assert.equal(play.impactSound, undefined, "with no Armor Class, nothing is said about a hit");
const blast = { attack: "Eldritch Blast", damage: "1d10 force", isRanged: true, isSpell: true };
[play] = attack(14, blast);
assert.deepEqual([play.animationName, play.impactAnimationName], ["blast_1", "burst_1"]);
[play] = attack(5, blast);
assert.deepEqual([play.animationName, play.impactAnimationName, play.impactSound], ["blast_1", "", "miss"]);

const chosen = { animationName: "fire_1", moveToDestination: true };
[play] = attack(5, { ...sword, animation: chosen });
assert.deepEqual(play, { from: "me", to: "foe", ...chosen }, "a chosen animation is untouched");
assert.equal(attack(14, { ...sword, animation: { animationName: "" } }).length, 0, "None stays silent");
assert.equal(attack(14, { attack: "Longbow", damage: "1d8 piercing", isRanged: true, targetId: undefined }).length, 0, "an arrow needs a target");

// The weapon named is in hand: swung up close, thrown at range, shot if it's a bow
[play] = attack(14, sword);
assert.equal(play.weapon, "longsword");
[play] = attack(5, sword);
assert.equal(play.weapon, "longsword", "a miss still swings");
[play] = attack(14, { attack: "Dagger", damage: "1d4 piercing", isRanged: false });
assert.deepEqual([play.weapon, !!play.moveToDestination], ["dagger", false]);
[play] = attack(14, { attack: "Dagger", damage: "1d4 piercing", isRanged: true });
assert.deepEqual([play.weapon, play.moveToDestination], ["dagger", true]);
[play] = attack(14, { attack: "Longbow", damage: "1d8 piercing", isRanged: true });
assert.deepEqual([play.weapon, play.animationName], ["longbow", "arrow_1"]);
assert.equal(attack(14, { attack: "Claw", damage: "1d6 slashing", isRanged: false })[0].weapon, undefined);
// The same for one set in the FX control to swing
const swung = { animationName: "pierce_1", weapon: "spear", moveToDestination: false };
[play] = attack(14, { attack: "Spear", damage: "1d6 piercing", isRanged: false, animation: swung });
assert.deepEqual([play.animationName, play.weapon, play.moveToDestination], ["pierce_1", "spear", false]);
[play] = attack(14, { attack: "Spear", damage: "1d6 piercing", isRanged: true, animation: swung });
assert.deepEqual([play.weapon, play.moveToDestination], ["spear", true]);

console.log("attack animation tests: ok");
