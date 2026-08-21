import test from 'node:test';
import assert from 'node:assert/strict';
import { combinations, jackpotOdds, analyzeHistory, checkGame } from '../src/stats.js';
import { LOTTERIES } from '../src/lotteries.js';

test('Mega-Sena simple odds', () => { assert.equal(combinations(60,6),50063860); assert.equal(jackpotOdds(LOTTERIES.megasena),50063860); });
test('Lotofacil simple odds', () => { assert.equal(jackpotOdds(LOTTERIES.lotofacil),3268760); });
test('Lotomania 20-hit odds rounds near official', () => { assert.ok(Math.abs(jackpotOdds(LOTTERIES.lotomania)-11372635)<2); });
test('checkGame returns hits', () => { assert.equal(checkGame([1,2,3,4],[2,4,6]).hits,2); });
test('analyzeHistory calculates frequency and delay', () => { const cfg={min:1,max:5}; const draws=[{contest:2,numbers:[1,2]},{contest:1,numbers:[2,3]}]; const s=analyzeHistory(draws,cfg); assert.equal(s.ranks.find(r=>r.number===2).frequency,2); assert.equal(s.ranks.find(r=>r.number===1).delay,0); assert.equal(s.ranks.find(r=>r.number===3).delay,1); });
