export function normalizeDraw(draw) {
  const numbers = (draw.listaDezenas || draw.dezenas || []).map(Number).filter(Number.isFinite);
  const secondNumbers = (draw.listaDezenasSegundoSorteio || draw.dezenasSegundoSorteio || []).map(Number).filter(Number.isFinite);
  return {
    contest: Number(draw.numero ?? draw.concurso),
    date: draw.dataApuracao || draw.data || '',
    numbers,
    secondNumbers,
    nextDate: draw.dataProximoConcurso || '',
    estimatedPrize: Number(draw.valorEstimadoProximoConcurso || 0),
    accumulated: Boolean(draw.acumulado ?? draw.acumulou),
    prizeTiers: draw.listaRateioPremio || draw.premiacoes || [],
    specialName: draw.nomeTimeCoracaoMesSorte || draw.timeCoracao || draw.mesSorte || '',
    raw: draw
  };
}

export function combinations(n, k) {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= k; i++) result = (result * (n - k + i)) / i;
  return Math.round(result);
}

export function jackpotOdds(config, pickCount = config.defaultPick) {
  const population = config.max - config.min + 1;
  if (config.special === 'lotomania') {
    const favorable = combinations(pickCount, config.drawCount);
    const total = combinations(population, config.drawCount);
    return favorable ? total / favorable : null;
  }
  if (config.special === 'columns' || config.special === 'trevos') return null;
  if (pickCount < config.drawCount) return null;
  const total = combinations(population, config.drawCount);
  const favorable = combinations(pickCount, config.drawCount);
  return favorable ? total / favorable : null;
}

export function analyzeHistory(draws, config) {
  const population = [];
  for (let n = config.min; n <= config.max; n++) population.push(n);
  const frequency = Object.fromEntries(population.map(n => [n, 0]));
  const delays = Object.fromEntries(population.map(n => [n, null]));
  const lastSeen = {};
  let odd = 0, even = 0, sumTotal = 0, repeatTotal = 0, repeatSamples = 0;
  const sorted = [...draws].sort((a, b) => b.contest - a.contest);

  sorted.forEach((draw, idx) => {
    draw.numbers.forEach(n => {
      if (frequency[n] !== undefined) frequency[n]++;
      if (lastSeen[n] === undefined) lastSeen[n] = idx;
      n % 2 ? odd++ : even++;
      sumTotal += n;
    });
    if (idx < sorted.length - 1) {
      const next = new Set(sorted[idx + 1].numbers);
      repeatTotal += draw.numbers.filter(n => next.has(n)).length;
      repeatSamples++;
    }
  });

  population.forEach(n => { delays[n] = lastSeen[n] ?? sorted.length; });
  const ranks = population.map(n => ({
    number: n,
    frequency: frequency[n],
    pct: sorted.length ? (frequency[n] / sorted.length) * 100 : 0,
    delay: delays[n]
  })).sort((a, b) => b.frequency - a.frequency || a.number - b.number);

  const drawCountTotal = odd + even;
  return {
    contests: sorted.length,
    ranks,
    hot: ranks.slice(0, 8),
    cold: [...ranks].sort((a, b) => a.frequency - b.frequency || b.delay - a.delay).slice(0, 8),
    delayed: [...ranks].sort((a, b) => b.delay - a.delay || a.frequency - b.frequency).slice(0, 8),
    oddPct: drawCountTotal ? (odd / drawCountTotal) * 100 : 0,
    evenPct: drawCountTotal ? (even / drawCountTotal) * 100 : 0,
    avgSum: sorted.length ? sumTotal / sorted.length : 0,
    avgRepeat: repeatSamples ? repeatTotal / repeatSamples : 0
  };
}

export function checkGame(gameNumbers, drawNumbers) {
  const drawSet = new Set(drawNumbers.map(Number));
  const normalized = [...new Set(gameNumbers.map(Number).filter(Number.isFinite))];
  const hits = normalized.filter(n => drawSet.has(n));
  const misses = normalized.filter(n => !drawSet.has(n));
  return { hits: hits.length, hitNumbers: hits, misses };
}
