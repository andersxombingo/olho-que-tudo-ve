# Olho que Tudo Vê — LV-012

Versão visual premium do painel de loterias, responsiva para computador e celular.

## Principais mudanças da LV-012

- Interface redesenhada para ficar próxima ao modelo visual aprovado: verde escuro, dourado, neon e cards coloridos.
- Logo transparente, sem bloco/fundo quadrado.
- Modalidades em atalhos no topo e seletor mobile.
- Visão geral com último concurso, dezenas, próximo concurso e prêmio estimado.
- Mais sorteados, menos sorteados e mais atrasados lado a lado.
- Probabilidade matemática, gerador de jogos e leitura por foto em destaque.
- Novas telas: Resultados, Comparador, Histórico e Configurações.
- Menu liberado imediatamente, mesmo se a fonte de resultados estiver lenta.
- Histórico inicial de 20 concursos para abrir mais rápido; opções 50/100/200/500 continuam disponíveis.
- Consulta tenta a CAIXA e usa a API pública de contingência de Guidi quando necessário.
- PWA/cache atualizado para LV-012.

## Render

Envie todo o conteúdo desta pasta para o mesmo repositório do GitHub. O Blueprint existente pode continuar sendo usado.

Depois do deploy, teste `/api/health`. A resposta deve conter `"version":"LV-012"`.

Projeto independente e não afiliado à CAIXA.


## Correções principais da LV-012
- Corrige mistura de HTML novo com CSS antigo usando URLs versionadas e limpeza de cache/service worker.
- CSS e JavaScript passam a ser servidos sem cache no navegador durante esta fase.
- A busca de resultados usa CAIXA como fonte principal e uma API pública alternativa como contingência.
- O sistema continua utilizável mesmo se uma fonte estiver temporariamente fora do ar.


## Jogo do Bicho (LV-012)
Área informativa para consulta dos 25 grupos, identificação por final de dezena/centena/milhar e registros pessoais armazenados localmente. Não recebe apostas, valores ou pagamentos.
