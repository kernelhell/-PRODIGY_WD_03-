const WINNING_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const STORAGE_KEY = "tic-tac-toe-web-app";

const cells = Array.from(document.querySelectorAll("[data-cell]"));
const statusText = document.querySelector("#statusText");
const restartButton = document.querySelector("#restartButton");
const clearScoresButton = document.querySelector("#clearScoresButton");
const modeButtons = Array.from(document.querySelectorAll("[data-mode]"));
const markButtons = Array.from(document.querySelectorAll("[data-mark]"));
const difficultySelect = document.querySelector("#difficultySelect");
const aiOptions = document.querySelector("#aiOptions");
const xScore = document.querySelector("#xScore");
const oScore = document.querySelector("#oScore");
const drawScore = document.querySelector("#drawScore");
const xScoreLabel = document.querySelector("#xScoreLabel");
const oScoreLabel = document.querySelector("#oScoreLabel");
const roundNote = document.querySelector("#roundNote");
const winLine = document.querySelector("#winLine");
let aiRequestId = 0;

const defaults = {
  mode: "ai",
  humanMark: "X",
  difficulty: "smart",
  scores: {
    X: 0,
    O: 0,
    draws: 0,
  },
};

const saved = loadSavedState();

const state = {
  board: Array(9).fill(""),
  currentPlayer: "X",
  gameOver: false,
  locked: false,
  winningLine: [],
  mode: saved.mode,
  humanMark: saved.humanMark,
  difficulty: saved.difficulty,
  scores: saved.scores,
};

function loadSavedState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (!parsed || typeof parsed !== "object") {
      return structuredClone(defaults);
    }

    return {
      mode: parsed.mode === "two-player" ? "two-player" : "ai",
      humanMark: parsed.humanMark === "O" ? "O" : "X",
      difficulty: parsed.difficulty === "casual" ? "casual" : "smart",
      scores: {
        X: Number.isInteger(parsed.scores?.X) ? parsed.scores.X : 0,
        O: Number.isInteger(parsed.scores?.O) ? parsed.scores.O : 0,
        draws: Number.isInteger(parsed.scores?.draws) ? parsed.scores.draws : 0,
      },
    };
  } catch {
    return structuredClone(defaults);
  }
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        mode: state.mode,
        humanMark: state.humanMark,
        difficulty: state.difficulty,
        scores: state.scores,
      }),
    );
  } catch {
    // Some private browsing modes disable localStorage.
  }
}

function getAiMark() {
  return state.humanMark === "X" ? "O" : "X";
}

function getPlayerName(mark) {
  if (state.mode === "two-player") {
    return `Player ${mark}`;
  }

  return mark === state.humanMark ? `You (${mark})` : `AI (${mark})`;
}

function switchPlayer() {
  state.currentPlayer = state.currentPlayer === "X" ? "O" : "X";
}

function availableMoves(board = state.board) {
  return board
    .map((value, index) => (value === "" ? index : null))
    .filter((index) => index !== null);
}

function evaluateBoard(board = state.board) {
  for (const line of WINNING_LINES) {
    const [a, b, c] = line;

    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return {
        winner: board[a],
        line,
      };
    }
  }

  if (availableMoves(board).length === 0) {
    return {
      draw: true,
      line: [],
    };
  }

  return null;
}

function playMove(index) {
  if (state.board[index] || state.gameOver || state.locked) {
    return;
  }

  state.board[index] = state.currentPlayer;
  const result = evaluateBoard();

  if (result) {
    finishRound(result);
    return;
  }

  switchPlayer();
  render();

  if (shouldAiMove()) {
    queueAiMove();
  }
}

function finishRound(result) {
  state.gameOver = true;
  state.locked = false;
  state.winningLine = result.line;

  if (result.draw) {
    state.scores.draws += 1;
  } else {
    state.scores[result.winner] += 1;
  }

  saveState();
  render();
}

function shouldAiMove() {
  return (
    state.mode === "ai" &&
    !state.gameOver &&
    state.currentPlayer === getAiMark()
  );
}

function queueAiMove() {
  const requestId = ++aiRequestId;

  state.locked = true;
  render();

  window.setTimeout(() => {
    if (requestId !== aiRequestId || !shouldAiMove()) {
      return;
    }

    const index = chooseAiMove();

    state.locked = false;

    if (index !== null) {
      playMove(index);
    }
  }, 380);
}

function chooseAiMove() {
  const openMoves = availableMoves();

  if (openMoves.length === 0) {
    return null;
  }

  if (state.difficulty === "casual" && Math.random() < 0.35) {
    return randomMove(openMoves);
  }

  return bestMove(openMoves);
}

function randomMove(moves) {
  return moves[Math.floor(Math.random() * moves.length)];
}

function bestMove(openMoves) {
  const aiMark = getAiMark();
  let bestScore = -Infinity;
  let bestMoves = [];

  for (const move of openMoves) {
    state.board[move] = aiMark;
    const score = minimax(state.board, false, aiMark, state.humanMark, 0);
    state.board[move] = "";

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }

  return randomMove(bestMoves);
}

