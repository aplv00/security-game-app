# Manual Rápido – Jogo "Missão Fundamentos da Inteligência"

Este documento explica como utilizar o aplicativo web de treinamento gamificado desenvolvido para **Segurança Pública**. O jogo é dividido em fases sequenciais baseadas no banco de perguntas fornecido. Há dois papéis distintos: **Mestre** (instrutor) e **Jogadores**.

## Acessando o jogo

1. **Inicie o servidor** – No diretório do projeto execute `node index.js`. O servidor ficará disponível em `http://localhost:3000`. Em produção recomenda‑se hospedar em plataforma como Vercel ou Render.
2. **Painel do Mestre** – Abra `http://localhost:3000/master.html` em um navegador. O painel permite controlar a partida e visualizar estatísticas.
3. **Jogadores** – Acessem `http://localhost:3000/` (ou escaneiem o QR Code exibido no painel) para entrar no jogo.

## Funções do Mestre

No painel do Mestre você encontrará vários controles:

- **Iniciar Jogo**: inicia a partida e libera a primeira fase. Todos os jogadores devem já ter entrado antes de iniciar.
- **Pausar/Retomar**: suspende ou continua a contagem de tempo durante uma fase. Enquanto pausado os jogadores não podem responder.
- **Encerrar**: finaliza a partida a qualquer momento. Os jogadores verão uma mensagem de encerramento e o ranking final permanecerá disponível.
- **Liberar Próxima Fase**: após todos responderem ou quando desejar, clique para liberar a fase seguinte. Não há avanço automático; apenas o Mestre pode liberar.
- **Enviar Pop‑Up**: digite uma mensagem no campo de texto e clique em **Enviar** para exibir imediatamente um pop‑up para todos os jogadores (ex.: instruções, avisos ou motivação).
- **Exportar Ranking PDF**: gera e baixa um PDF com o ranking final no momento da solicitação. O arquivo conterá posição, nome e pontuação de cada jogador.
- **Link/QR Code**: o painel exibe o link de entrada dos jogadores e um QR Code correspondente. Compartilhe com os participantes para um ingresso rápido.

### Acompanhamento em tempo real

O painel mostra uma tabela de **Ranking em tempo real**, ordenada da maior para a menor pontuação. A pontuação é calculada conforme as regras:

- Acerto: **+10 pontos**.
- Bônus de combo: **+5** pontos a partir do terceiro acerto consecutivo. Cada acerto adicional na sequência concede esse bônus.
- Bônus de rapidez: **+3** pontos se a resposta for dada em até **7 segundos**.

Pop‑ups automáticos são exibidos aos jogadores quando:
- O jogador acerta **3 questões consecutivas**.
- O jogador entra no **Top 3** do ranking.
- O jogador está a uma pergunta de finalizar a fase.
- O jogador conclui uma fase (aguarda liberação da próxima).

## Participação do Jogador

1. **Entrar no jogo** – Abra o link ou escaneie o QR Code. Informe seu nome e escolha um avatar.
2. **Aguardando início** – Antes de o Mestre iniciar, será exibida uma mensagem de espera.
3. **Responder às perguntas** – Quando a fase começar, cada pergunta é exibida com alternativas (A–E). Clique em uma opção para responder. Após responder:
   - Você receberá imediatamente um feedback: ✅ se acertou (informando pontos ganhos) ou ❌ com o gabarito.
   - A próxima pergunta da fase aparecerá automaticamente após alguns segundos.
4. **Pop‑ups de incentivo** – Mensagens serão exibidas quando atingir marcos importantes (combo de acertos, entrar no Top 3, etc.).
5. **Ranking** – Um ranking atualizado em tempo real fica visível ao lado das perguntas. Ele mostra sua posição em relação aos outros participantes.
6. **Mudança de fase** – Ao terminar todas as perguntas de uma fase, aguarde a liberação da próxima fase pelo Mestre. Uma notificação será exibida quando ela estiver disponível.

## Implantação e testes

Este projeto utiliza **Node.js**, **Express** e **Socket.io** no back‑end e arquivos HTML/JS simples no front‑end. Para disponibilizar um ambiente de teste online:

1. Crie um repositório Git e envie os arquivos do diretório `security-game-app` para sua conta no GitHub.
2. Hospede o aplicativo em um serviço como **Vercel** ou **Render** configurando uma aplicação Node.js. Defina o comando de inicialização como `node index.js` e o caminho estático para `public`.
3. Após o deploy, atualize a variável `PUBLIC_HOST` (se necessário) para refletir a URL pública. Isso ajusta o QR Code gerado para que os jogadores acessem corretamente.

## Estrutura do projeto

- `index.js` – Servidor Express com Socket.io e lógica de jogo (cadastro de jogadores, pontuação, fases, pop‑ups e exportação PDF).
- `questions.json` – Banco de perguntas, fases, paleta de cores, regras de pontuação e textos de incentivo.
- `public/` – Conteúdo estático servido aos navegadores:
  - `index.html`/`player.js` – Interface do jogador.
  - `master.html`/`master.js` – Painel do Mestre.
  - `style.css` – Folha de estilos.
- `manual.md` – Este manual.

## Observações

- Este é um protótipo funcional. Para uso em escala é recomendada a integração com banco de dados e autenticação para o Mestre.
- O estado do jogo é armazenado em memória. Se o servidor reiniciar, os dados serão perdidos.
- Adapte e expanda as fases adicionando novas perguntas ao arquivo `questions.json` conforme necessário.