import test from 'node:test';
import assert from 'node:assert/strict';
import { combinations, jackpotOdds, analyzeHistory, checkGame, normalizeDraw } from '../src/stats.js';
import { LOTTERIES } from '../src/lotteries.js';

test('Mega-Sena simple odds', () => { assert.equal(combinations(60,6),50063860); assert.equal(jackpotOdds(LOTTERIES.megasena),50063860); });
test('Lotofacil simple odds', () => { assert.equal(jackpotOdds(LOTTERIES.lotofacil),3268760); });
test('Lotomania 20-hit odds rounds near official', () => { assert.ok(Math.abs(jackpotOdds(LOTTERIES.lotomania)-11372635)<2); });
test('checkGame returns hits', () => { assert.equal(checkGame([1,2,3,4],[2,4,6]).hits,2); });
test('analyzeHistory calculates frequency and delay', () => { const cfg={min:1,max:5}; const draws=[{contest:2,numbers:[1,2]},{contest:1,numbers:[2,3]}]; const s=analyzeHistory(draws,cfg); assert.equal(s.ranks.find(r=>r.number===2).frequency,2); assert.equal(s.ranks.find(r=>r.number===1).delay,0); assert.equal(s.ranks.find(r=>r.number===3).delay,1); });

test('normalizeDraw aceita formato do espelho', () => {
  const raw = {
    concurso: 3766,
    data: '19/08/2026',
    dezenas: ['01','02','03','05','08','09','11','13','14','16','17','19','21','23','24'],
    acumulou: false,
    dataProximoConcurso: '20/08/2026',
    valorEstimadoProximoConcurso: 2000000,
    premiacoes: [{ descricao: '15 acertos', ganhadores: 3 }]
  };
  const normalized = normalizeDraw(raw);
  assert.equal(normalized.contest, 3766);
  assert.equal(normalized.numbers.length, 15);
  assert.equal(normalized.estimatedPrize, 2000000);
});
