import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDeuNoPosteArchiveHtml, analyzeBichoHistory, groupFromMilhar } from '../src/bicho.js';

test('grupo pela milhar',()=>{assert.equal(groupFromMilhar('0047'),12);assert.equal(groupFromMilhar('0100'),25);assert.equal(groupFromMilhar('0001'),1);});

test('parser do arquivo Deu no Poste',()=>{
  const html=`<h1>Resultado do Jogo do Bicho — 21/07/2026 (RJ)</h1>
  <h2>PPT (09:30) — 21/07/2026</h2><table><tr><th>Prêmio</th><th>Milhar</th><th>Centena</th><th>Grupo</th><th>Bicho</th></tr>
  <tr><td>1º</td><td>1604</td><td>604</td><td>01</td><td>Avestruz</td></tr><tr><td>2º</td><td>6056</td><td>056</td><td>14</td><td>Gato</td></tr><tr><td>3º</td><td>5978</td><td>978</td><td>20</td><td>Peru</td></tr><tr><td>4º</td><td>2130</td><td>130</td><td>08</td><td>Camelo</td></tr><tr><td>5º</td><td>3162</td><td>162</td><td>16</td><td>Leão</td></tr></table>
  <h2>PTM (11:30) — 21/07/2026</h2><table><tr><th>Prêmio</th><th>Milhar</th><th>Centena</th><th>Grupo</th><th>Bicho</th></tr>
  <tr><td>1º</td><td>4639</td><td>639</td><td>10</td><td>Coelho</td></tr><tr><td>2º</td><td>3980</td><td>980</td><td>20</td><td>Peru</td></tr><tr><td>3º</td><td>0249</td><td>249</td><td>13</td><td>Galo</td></tr><tr><td>4º</td><td>6513</td><td>513</td><td>04</td><td>Borboleta</td></tr><tr><td>5º</td><td>1674</td><td>674</td><td>19</td><td>Pavão</td></tr></table>`;
  const rows=parseDeuNoPosteArchiveHtml(html,'2026-07-21');
  assert.equal(rows.length,2);assert.equal(rows[0].type,'PTM');assert.equal(rows[1].type,'PPT');assert.equal(rows[1].prizes[0].milhar,'1604');assert.equal(rows[1].prizes[0].group,1);
});

test('estatística histórica Deu no Poste',()=>{
  const xs=[{date:'2026-08-10',time:'10:00',type:'A',prizes:[{group:1,ending:1},{group:2,ending:5},{group:3,ending:9},{group:4,ending:13},{group:5,ending:17}]},{date:'2026-08-10',time:'09:00',type:'B',prizes:[{group:2,ending:6},{group:1,ending:2},{group:3,ending:10},{group:4,ending:14},{group:5,ending:18}]}];
  const s=analyzeBichoHistory(xs);assert.equal(s.extractions,2);assert.equal(s.hotFirst[0].first,1);assert.equal(s.rows.find(x=>x.group===2).all,2);
});
