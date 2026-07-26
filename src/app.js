import {
  BOARD_SIZE,
  ColorWarEngine,
  PLAYER_BLUE,
  PLAYER_RED,
  playerName,
} from "./game-engine.js";

const SAVE_KEY = "pf-2025-colorwar-coursework:save";
const engine = new ColorWarEngine();

const elements = {
  board: document.querySelector("#game-board"),
  turnDisplay: document.querySelector("#turn-display"),
  turnPill: document.querySelector("#turn-pill"),
  gameStatus: document.querySelector("#game-status"),
  redScore: document.querySelector("#red-score"),
  redInfoScore: document.querySelector("#red-info-score"),
  blueScore: document.querySelector("#blue-score"),
  blueInfoScore: document.querySelector("#blue-info-score"),
  moveCount: document.querySelector("#move-count"),
  infoMoveCount: document.querySelector("#info-move-count"),
  boardStatus: document.querySelector("#board-status"),
  boardHelp: document.querySelector("#board-help"),
  activityLog: document.querySelector("#activity-log"),
  saveStatus: document.querySelector("#save-status"),
  loadButton: document.querySelector("#load-game"),
  deleteSaveButton: document.querySelector("#delete-save"),
  resultOverlay: document.querySelector("#result-overlay"),
  resultCard: document.querySelector("#result-card"),
  resultTitle: document.querySelector("#result-title"),
  resultMessage: document.querySelector("#result-message"),
  resultMark: document.querySelector("#result-mark"),
};

let isAnimating = false;
let isPaused = false;
let activityEntries = [];
let resultReturnFocus = null;

function createBoard() {
  const fragment = document.createDocumentFragment();

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let column = 0; column < BOARD_SIZE; column += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cell";
      button.dataset.row = String(row);
      button.dataset.column = String(column);
      button.setAttribute("role", "gridcell");
      button.addEventListener("click", () => handleCellClick(row, column));
      button.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        handleCellClick(row, column);
      });
      fragment.append(button);
    }
  }

  elements.board.replaceChildren(fragment);
}

function renderBoard(beads = engine.state.beads, owner = engine.state.owner, activeCell = null) {
  const cells = elements.board.querySelectorAll(".cell");

  cells.forEach((cell) => {
    const row = Number(cell.dataset.row);
    const column = Number(cell.dataset.column);
    const count = beads[row][column];
    const cellOwner = owner[row][column];
    const isValid = engine.isValidMove(row, column);

    cell.className = "cell";
    if (cellOwner === PLAYER_RED) cell.classList.add("cell-red");
    if (cellOwner === PLAYER_BLUE) cell.classList.add("cell-blue");
    if (isValid && !isPaused && !isAnimating) cell.classList.add("cell-valid");
    if (activeCell && activeCell.row === row && activeCell.column === column) {
      cell.classList.add(activeCell.type === "explosion" ? "cell-exploding" : "cell-played");
    }

    cell.disabled = isAnimating || isPaused || engine.state.gameOver;
    const ownerLabel = cellOwner === 0 ? "empty" : `${playerName(cellOwner)}, ${count} ${count === 1 ? "bead" : "beads"}`;
    cell.setAttribute("aria-label", `Row ${row}, column ${column}, ${ownerLabel}`);
    cell.setAttribute("aria-disabled", String(cell.disabled));

    const beadContainer = document.createElement("span");
    beadContainer.className = `beads beads-${count}`;
    beadContainer.setAttribute("aria-hidden", "true");

    for (let beadIndex = 0; beadIndex < count; beadIndex += 1) {
      const bead = document.createElement("span");
      bead.className = "bead";
      beadContainer.append(bead);
    }

    cell.replaceChildren(beadContainer);
  });
}

