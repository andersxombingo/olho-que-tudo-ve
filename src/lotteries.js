export const LOTTERIES = {
  lotofacil: {
    slug: 'lotofacil', name: 'Lotofácil', short: 'LF', accent: '#7b2cbf', min: 1, max: 25,
    drawCount: 15, defaultPick: 15, pickMin: 15, pickMax: 20,
    prizeHits: [15, 14, 13, 12, 11], apiSlug: 'lotofacil', special: null
  },
  megasena: {
    slug: 'megasena', name: 'Mega-Sena', short: 'MS', accent: '#209869', min: 1, max: 60,
    drawCount: 6, defaultPick: 6, pickMin: 6, pickMax: 20,
    prizeHits: [6, 5, 4], apiSlug: 'megasena', special: null
  },
  quina: {
    slug: 'quina', name: 'Quina', short: 'QN', accent: '#2855a6', min: 1, max: 80,
    drawCount: 5, defaultPick: 5, pickMin: 5, pickMax: 15,
    prizeHits: [5, 4, 3, 2], apiSlug: 'quina', special: null
  },
  lotomania: {
    slug: 'lotomania', name: 'Lotomania', short: 'LM', accent: '#f07f22', min: 0, max: 99,
    drawCount: 20, defaultPick: 50, pickMin: 50, pickMax: 50,
    prizeHits: [20, 19, 18, 17, 16, 15, 0], apiSlug: 'lotomania', special: 'lotomania'
  },
  duplasena: {
    slug: 'duplasena', name: 'Dupla Sena', short: 'DS', accent: '#a32638', min: 1, max: 50,
    drawCount: 6, defaultPick: 6, pickMin: 6, pickMax: 15,
    prizeHits: [6, 5, 4, 3], apiSlug: 'duplasena', special: 'second-draw'
  },
  diadesorte: {
    slug: 'diadesorte', name: 'Dia de Sorte', short: 'DSO', accent: '#c99a18', min: 1, max: 31,
    drawCount: 7, defaultPick: 7, pickMin: 7, pickMax: 15,
    prizeHits: [7, 6, 5, 4], apiSlug: 'diadesorte', special: 'month'
  },
  timemania: {
    slug: 'timemania', name: 'Timemania', short: 'TM', accent: '#00a3a3', min: 1, max: 80,
    drawCount: 7, defaultPick: 10, pickMin: 10, pickMax: 10,
    prizeHits: [7, 6, 5, 4, 3], apiSlug: 'timemania', special: 'team'
  },
  supersete: {
    slug: 'supersete', name: 'Super Sete', short: 'S7', accent: '#7bc043', min: 0, max: 9,
    drawCount: 7, defaultPick: 7, pickMin: 7, pickMax: 21,
    prizeHits: [7, 6, 5, 4, 3], apiSlug: 'supersete', special: 'columns'
  },
  maismilionaria: {
    slug: 'maismilionaria', name: '+Milionária', short: '+M', accent: '#2e8b57', min: 1, max: 50,
    drawCount: 6, defaultPick: 6, pickMin: 6, pickMax: 12,
    prizeHits: [6, 5, 4, 3, 2], apiSlug: 'maismilionaria', special: 'trevos'
  }
};

export function getLottery(slug) {
  return LOTTERIES[slug] || LOTTERIES.lotofacil;
}
