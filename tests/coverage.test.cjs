const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const rules = vm.createContext({picker:{options:[]}, dateLabel:s=>s, plural:(n,s)=>n+" "+s+"s"});
for (const name of ["coverage.js", "copilot.js"]) {
  vm.runInContext(readFileSync(join(__dirname, "../app/static", name), "utf8"), rules);
}
const account = {
  account:{id:"A-101"},
  inventory:{
    assets:[{id:"AS-103", serial:"RD2001", sku:"RD-80"}, {id:"AS-110", serial:"VR4001", sku:"VR-12"},
      {id:"AS-106", serial:"RD2004", status:"Unverified"}],
    products:[{name:"Network recorder",sku:"VR-12"}]
  },
  coverage:{counts:{Expired:1, Excluded:1}, rows:[
    {id:"AS-103",status:"Expired",why:"Budget deferred.",action:"Check renewal.",
      terms:[{contract_id:"C-105",note_id:"N-105",service:"Radio support",ends_on:"2026-12-18"}]},
    {id:"AS-110",status:"Excluded",scope:{id:"D-110"},why:"Hardware only.",action:"Check amendments.",terms:[]}
  ]}
};

test("coverage question takes priority over generic expiry", async () => {
  const [,radio, recorder] = await rules.answer("Why did coverage expire?", account);
  assert.match(radio[1], /2026-12-18.*Budget.*N-105/);
  assert.equal(radio[2],"coverage");
  assert.equal(recorder[3][0].id,"AS-110");
});

test("specific questions trace to the order", async () => {
  for (const key of ["recorder", "AS-110", "VR4001"]) {
    const replies = await rules.answer("Was the "+key+" ever supposed to be covered?", account);
    assert.equal(replies.length, 1);
    assert.match(replies[0][1], /Hardware only.*D-110/);
  }
});

test("outside scope, unverified and missing records stay distinct", async () => {
  assert.equal((await rules.answer("Coverage on A-201", account))[0][0], "Account scope");
  assert.equal((await rules.answer("Coverage on AS-106", account))[0][2], "assets");
  assert.equal((await rules.answer("Coverage on AS-401", account))[0][0], "Asset unavailable");
  assert.match(rules.coverageSummary({rows:[]}), /No confirmed/);
});