function renderAll() {
  const player = engine.state.currentPlayer;
  const score = engine.score();
  const firstMove = engine.state.firstMove[player];
  const playerLabel = playerName(player);

  renderBoard();

  elements.turnDisplay.textContent = engine.state.gameOver ? "Game complete" : playerLabel;
  elements.turnPill.textContent = engine.state.gameOver
    ? "Match complete"
    : `${playerLabel}’s turn`;
  elements.turnPill.classList.toggle("blue-turn", !engine.state.gameOver && player === PLAYER_BLUE);
  elements.redScore.textContent = String(score.red);
  elements.redInfoScore.textContent = String(score.red);
  elements.blueScore.textContent = String(score.blue);
  elements.blueInfoScore.textContent = String(score.blue);
  elements.moveCount.textContent = String(engine.state.totalMoves);
  elements.infoMoveCount.textContent = String(engine.state.totalMoves);

  if (isPaused) {
    elements.gameStatus.textContent = "Saved";
    elements.boardStatus.textContent = "Game saved";
    elements.boardHelp.textContent = "Load the saved game or start a new game to continue.";
  } else if (engine.state.gameOver) {
    elements.gameStatus.textContent = "Winner";
    elements.boardStatus.textContent = `${playerName(engine.state.winner)} wins`;
    elements.boardHelp.textContent = "Choose Play Another Match to reset the board.";
  } else if (engine.state.totalMoves === 0) {
    elements.gameStatus.textContent = "Ready";
    elements.boardStatus.textContent = "Game ready";
    elements.boardHelp.textContent =
      "Select an empty cell for your first move. After that, play only on cells you own.";
  } else {
    elements.gameStatus.textContent = "In progress";
    elements.boardStatus.textContent = `${playerLabel} to move`;
    elements.boardHelp.textContent = firstMove
      ? `${playerLabel} must select an empty cell for their first move.`
      : `${playerLabel} may play only on a cell they own.`;
  }

  updateSaveControls();
}

function addActivity(message, tone = "neutral") {
  activityEntries.unshift({ message, tone, id: crypto.randomUUID() });
  activityEntries = activityEntries.slice(0, 30);
  renderActivity();
}

function renderActivity() {
  if (activityEntries.length === 0) {
    const item = document.createElement("li");
    item.className = "activity-empty";
    item.textContent = "Game activity will appear here.";
    elements.activityLog.replaceChildren(item);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const entry of activityEntries) {
    const item = document.createElement("li");
    item.className = `activity-${entry.tone}`;
    item.textContent = entry.message;
    fragment.append(item);
  }
  elements.activityLog.replaceChildren(fragment);
}

async function handleCellClick(row, column) {
  if (isAnimating || isPaused || engine.state.gameOver) return;

  const result = engine.applyMove(row, column);

  if (!result.ok) {
    elements.boardStatus.textContent = "Invalid move";
    elements.boardHelp.textContent = result.message;
    addActivity(result.message, "warning");
    const cell = elements.board.querySelector(`[data-row="${row}"][data-column="${column}"]`);
    cell?.classList.add("cell-invalid");
    window.setTimeout(() => cell?.classList.remove("cell-invalid"), 300);
    return;
  }

  isAnimating = true;
  elements.board.classList.add("board-busy");
  renderBoard();

  const explosions = result.frames.filter((frame) => frame.type === "explosion").length;

  for (const frame of result.frames) {
    renderBoard(frame.beads, frame.owner, frame);
    elements.boardStatus.textContent =
      frame.type === "explosion" ? "Resolving chain reaction…" : `${playerName(result.player)} played`;
    await delay(frame.type === "explosion" ? 150 : 90);
  }

  isAnimating = false;
  elements.board.classList.remove("board-busy");

  addActivity(
    `${playerName(result.player)} played row ${row}, column ${column}${
      explosions ? ` and triggered ${explosions} ${explosions === 1 ? "explosion" : "explosions"}` : ""
    }.`,
    result.player === PLAYER_RED ? "red" : "blue",
  );

  renderAll();

  if (result.winner) {
    showResult(result.winner);
  }
}

function startFreshGame(logMessage) {
  closeResult({ restoreFocus: false });
  engine.reset();
  isPaused = false;
  isAnimating = false;
  elements.board.classList.remove("board-busy");
  activityEntries = [];
  addActivity(logMessage);
  renderAll();
  focusFirstValidCell();
}

function newGame() {
  startFreshGame("New game started. Red moves first.");
}

function resetBoard() {
  startFreshGame("Board reset. Red moves first.");
}

function saveGame() {
  if (isAnimating || engine.state.gameOver) return;

  const payload = {
    savedAt: new Date().toISOString(),
    state: engine.snapshot(),
    cppSaveText: engine.toCppSaveText(),
  };

  localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  isPaused = true;
  addActivity("Game saved. Load it to continue.");
  renderAll();
}

