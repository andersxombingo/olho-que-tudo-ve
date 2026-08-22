# Olho que Tudo Vê — LV-016

Atualização construída sobre a LV-013.

## Jogo do Bicho — Deu no Poste (RJ)

- Remove a referência à LBR Brasília.
- Usa como fonte principal as páginas públicas do **Deu no Poste / oJogodoBicho.com**.
- Consulta o arquivo diário público em `/resultado/AAAA/MM/DD/` e monta o histórico em segundo plano.
- Carrega até **1.000 extrações** (PPT, PTM, PT, PTV, PTN e COR), quando a fonte disponibiliza os dados.
- Mostra 1º ao 5º prêmio de cada extração.
- Calcula frequência de grupos, frequência no 1º prêmio, dezenas mais frequentes e atrasos dentro da janela carregada.
- A tela começa a exibir os primeiros resultados enquanto o restante da base continua carregando.
- Botão **Atualizar base** força uma nova consulta.
- Fonte identificada no app como `Deu no Poste • RJ`.

A fonte é informativa e de terceiros. O app não recebe, intermedeia nem processa apostas. Estatísticas descrevem apenas o histórico e não aumentam a chance de um resultado futuro.

## Deploy

Suba o conteúdo desta pasta por cima dos arquivos do mesmo repositório no GitHub. O Render deve redeployar automaticamente.

Depois do deploy, abra `/api/health` e confirme `"version":"LV-016"`.


## LV-016
- Adiciona **Baixar relatório** em Gerar Jogos.
- Exporta CSV com modalidade, data/hora, estratégia, quantidade, dezenas de cada jogo e indicação se o jogo já foi salvo no app.