function minimax(board, isMaximizing, aiMark, humanMark, depth) {
  const result = evaluateBoard(board);

  if (result?.winner === aiMark) {
    return 10 - depth;
  }

  if (result?.winner === humanMark) {
    return depth - 10;
  }

  if (result?.draw) {
    return 0;
  }

  if (isMaximizing) {
    let bestScore = -Infinity;

    for (const move of availableMoves(board)) {
      board[move] = aiMark;
      bestScore = Math.max(bestScore, minimax(board, false, aiMark, humanMark, depth + 1));
      board[move] = "";
    }

    return bestScore;
  }

  let bestScore = Infinity;

  for (const move of availableMoves(board)) {
    board[move] = humanMark;
    bestScore = Math.min(bestScore, minimax(board, true, aiMark, humanMark, depth + 1));
    board[move] = "";
  }

  return bestScore;
}

function startRound() {
  aiRequestId += 1;
  state.board = Array(9).fill("");
  state.currentPlayer = "X";
  state.gameOver = false;
  state.locked = false;
  state.winningLine = [];
  render();

  if (shouldAiMove()) {
    queueAiMove();
  }
}

function clearScores() {
  resetScores();
  saveState();
  render();
}

function resetScores() {
  state.scores = {
    X: 0,
    O: 0,
    draws: 0,
  };
}

function setMode(mode) {
  if (state.mode === mode) {
    return;
  }

  state.mode = mode;
  resetScores();
  saveState();
  startRound();
}

function setHumanMark(mark) {
  if (state.humanMark === mark) {
    return;
  }

  state.humanMark = mark;
  resetScores();
  saveState();
  startRound();
}

function setDifficulty(difficulty) {
  state.difficulty = difficulty;
  saveState();
  render();
}

function getStatusMessage() {
  const result = evaluateBoard();

  if (result?.winner) {
    return `${getPlayerName(result.winner)} wins`;
  }

  if (result?.draw) {
    return "Round ends in a draw";
  }

  if (state.locked && shouldAiMove()) {
    return "AI is thinking";
  }

  return `${getPlayerName(state.currentPlayer)} to move`;
}

function lineClass(line) {
  const key = line.join("-");
  const classes = {
    "0-1-2": "row-0",
    "3-4-5": "row-1",
    "6-7-8": "row-2",
    "0-3-6": "col-0",
    "1-4-7": "col-1",
    "2-5-8": "col-2",
    "0-4-8": "diag-0",
    "2-4-6": "diag-1",
  };

  return classes[key] || "";
}

function render() {
  const aiMark = getAiMark();

  cells.forEach((cell, index) => {
    const mark = state.board[index];
    cell.textContent = mark;
    cell.classList.toggle("x", mark === "X");
    cell.classList.toggle("o", mark === "O");
    cell.classList.toggle("win", state.winningLine.includes(index));
    cell.classList.toggle("busy", state.locked && !mark);
    cell.disabled = Boolean(mark) || state.gameOver || state.locked;
    cell.setAttribute(
      "aria-label",
      mark ? `Cell ${index + 1}, ${mark}` : `Cell ${index + 1}, empty`,
    );
  });

  statusText.textContent = getStatusMessage();

  modeButtons.forEach((button) => {
    const isActive = button.dataset.mode === state.mode;
    button.setAttribute("aria-pressed", String(isActive));
  });

  markButtons.forEach((button) => {
    const isActive = button.dataset.mark === state.humanMark;
    button.setAttribute("aria-pressed", String(isActive));
  });

  aiOptions.hidden = state.mode !== "ai";
  difficultySelect.value = state.difficulty;

  xScore.textContent = state.scores.X;
  oScore.textContent = state.scores.O;
  drawScore.textContent = state.scores.draws;

  xScoreLabel.textContent =
    state.mode === "ai" ? (state.humanMark === "X" ? "You (X)" : "AI (X)") : "X";
  oScoreLabel.textContent =
    state.mode === "ai" ? (state.humanMark === "O" ? "You (O)" : "AI (O)") : "O";

  if (state.mode === "ai") {
    roundNote.textContent = `${capitalize(state.difficulty)} AI is playing ${aiMark}.`;
  } else {
    roundNote.textContent = "Two-player match is active.";
  }

  winLine.className = "win-line";

  if (state.winningLine.length) {
    winLine.classList.add("show", lineClass(state.winningLine));
  }
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

cells.forEach((cell) => {
  cell.addEventListener("click", () => {
    if (state.mode === "ai" && state.currentPlayer !== state.humanMark) {
      return;
    }

    playMove(Number(cell.dataset.index));
  });
});

restartButton.addEventListener("click", startRound);
clearScoresButton.addEventListener("click", clearScores);

modeButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});

markButtons.forEach((button) => {
  button.addEventListener("click", () => setHumanMark(button.dataset.mark));
});

difficultySelect.addEventListener("change", () => setDifficulty(difficultySelect.value));

startRound();
