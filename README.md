# Olho que Tudo Vê — LV-002

Painel responsivo para computador e celular com resultados oficiais, estatísticas históricas, carteira de jogos, conferência automática e leitura de jogos por foto (OCR no navegador).

## O que já existe na LV-002

- Resultados/estatísticas: Lotofácil, Mega-Sena, Quina, Lotomania, Dupla Sena, Dia de Sorte, Timemania, Super Sete e +Milionária.
- Conferência numérica completa nesta primeira base: Lotofácil, Mega-Sena, Quina, Lotomania e Dupla Sena (1º e 2º sorteios).
- Modalidades com elementos extras (Mês da Sorte, Time do Coração, colunas ou Trevos) já aparecem no seletor e terão a conferência desses elementos refinada nas próximas versões.
- Último resultado e prêmio estimado consultados no serviço oficial das Loterias CAIXA.
- Histórico configurável: 20, 50, 100, 200 ou 500 concursos.
- Frequência, atraso, pares/ímpares, soma média e repetição do concurso anterior.
- Meus Jogos com armazenamento local do navegador.
- Conferência automática contra o último resultado.
- Leitura de várias fotos por OCR no próprio aparelho usando Tesseract.js.
- Revisão manual das dezenas reconhecidas antes de salvar.
- Gerador de combinações com modos aleatório, equilibrado, frequentes e atrasados.
- PWA responsivo e instalável.

## Importante sobre estatística

A frequência histórica ajuda a descrever o passado. Em sorteios independentes, uma dezena ter saído mais ou menos vezes não faz com que ela fique matematicamente “devendo” sair.

## Executar localmente

```bash
npm start
```

A LV-002 não possui dependências de servidor; requer apenas Node.js 20+.

Abra `http://localhost:3000`.

## Publicar no Render usando GitHub

1. Crie um repositório novo no GitHub e envie estes arquivos.
2. No Render, escolha **New > Blueprint** e conecte o repositório.
3. O arquivo `render.yaml` já contém a configuração inicial.
4. Depois do deploy, abra `/api/health`; deve responder `LV-002`.

## Estrutura

- `server.js`: proxy/camada de dados da CAIXA e histórico.
- `src/lotteries.js`: configuração de modalidades.
- `src/stats.js`: cálculos e conferência.
- `public/`: interface responsiva/PWA e OCR.

## Próximas melhorias recomendadas

- OCR específico para layout de cada comprovante da CAIXA, com detecção de blocos/linhas por visão computacional.
- Banco de dados e login para sincronizar jogos entre celular e computador.
- Histórico de concursos premiados do usuário e valor total ganho/gasto.
- Notificação quando sair um novo resultado e houver jogo premiado.
- Exportar relatório em PDF/CSV.

Projeto independente e não afiliado à CAIXA.

## Identidade visual

A LV-002 passa a usar a marca **Olho que Tudo Vê**, com a logo oficial fornecida para o projeto, paleta verde/dourada, favicon e ícones para instalação no celular.
