const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const rules = vm.createContext({picker: {options: []}});
for (const name of ["assets.js", "coverage.js", "copilot.js"]) {
  vm.runInContext(readFileSync(join(__dirname, "../app/static", name), "utf8"), rules);
}
const account = {
  account: {id: "A-101"},
  inventory: {
    assets: [{id:"AS-101", status:"Installed"},
      {id:"AS-106", status:"Unverified", reason:"Conflicting models", serial:"RD2004"}],
    counts: {Installed:1, Retired:0, Returned:0, Unverified:1}
  }
};

test("asset answers use server counts and link each exception to its evidence", async () => {
  const [summary, exception] = await rules.answer("What’s installed?", account);
  assert.match(summary[1], /1 of 2 serialized/);
  assert.equal(summary[2], "assets");
  assert.equal(summary[3][0].id, "AS-101");
  assert.equal(exception[3][0].id, "AS-106");
  assert.equal(exception[1], "Conflicting models");
});

test("missing data and unknown coverage are explicit", async () => {
  assert.match(rules.assetAnswer({assets:[]})[0][0], /No serialized/);
  assert.match((await rules.answer("Are installed assets covered?", account))[0][0], /unknown/);
});

test("the asset question respects the current account", async () => {
  const [reply] = await rules.answer("Show assets on A-201", account);
  assert.equal(reply[0], "Account scope");
});
