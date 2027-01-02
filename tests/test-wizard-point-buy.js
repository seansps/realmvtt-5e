#!/usr/bin/env node

const fs = require("fs");
const vm = require("vm");
const { assert, section, summary } = require("./test-helpers");

const html = fs.readFileSync(
  __dirname + "/../wizards/characters/step1.html",
  "utf8",
);
const script = html.slice(
  html.indexOf("<script>") + "<script>".length,
  html.indexOf("</script>"),
);

// Runs the step against a store that, like the client, can still hold the
// previous value of a field while that field's onchange handler runs.
function createStep(initial = {}) {
  const store = {};
  for (const [name, value] of Object.entries(initial)) {
    store[`data.wizard.${name}`] = value;
  }
  const api = {
    getValue: (path) => store[path],
    setValues: (values) => Object.assign(store, values),
    setHidden: (fields, hidden) =>
      fields.forEach((field) => {
        store[`fields.${field}.hidden`] = hidden;
      }),
  };
  const context = vm.createContext({ api, console });
  new vm.Script(script, { filename: "step1.html" }).runInContext(context);

  return {
    type: (field, value) => {
      context.onAttributeChange(value, field);
      store[`data.wizard.${field}`] = value;
    },
    chooseMethod: (method) => {
      context.onMethodChange(method);
      store["data.wizard.method"] = method;
    },
    total: () => store["data.wizard.remainingPoints"],
    message: () => store["data.wizard.pointBuyMsg"],
    messageHidden: () => store["fields.pointBuyMsg.hidden"],
    totalHidden: () => store["fields.remainingPoints.hidden"],
  };
}

const SCORES = {
  strength: 8,
  dexterity: 14,
  constitution: 14,
  intelligence: 10,
  wisdom: 15,
  charisma: 10,
};
const NOT_SPENT = "You have not spent all of your points.";

section("Point Buy: typing scores");

const step = createStep();
step.chooseMethod("point");
assert("starts at zero", step.total(), "0 / 27");
assert("shows the message before points are spent", step.messageHidden(), false);

for (const [field, value] of Object.entries(SCORES)) step.type(field, value);
assert("the last score typed counts", step.total(), "27 / 27");
assert("no message on a complete build", step.message(), "");
assert("message is hidden", step.messageHidden(), true);

section("Point Buy: changing one score");

step.type("charisma", 9);
assert("lowering updates at once", step.total(), "26 / 27");
assert("says points are left", step.message(), NOT_SPENT);
assert("message is shown", step.messageHidden(), false);

step.type("charisma", 11);
assert("raising updates at once", step.total(), "28 / 27");
assert(
  "says the build is over",
  step.message(),
  "You have exceeded the maximum points.",
);

step.type("charisma", 10);
assert("back to the full total", step.total(), "27 / 27");
assert("message is hidden again", step.messageHidden(), true);

section("Point Buy: switching method with scores already set");

const switched = createStep({ method: "manual", ...SCORES });
switched.chooseMethod("point");
assert("total matches the scores", switched.total(), "27 / 27");
assert("total is shown", switched.totalHidden(), false);
assert("no message on a complete build", switched.messageHidden(), true);

const short = createStep({ method: "roll", ...SCORES, wisdom: 8 });
short.chooseMethod("point");
assert("total matches a short build", short.total(), "18 / 27");
assert("message is shown", short.messageHidden(), false);
assert("says points are left", short.message(), NOT_SPENT);

short.chooseMethod("manual");
assert("manual hides the total", short.totalHidden(), true);
assert("manual hides the message", short.messageHidden(), true);

short.type("wisdom", 15);
assert("typing under manual keeps the message hidden", short.messageHidden(), true);

process.exit(summary());
