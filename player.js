(() => {
  const socket = io();
  // DOM elements
  const loginForm = document.getElementById('loginForm');
  const gameArea = document.getElementById('gameArea');
  const joinBtn = document.getElementById('joinBtn');
  const playerNameInput = document.getElementById('playerName');
  const avatarSelect = document.getElementById('avatarSelect');
  const phaseTitle = document.getElementById('phaseTitle');
  const questionContainer = document.getElementById('questionContainer');
  const rankingBody = document.getElementById('rankingBody');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const popup = document.getElementById('popup');
  const popupText = document.getElementById('popupText');
  const popupClose = document.getElementById('popupClose');

  let playerId = null;
  let currentPhase = null;
  let currentQuestionIndex = 0;
  let questionStartTime = null;
  let selectedBtn = null;

  function joinGame() {
    const name = playerNameInput.value.trim();
    if (!name) {
      alert('Digite seu nome');
      return;
    }
    const avatar = avatarSelect.value;
    socket.emit('join', { name, avatar, isMaster: false });
  }

  joinBtn.addEventListener('click', joinGame);
  popupClose.addEventListener('click', () => {
    popup.classList.add('hidden');
  });

  // Socket events
  socket.on('joined', ({ playerId: id }) => {
    playerId = id;
    loginForm.classList.add('hidden');
    gameArea.classList.remove('hidden');
    // show waiting message
    phaseTitle.innerText = 'Aguardando o Mestre iniciar o jogo...';
  });

  socket.on('gameStarted', ({ phase }) => {
    phaseTitle.innerText = '';
    showPhase(phase);
  });

  socket.on('phaseReleased', ({ phase }) => {
    showPhase(phase);
  });

  socket.on('gamePaused', () => {
    pauseOverlay.classList.remove('hidden');
  });

  socket.on('gameResumed', () => {
    pauseOverlay.classList.add('hidden');
  });

  socket.on('gameEnded', () => {
    phaseTitle.innerText = 'Partida encerrada pelo Mestre.';
    questionContainer.innerHTML = '';
  });

  socket.on('updateRanking', (ranking) => {
    rankingBody.innerHTML = '';
    ranking.forEach((player, index) => {
      const row = document.createElement('tr');
      const pos = document.createElement('td');
      pos.innerText = index + 1;
      const name = document.createElement('td');
      name.innerText = `${player.avatar} ${player.name}`;
      const score = document.createElement('td');
      score.innerText = player.score;
      row.appendChild(pos);
      row.appendChild(name);
      row.appendChild(score);
      rankingBody.appendChild(row);
    });
  });

  socket.on('answerFeedback', ({ questionId, correct, correctAnswer, pointsEarned }) => {
    if (selectedBtn) {
      // Mark correct answer
      const buttons = questionContainer.querySelectorAll('button');
      buttons.forEach((btn) => {
        const opt = btn.dataset.option;
        if (opt === correctAnswer) {
          btn.classList.add('correct');
        }
        if (btn === selectedBtn && opt !== correctAnswer) {
          btn.classList.add('wrong');
        }
        btn.disabled = true;
      });
      // Show points earned in subtle message below question
      const msg = document.createElement('div');
      msg.style.marginTop = '10px';
      msg.style.fontWeight = 'bold';
      msg.innerText = correct
        ? `✅ Correto! (+${pointsEarned} pts)`
        : `❌ Errado. Gabarito: ${correctAnswer}`;
      questionContainer.appendChild(msg);
    }
    // After a short delay, move to next question within phase
    setTimeout(() => {
      selectedBtn = null;
      currentQuestionIndex++;
      if (currentPhase && currentQuestionIndex < currentPhase.questions.length) {
        showQuestion(currentPhase.questions[currentQuestionIndex]);
      } else {
        // Await master to release next phase
        phaseTitle.innerText = 'Aguardando a liberação da próxima fase...';
        questionContainer.innerHTML = '';
      }
    }, 2000);
  });

  socket.on('popup', ({ message }) => {
    showPopup(message);
  });

  function showPopup(message) {
    popupText.innerText = message;
    popup.classList.remove('hidden');
  }

  function showPhase(phase) {
    currentPhase = phase;
    currentQuestionIndex = 0;
    phaseTitle.innerText = `Fase ${phase.id}: ${phase.title}`;
    showQuestion(currentPhase.questions[currentQuestionIndex]);
  }

  function showQuestion(question) {
    questionContainer.innerHTML = '';
    const questionEl = document.createElement('div');
    questionEl.className = 'question';
    const textEl = document.createElement('h3');
    textEl.innerText = question.text;
    questionEl.appendChild(textEl);
    const optionsEl = document.createElement('div');
    optionsEl.className = 'options';
    Object.keys(question.options).forEach((letter) => {
      const btn = document.createElement('button');
      btn.innerText = `${letter}) ${question.options[letter]}`;
      btn.dataset.option = letter;
      btn.addEventListener('click', () => {
        if (selectedBtn) return;
        selectedBtn = btn;
        const elapsed = (Date.now() - questionStartTime) / 1000;
        socket.emit('answer', {
          questionId: question.id,
          selected: letter,
          elapsed,
        });
      });
      optionsEl.appendChild(btn);
    });
    questionEl.appendChild(optionsEl);
    questionContainer.appendChild(questionEl);
    questionStartTime = Date.now();
  }
})();