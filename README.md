# Olho que Tudo Vê — LV-018

Atualização construída sobre a LV-017.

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

Depois do deploy, abra `/api/health` e confirme `"version":"LV-018"`.


## LV-018

- Adiciona tela de **login obrigatório** antes de abrir o app.
- Conta padrão: usuário `admin`; a senha é validada somente no servidor e não fica exposta no JavaScript do navegador.
- Adiciona sessão protegida por cookie `HttpOnly` e `SameSite=Lax`.
- **Meus Jogos** deixa de usar somente o armazenamento do aparelho e passa a sincronizar com o servidor por modalidade.
- Jogos antigos das versões anteriores são migrados automaticamente do navegador para a conta no primeiro acesso daquela modalidade.
- Computador e celular passam a enxergar a mesma lista de jogos quando entram na mesma conta.
- Adiciona botão **Sair da conta**.
- Mantém o relatório visual em PNG da LV-017.

### Persistência do servidor

Os jogos são gravados em `olho-users.json`. O servidor tenta usar `DATA_DIR`; no Render tenta `/var/data` e, se não houver um diretório persistente disponível, usa `.data` como contingência. Para garantir que os jogos sobrevivam também a redeploys/recriações do serviço, monte armazenamento persistente em `/var/data` ou configure `DATA_DIR` para um volume persistente.
