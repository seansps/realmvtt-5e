#!/usr/bin/env node
// An item whose modifier list holds rows with no data (left by bad data or an
// old list onchange) must still equip and attune: the handlers skip those rows.
//
// Run with: node tests/test-empty-modifier-rows.js

const { createSandbox } = require("./sandbox");
const { assert, section, summary } = require("./test-helpers");

const ctx = createSandbox();

section("updateAttributes skips modifier rows with no data");

const item = {
  name: "Ioun Stone of Strength",
  data: {
    attunement: true,
    attuned: "true",
    modifiers: [
      { data: { type: "attributeBonus", valueType: "number", value: "2", field: "strength", active: true } },
      { fields: { itemOnly: { hidden: false } } },
      null,
    ],
  },
};
let threw = null;
try {
  ctx.updateAttributes(item, {});
} catch (e) {
  threw = e.message;
}
assert("no error on rows without data", threw, null);

summary();
