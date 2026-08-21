import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBancasDfHtml, analyzeBichoHistory, groupFromMilhar } from '../src/bicho.js';

test('grupo pela milhar',()=>{assert.equal(groupFromMilhar('0047'),12);assert.equal(groupFromMilhar('0100'),25);assert.equal(groupFromMilhar('0001'),1);});

test('parser da página LBR do DF',()=>{
  const html=`<h3>Resultado do Jogo do Bicho Loterias BR LBR de 10/08/2026 - LBR - 00:40h</h3>
  <p>Prêmio 1º Milhar 4444 Centena 444 Dezena 44 Grupo 11 Bicho Cavalo</p>
  <p>Prêmio 2º Milhar 4611 Centena 611 Dezena 11 Grupo 03 Bicho Burro</p>
  <p>Prêmio 3º Milhar 6598 Centena 598 Dezena 98 Grupo 25 Bicho Vaca</p>
  <p>Prêmio 4º Milhar 7125 Centena 125 Dezena 25 Grupo 07 Bicho Carneiro</p>
  <p>Prêmio 5º Milhar 9721 Centena 721 Dezena 21 Grupo 06 Bicho Cabra</p>`;
  const rows=parseBancasDfHtml(html,'2026-08-10');assert.equal(rows.length,1);assert.equal(rows[0].prizes.length,5);assert.equal(rows[0].prizes[0].group,11);
});

test('estatística histórica LBR',()=>{
  const xs=[{date:'2026-08-10',time:'10:00',prizes:[{group:1,ending:1},{group:2,ending:5},{group:3,ending:9},{group:4,ending:13},{group:5,ending:17}]},{date:'2026-08-10',time:'09:00',prizes:[{group:2,ending:6},{group:1,ending:2},{group:3,ending:10},{group:4,ending:14},{group:5,ending:18}]}];
  const s=analyzeBichoHistory(xs);assert.equal(s.extractions,2);assert.equal(s.hotFirst[0].first,1);assert.equal(s.rows.find(x=>x.group===2).all,2);
});
