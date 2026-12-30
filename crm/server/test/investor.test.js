import { test } from 'node:test';
import assert from 'node:assert/strict';
import './_setup.js';
import { cleanInput, analyze, KINDS, PROGRAM_OF } from '../src/investor.js';

const run = (k, i) => analyze(k, cleanInput(k, i, { homeRate: 6.75 }));

test('investor: primary home — payment, PMI only under 20% down, debt-to-income', () => {
  const r = run('home', { price: 350000, income: 8000, debts: 600, taxes: 4200, insurance: 1800 });
  assert.equal(r.loan, 332500); assert.ok(r.mi > 0); assert.equal(r.back, 42.4); assert.equal(r.verdict, 'ok');
  assert.equal(run('home', { price: 350000, income: 8000, down_pct: 20 }).mi, 0);
  assert.ok(run('home', { price: 350000, income: 8000, down_pct: 20, mip_up: 1.75, mi: 0.55 }).mi > 0, 'FHA keeps its annual premium');
  assert.equal(run('home', { price: 350000 }).verdict, 'incomplete');
});

test('investor: house hack — cost to live there, 75% rent, FHA self-sufficiency on 3-4 units', () => {
  const two = run('hack', { units: 2, price: 420000, rent_units: 1900, rent_mine: 1900, current_rent: 1700, taxes: 5000, insurance: 2400 });
  assert.equal(two.self_suff, -1); assert.equal(two.qual_rent, 1425);
  const four = run('hack', { units: 4, price: 600000, rent_units: 4500, rent_mine: 1500, current_rent: 1700, taxes: 7000, insurance: 3600 });
  assert.equal(four.self_suff, 0); assert.equal(four.verdict, 'tight', 'failing the FHA test caps the verdict');
  const free = run('hack', { units: 2, price: 300000, rent_units: 3200, current_rent: 1800, taxes: 3600, insurance: 1500 });
  assert.ok(free.net <= 0); assert.equal(free.verdict, 'great');
});

test('investor: live-in flip — 110% ARV cap, equity at sale, tax note after 2 years', () => {
  const r = run('livein', { price: 250000, rehab: 60000, arv: 380000, current_rent: 1800, taxes: 3500, insurance: 1800 });
  assert.equal(r.cost, 316000); assert.equal(r.forced, 64000); assert.equal(r.tax_free, 1); assert.ok(r.profit > 0); assert.equal(r.verdict, 'great');
  const capped = run('livein', { price: 300000, rehab: 100000, arv: 300000 });
  assert.ok(capped.cash > 400000 - 330000, 'cost above 110% of ARV is paid in cash');
  assert.equal(run('livein', { price: 250000, rehab: 60000, arv: 380000, years: 1 }).tax_free, 0);
});

test('investor: every scenario has a label and a loan program', () => {
  for (const k of ['dscr', 'str', 'flip', 'home', 'hack', 'livein']) { assert.ok(KINDS[k]); assert.ok(PROGRAM_OF[k]); }
});
