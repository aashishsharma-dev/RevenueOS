// Optional developer checks. Run with Node's built-in test runner, no packages.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const rules = vm.createContext({
  dateLabel: date => date, money: cents => '$' + cents / 100,
  plural: (n, word) => n + ' ' + word, picker: {options: []}
});
for (const name of ['expansion.js', 'copilot.js']) {
  vm.runInContext(readFileSync(join(__dirname, '../app/static', name), 'utf8'), rules);
}
const { expansionCheck, handoffLines, actionsFor, answer } = rules;

const account = {
  account: {id: 'A-101', name: 'City of Springfield'}, as_of: '2026-12-19',
  cases: [
    {id:'S-101', severity:'Critical', status:'Escalated', opened_on:'2026-12-02', subject:'Outage'},
    {id:'S-102', severity:'High', status:'In progress', opened_on:'2026-12-12', subject:'Sync'}
  ],
  meetings: [{id:'M-102', held_on:'2026-12-05', follow_up:'Confirm recovery timing'}],
  pipeline: [{id:'O-101', name:'Fleet upgrade', stage:'Proposal', amount_cents:25000000, expected_close:'2027-02-12'}],
  pipeline_cents: 25000000
};
const renewals = {days:90, contracts:[{id:'C-101', service:'Device management',
  annual_cents:4800000, ends_on:'2027-01-13'}], total_annual_cents:4800000};
const suggestsDeal = a => actionsFor(a, renewals).some(entry => entry[2] === 'pipeline');

test('Critical and High both count, only the later case opened after the meeting', () => {
  const check = expansionCheck(account);
  assert.equal(check.blockers.length, 2);
  assert.equal(check.newCases.length, 1);
  assert.equal(check.newCases[0].id, 'S-102');
  assert.equal(suggestsDeal(account), false);
  assert.ok(actionsFor(account, renewals).some(e => e[2] === 'active'));
});

test('resolving only Critical leaves High as a blocker', () => {
  const check = expansionCheck(account, new Map([['S-101', 'Resolved']]));
  assert.equal(check.state, 'hold');
  assert.equal(check.blockers[0].id, 'S-102');
});

test('a simulated downgrade changes the preview only', () => {
  const before = handoffLines(account, renewals).join('\n');
  const check = expansionCheck(account, new Map([['S-101', 'Resolved'], ['S-102','Medium']]));
  assert.equal(check.state, 'review');
  assert.equal(check.monitor[0].id, 'S-102');
  assert.equal(expansionCheck(account).state, 'hold');
  assert.match(before, /Defer the expansion pitch/);
  assert.match(before, /Since that meeting · S-102 opened 2026-12-12/);
  assert.match(before, /Open pipeline · \$250000/);
  assert.equal(handoffLines(account, renewals).join('\n'), before);
});

for (const [severity, expected] of [['Critical',false], ['High',false], ['Medium',true], ['Unknown',false]]) {
  test(severity + ' severity agrees across policy and both copilot paths', async () => {
    const a = {...account, cases:[{...account.cases[0],severity}]};
    assert.equal(suggestsDeal(a), expected);
    const [reply] = await answer('Should I pitch expansion?', a, renewals);
    assert.equal(reply[0], expansionCheck(a).title);
    assert.equal(reply[0] === 'Explore expansion', expected);
  });
}

test('resolved cases do not block and no deal means no expansion suggestion', () => {
  const a = {...account, cases:[{...account.cases[0], status:'Resolved'}]};
  assert.equal(suggestsDeal(a), true);
  assert.equal(expansionCheck({...a, pipeline:[]}).state, 'none');
  assert.equal(suggestsDeal({...a, pipeline:[]}), false);
});

test('missing notes stay unknown and another account cannot be queried', async () => {
  const a = {...account, meetings:[{id:'M-301', held_on:'2026-12-10', notes:null}]};
  assert.match(handoffLines(a, renewals).join('\n'), /Notes unavailable/);
  const [reply] = await answer('Can I pitch expansion for A-201?', a, renewals);
  assert.equal(reply[0], 'Account scope');
});
