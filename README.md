# Olho que Tudo Vê — LV-013

Versão baseada na LV-012, mantendo loterias CAIXA, leitura por foto, jogos salvos e Conferência.

## Novidades da LV-013

- Área **Jogo do Bicho → LBR Brasília/DF** ampliada.
- Carregamento automático, em segundo plano, de até **1.000 extrações recentes** da LBR.
- Base histórica é montada por páginas públicas informativas e atualizada periodicamente.
- Filtros de análise: 100, 300, 500 ou 1.000 extrações.
- Estatísticas separadas para:
  - grupo/animal mais frequente no 1º prêmio;
  - grupo/animal mais frequente do 1º ao 5º prêmio;
  - grupos mais atrasados no 1º prêmio;
  - dezenas mais frequentes considerando os cinco prêmios.
- Lista das extrações recentes com os cinco primeiros prêmios.
- Simulação estatística de 4 grupos para estudo: frequentes, atrasados, misto ou aleatório.
- Consulta tradicional por dezena/centena/milhar e histórico pessoal continuam disponíveis.

## Fonte dos dados LBR

O backend consulta páginas públicas informativas de resultados da LBR Brasília/DF, usando principalmente **Bancas do Bicho** e, para o dia atual quando necessário, **Bicho Certo**. Essas fontes não são a CAIXA e não devem ser apresentadas como resultado oficial da CAIXA.

A primeira montagem de 1.000 extrações pode levar algum tempo. O endpoint retorna imediatamente o estado de carregamento e a interface consulta novamente em segundo plano até a base ficar pronta.

## Aviso

A área de Jogo do Bicho é informativa e para análise/registro pessoal. O aplicativo não recebe apostas, saldo, Pix ou pagamentos. Frequência e atraso descrevem o histórico e não aumentam a probabilidade futura.

## Deploy

Suba todo o conteúdo desta pasta por cima da versão anterior no mesmo repositório. O Render pode fazer o redeploy automaticamente.

Depois do deploy, confira `/api/health`. Deve aparecer `"version":"LV-013"`.