function loadSavedGame() {
  const payload = readSavedPayload();
  if (!payload) return;

  try {
    engine.load(payload.state);
    isPaused = false;
    isAnimating = false;
    elements.board.classList.remove("board-busy");
    closeResult({ restoreFocus: false });
    addActivity("Saved game loaded.");
    renderAll();
    if (engine.state.gameOver) {
      showResult(engine.state.winner);
    } else {
      focusFirstValidCell();
    }
  } catch (error) {
    console.error(error);
    localStorage.removeItem(SAVE_KEY);
    addActivity("The saved game was invalid and has been removed.", "warning");
    updateSaveControls();
  }
}

function deleteSavedGame() {
  if (!readSavedPayload()) return;
  const confirmed = window.confirm("Delete the saved Color War game?");
  if (!confirmed) return;

  localStorage.removeItem(SAVE_KEY);
  addActivity("Saved game deleted.");
  updateSaveControls();
}

function readSavedPayload() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return null;

  try {
    const payload = JSON.parse(raw);
    return payload?.state ? payload : null;
  } catch {
    return null;
  }
}

function updateSaveControls() {
  const payload = readSavedPayload();
  const hasSave = Boolean(payload);

  elements.loadButton.disabled = !hasSave || isAnimating;
  elements.deleteSaveButton.disabled = !hasSave || isAnimating;

  if (!payload) {
    elements.saveStatus.textContent = "No saved game found.";
    return;
  }

  const savedDate = new Date(payload.savedAt);
  elements.saveStatus.textContent = Number.isNaN(savedDate.getTime())
    ? "Saved game available."
    : `Saved ${new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(savedDate)}.`;
}

function showResult(winner) {
  const winnerName = playerName(winner);
  resultReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  elements.resultTitle.textContent = `${winnerName} wins`;
  elements.resultMessage.textContent =
    `${winnerName} captured every occupied cell after ${engine.state.totalMoves} moves.`;
  elements.resultMark.className = `result-mark ${winner === PLAYER_BLUE ? "result-blue" : ""}`;
  elements.resultCard.classList.toggle("blue-result", winner === PLAYER_BLUE);
  elements.resultOverlay.hidden = false;
  document.querySelector("#result-new-game")?.focus();
}

function closeResult({ restoreFocus = true } = {}) {
  if (elements.resultOverlay.hidden) return;
  elements.resultOverlay.hidden = true;
  if (restoreFocus && resultReturnFocus?.isConnected) {
    resultReturnFocus.focus({ preventScroll: true });
  }
  resultReturnFocus = null;
}

function focusFirstValidCell() {
  const validCell = [...elements.board.querySelectorAll(".cell")].find((cell) => {
    const row = Number(cell.dataset.row);
    const column = Number(cell.dataset.column);
    return engine.isValidMove(row, column);
  });
  validCell?.focus({ preventScroll: true });
}

function trapResultFocus(event) {
  if (elements.resultOverlay.hidden || event.key !== "Tab") return;
  const focusable = [...elements.resultCard.querySelectorAll("button:not(:disabled), [href]")];
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable.at(-1);

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function updateActiveNavigation() {
  const sections = [...document.querySelectorAll("#game, #about, #how-to-play, #repository")];
  const isAtPageEnd =
    window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const activeSection = isAtPageEnd
    ? sections.at(-1)
    : sections.filter((section) => section.getBoundingClientRect().top <= 150).at(-1) ?? sections[0];
  document.querySelectorAll(".site-nav a").forEach((link) => {
    const isActive = link.getAttribute("href") === `#${activeSection.id}`;
    link.classList.toggle("active", isActive);
    if (isActive) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function delay(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

createBoard();
renderAll();
addActivity("Game ready. Red moves first.");

document.querySelector("#new-game").addEventListener("click", newGame);
document.querySelector("#reset-board").addEventListener("click", resetBoard);
document.querySelector("#save-game").addEventListener("click", saveGame);
elements.loadButton.addEventListener("click", loadSavedGame);
elements.deleteSaveButton.addEventListener("click", deleteSavedGame);
document.querySelector("#clear-log").addEventListener("click", () => {
  activityEntries = [];
  renderActivity();
});
document.querySelector("#result-new-game").addEventListener("click", newGame);
document.addEventListener("keydown", trapResultFocus);
window.addEventListener("scroll", updateActiveNavigation, { passive: true });
updateActiveNavigation();
