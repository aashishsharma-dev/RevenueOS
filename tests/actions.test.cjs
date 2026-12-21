const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");

const rules = vm.createContext({
  dateLabel: d => d, money: n => "$"+n/100, plural: (n,w)=>n+" "+w, picker:{options:[]}
});
for (const name of ["expansion.js","actions.js","copilot.js"]) {
  vm.runInContext(readFileSync(join(__dirname, "../app/static", name), "utf8"), rules);
}
const {actionPlan, planText, answer} = rules;
const a = {
  account:{id:"A-101",name:"Springfield"}, as_of:"2026-12-19",
  inventory:{assets:[]}, people:[], meetings:[],
  coverage:{rows:[
    {id:"AS-103", status:"Expired", why:"Budget pending", terms:[{contract_id:"C-105"}],
      lifecycle:{sku:"RD-80",last_sale:"2026-06-30"}},
    {id:"AS-110", status:"Excluded",scope:{id:"D-110"},why:"Hardware only"}
  ]},
  pipeline:[{id:"O-101",name:"Upgrade", amount_cents:25000000}],
  cases:[{id:"S-101",subject:"Outage",severity:"Critical"}],
  deal_links:[{asset_id:"AS-103",opportunity_id:"O-101",purpose:"Upgrade"}],
  billing_exceptions:[],renewal_reviews:[{id:"R-105",contract_id:"C-105",stage:"Pending"}]
};
const r={contracts:[],days:90};
const plan = fields => actionPlan({...a,...fields},r);
test("service first, retain the renewal, hold the existing upgrade and rule out the recorder",()=>{
  const {items,flagged}=plan({});
  assert.equal(items.map(t=>t.state).join(","),"Now,Now,On hold,Ruled out");
  assert.equal(items[0].category,"Service recovery");
  assert.match(items[1].why,/R-105/);
  assert.match(items[2].next,/O-101/);
  assert.equal(flagged,0);
  assert.ok(items.every(t=>t.owner && t.sources.length && t.next));
});
test("two assets linked to one upgrade produce one follow-up",()=>{
  const items=plan({cases:[], deal_links:[...a.deal_links,{...a.deal_links[0],asset_id:"AS-110"}]}).items;
  const upgrades=items.filter(t=>t.category==="Upgrade");
  assert.equal(upgrades.length,1);
  assert.equal(upgrades[0].state,"Now");
  assert.equal(upgrades[0].sources.length,3);
});
test("one renewal per contract, even when multiple devices expired",()=>{
  const rows=[a.coverage.rows[0],{...a.coverage.rows[0],id:"AS-X",lifecycle:null}];
  const items=plan({coverage:{rows},renewal_reviews:[]}).items.filter(t=>t.category==="Renewal");
  assert.equal(items.length,1);
  assert.equal(items[0].sources.length,2);
  assert.match(items[0].title,/Investigate/);
});
test("end of sale without a linked open deal calls for qualification",()=>{
  const upgrade=plan({cases:[],pipeline:[]}).items.find(t=>t.category==="Upgrade");
  assert.match(upgrade.title,/Qualify/);
  assert.match(upgrade.next,/unlinked/);
});
test("a linked renewal and an upgrade are distinct",()=>{
  const renewal=plan({renewal_reviews:[],deal_links:[{...a.deal_links[0],purpose:"Renewal"}]})
    .items.find(t=>t.category==="Renewal");
  assert.match(renewal.title,/existing/);
  assert.ok(renewal.sources.some(([,id])=>id==="O-101"));
});
test("only approved billing exceptions supply amounts, never pipeline or missing coverage",()=>{
  const result=plan({billing_exceptions:[{id:"W-201",asset_id:"AS-103",approved_cents:180000}],
    coverage:{rows:[{id:"AS-103",status:"Expected"},{id:"AS-110",status:"Unknown"}]}});
  assert.equal(result.flagged,180000);
  assert.ok(result.items.some(t=>t.category==="Service fulfillment"));
  assert.ok(result.items.some(t=>t.category==="Scope check"));
});
test("preview changes cannot affect downloaded decisions or copilot links",async()=>{
  const before=planText(a,r);
  rules.expansionCheck(a,new Map([["S-101","Resolved"]]));
  assert.equal(planText(a,r),before);
  assert.match(before,/On hold/);
  const replies=await answer("Show my plan",a,r);
  assert.equal(replies[1][3][0].id,"task-service");
  assert.equal((await answer("action plan for A-201",a,r))[0][0],"Account scope");
});
test("an active term nearing renewal points back to the existing renewal deal",()=>{
  const snapshot={...a,coverage:{rows:[{id:"AS-103",status:"Active",terms:[{contract_id:"C-101",in_force:true}]}]},
    deal_links:[{...a.deal_links[0],purpose:"Renewal"}]};
  const report={contracts:[{id:"C-101",ends_on:"2027-01-13",service:"Radio support"}],days:90,total_annual_cents:4800000};
  const task=actionPlan(snapshot,report).items.find(t=>t.id==="task-due");
  assert.ok(task.sources.some(([key,id])=>key==="pipeline" && id==="O-101"));
  assert.match(task.next,/linked renewal/);
});
