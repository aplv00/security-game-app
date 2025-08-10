const fs = require('fs');
const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');

// Load questions and popups from the bundled JSON
const questionsData = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf-8')
);

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, 'public')));

// Simple in‑memory store for game state
let game = {
  started: false,
  paused: false,
  ended: false,
  currentPhaseIndex: 0,
  players: {}, // socketId -> player object { name, avatar, score, streak, answers: { questionId: { answer, correct, time } }, joinTime }
};

// Helper: compute score for an answer
function computeScore(player, isCorrect, elapsedSeconds) {
  const { baseCorrect, streakBonusAfter, streakBonus, speedBonusSeconds, speedBonus } =
    questionsData.game.scoring;
  let points = 0;
  if (isCorrect) {
    points += baseCorrect;
    // streak bonus
    if (player.streak >= streakBonusAfter) {
      points += streakBonus;
    }
    // speed bonus
    if (elapsedSeconds <= speedBonusSeconds) {
      points += speedBonus;
    }
  }
  return points;
}

// Helper: broadcast updated ranking to all clients
function broadcastRanking() {
  const ranking = Object.values(game.players)
    .map((p) => ({ name: p.name, avatar: p.avatar, score: p.score }))
    .sort((a, b) => b.score - a.score);
  io.emit('updateRanking', ranking);
}

// Generate join link and QR code for players
async function generateJoinQR() {
  // In a deployed environment you'd replace localhost with the actual host
  const host = process.env.PUBLIC_HOST || 'http://localhost:3000';
  const joinURL = `${host}/`; // root page for joining
  const qrDataURL = await QRCode.toDataURL(joinURL);
  return { joinURL, qrDataURL };
}

// Generate PDF ranking using pdfkit and return it as a buffer
function generateRankingPDF() {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const buffers = [];
  doc.on('data', (data) => buffers.push(data));
  doc.on('end', () => {});
  // Title
  doc.fontSize(20).text('Ranking Final', { align: 'center' });
  doc.moveDown();
  // Table header
  doc.fontSize(12).text('Posição', 50, doc.y, { continued: true });
  doc.text('Nome', 100, undefined, { continued: true });
  doc.text('Pontuação', 350);
  doc.moveDown();
  // Table rows
  const ranking = Object.values(game.players)
    .map((p) => ({ name: p.name, score: p.score }))
    .sort((a, b) => b.score - a.score);
  ranking.forEach((row, index) => {
    doc.text(`${index + 1}`, 50, doc.y, { continued: true });
    doc.text(row.name, 100, undefined, { continued: true });
    doc.text(row.score.toString(), 350);
  });
  doc.end();
  return new Promise((resolve) => {
    const pdfBuffer = Buffer.concat(buffers);
    doc.on('end', () => resolve(pdfBuffer));
  });
}

// WebSocket event handlers
io.on('connection', (socket) => {
  console.log('Client connected', socket.id);
  // When a player joins
  socket.on('join', ({ name, avatar, isMaster }) => {
    if (isMaster) {
      socket.join('masters');
      socket.emit('masterInit', {
        gameTitle: questionsData.game.title,
        phases: questionsData.game.phases.map((p) => ({ id: p.id, title: p.title })),
      });
      generateJoinQR().then(({ joinURL, qrDataURL }) => {
        socket.emit('joinInfo', { joinURL, qrDataURL });
      });
    } else {
      // register player
      game.players[socket.id] = {
        id: socket.id,
        name,
        avatar,
        score: 0,
        streak: 0,
        answers: {},
        joinTime: Date.now(),
      };
      socket.emit('joined', { playerId: socket.id });
      broadcastRanking();
    }
  });

  // Start game by master
  socket.on('masterStart', () => {
    if (!game.started) {
      game.started = true;
      game.paused = false;
      game.ended = false;
      game.currentPhaseIndex = 0;
      // Reset players
      Object.values(game.players).forEach((p) => {
        p.score = 0;
        p.streak = 0;
        p.answers = {};
      });
      io.emit('gameStarted', { phase: questionsData.game.phases[game.currentPhaseIndex] });
      broadcastRanking();
    }
  });

  socket.on('masterPause', () => {
    if (game.started && !game.paused) {
      game.paused = true;
      io.emit('gamePaused');
    }
  });

  socket.on('masterResume', () => {
    if (game.started && game.paused) {
      game.paused = false;
      io.emit('gameResumed');
    }
  });

  socket.on('masterEnd', () => {
    game.ended = true;
    game.started = false;
    io.emit('gameEnded');
  });

  // Master releases next phase
  socket.on('masterNextPhase', () => {
    if (game.started && !game.ended) {
      if (game.currentPhaseIndex < questionsData.game.phases.length - 1) {
        game.currentPhaseIndex += 1;
        io.emit('phaseReleased', { phase: questionsData.game.phases[game.currentPhaseIndex] });
      }
    }
  });

  // Master sends custom popup
  socket.on('masterPopup', ({ message }) => {
    io.emit('popup', { message });
  });

  // Player answers question
  socket.on('answer', ({ questionId, selected, elapsed }) => {
    if (!game.started || game.paused) return;
    const player = game.players[socket.id];
    if (!player) return;
    // Check if answered previously
    if (player.answers[questionId]) return;
    // Find question
    let foundQuestion;
    for (const phase of questionsData.game.phases) {
      foundQuestion = phase.questions.find((q) => q.id === questionId);
      if (foundQuestion) break;
    }
    if (!foundQuestion) return;
    const isCorrect = selected === foundQuestion.answer;
    const points = computeScore(player, isCorrect, elapsed);
    player.score += points;
    if (isCorrect) {
      player.streak += 1;
    } else {
      player.streak = 0;
    }
    player.answers[questionId] = {
      selected,
      correct: isCorrect,
      time: elapsed,
      pointsEarned: points,
    };
    // Send immediate feedback to player
    socket.emit('answerFeedback', {
      questionId,
      correct: isCorrect,
      correctAnswer: foundQuestion.answer,
      pointsEarned: points,
    });
    // Trigger popups based on streaks or ranking
    if (isCorrect && player.streak === 3) {
      socket.emit('popup', { message: questionsData.popups.milestones.streak3 });
    }
    // If player is about to finish current phase
    const currentPhase = questionsData.game.phases[game.currentPhaseIndex];
    const answeredCount = currentPhase.questions.filter((q) => player.answers[q.id]).length;
    if (
      answeredCount === currentPhase.questions.length - 1 &&
      isCorrect
    ) {
      socket.emit('popup', { message: questionsData.popups.milestones.phaseReady });
    }
    // Update ranking and check top 3
    const prevRank = Object.values(game.players)
      .map((p) => p)
      .sort((a, b) => b.score - a.score);
    broadcastRanking();
    const newRank = Object.values(game.players)
      .map((p) => p)
      .sort((a, b) => b.score - a.score);
    // Check if player is now in top 3
    const index = newRank.findIndex((p) => p.id === player.id);
    if (index >= 0 && index < 3) {
      socket.emit('popup', { message: questionsData.popups.milestones.top3 });
    }
    // If player finished phase
    if (answeredCount === currentPhase.questions.length) {
      socket.emit('popup', { message: questionsData.popups.milestones.phaseCompleted });
    }
  });

  // Handle PDF export request from master
  socket.on('masterExportRanking', async () => {
    const buffer = await generateRankingPDF();
    // Send as base64 to master
    socket.emit('rankingPDF', { data: buffer.toString('base64') });
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected', socket.id);
    // Remove player
    if (game.players[socket.id]) {
      delete game.players[socket.id];
      broadcastRanking();
    }
  });
});

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});