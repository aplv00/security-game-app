(() => {
  const socket = io();
  // DOM elements
  const startBtn = document.getElementById('startGame');
  const pauseBtn = document.getElementById('pauseGame');
  const resumeBtn = document.getElementById('resumeGame');
  const endBtn = document.getElementById('endGame');
  const nextPhaseBtn = document.getElementById('nextPhase');
  const exportBtn = document.getElementById('exportRanking');
  const sendPopupBtn = document.getElementById('sendPopup');
  const popupInput = document.getElementById('popupInput');
  const qrDiv = document.getElementById('qrCode');
  const phaseListDiv = document.getElementById('phaseList');
  const rankingBody = document.getElementById('masterRankingBody');

  // Join as master
  socket.emit('join', { name: 'Mestre', avatar: '👑', isMaster: true });

  // Handle initial data
  socket.on('masterInit', ({ gameTitle, phases }) => {
    document.title = `Painel do Mestre - ${gameTitle}`;
    // Show phases list for information
    const list = document.createElement('ul');
    phases.forEach((p) => {
      const li = document.createElement('li');
      li.innerText = `Fase ${p.id}: ${p.title}`;
      list.appendChild(li);
    });
    phaseListDiv.innerHTML = '<h3>Fases do Jogo</h3>';
    phaseListDiv.appendChild(list);
  });

  socket.on('joinInfo', ({ joinURL, qrDataURL }) => {
    // Show join URL and QR code
    qrDiv.innerHTML = '';
    const urlEl = document.createElement('div');
    urlEl.innerHTML = `<strong>Link para jogadores:</strong> <a href="${joinURL}" target="_blank">${joinURL}</a>`;
    const img = document.createElement('img');
    img.src = qrDataURL;
    img.alt = 'QR Code de ingresso';
    img.style.maxWidth = '200px';
    qrDiv.appendChild(urlEl);
    qrDiv.appendChild(img);
  });

  socket.on('updateRanking', (ranking) => {
    rankingBody.innerHTML = '';
    ranking.forEach((player, index) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${index + 1}</td><td>${player.avatar} ${player.name}</td><td>${player.score}</td>`;
      rankingBody.appendChild(tr);
    });
  });

  socket.on('rankingPDF', ({ data }) => {
    // Convert base64 string to blob and trigger download
    const byteCharacters = atob(data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ranking.pdf';
    a.click();
    URL.revokeObjectURL(url);
  });

  // Button handlers
  startBtn.addEventListener('click', () => {
    socket.emit('masterStart');
  });
  pauseBtn.addEventListener('click', () => {
    socket.emit('masterPause');
  });
  resumeBtn.addEventListener('click', () => {
    socket.emit('masterResume');
  });
  endBtn.addEventListener('click', () => {
    socket.emit('masterEnd');
  });
  nextPhaseBtn.addEventListener('click', () => {
    socket.emit('masterNextPhase');
  });
  exportBtn.addEventListener('click', () => {
    socket.emit('masterExportRanking');
  });
  sendPopupBtn.addEventListener('click', () => {
    const msg = popupInput.value.trim();
    if (msg) {
      socket.emit('masterPopup', { message: msg });
      popupInput.value = '';
    }
  });
})();