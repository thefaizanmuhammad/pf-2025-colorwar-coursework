export const BOARD_SIZE = 5;
export const PLAYER_RED = 1;
export const PLAYER_BLUE = 2;

function emptyMatrix() {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0));
}

function cloneMatrix(matrix) {
  return matrix.map((row) => [...row]);
}

function createInitialState() {
  return {
    version: 1,
    beads: emptyMatrix(),
    owner: emptyMatrix(),
    firstMove: [false, true, true],
    currentPlayer: PLAYER_RED,
    totalMoves: 0,
    winner: 0,
    gameOver: false,
  };
}

function assertInteger(value, label) {
  if (!Number.isInteger(value)) {
    throw new TypeError(`${label} must be an integer.`);
  }
}

export function playerName(player) {
  return player === PLAYER_RED ? "Red" : "Blue";
}

export class ColorWarEngine {
  constructor(state = createInitialState()) {
    this.state = ColorWarEngine.validateState(state);
  }

  static freshState() {
    return createInitialState();
  }

  static validateState(candidate) {
    if (!candidate || typeof candidate !== "object") {
      throw new TypeError("Saved game data is invalid.");
    }

    const state = structuredClone(candidate);

    if (!Array.isArray(state.beads) || !Array.isArray(state.owner)) {
      throw new TypeError("Saved board data is missing.");
    }

    if (state.beads.length !== BOARD_SIZE || state.owner.length !== BOARD_SIZE) {
      throw new RangeError("Saved board size is invalid.");
    }

    for (let row = 0; row < BOARD_SIZE; row += 1) {
      if (
        !Array.isArray(state.beads[row]) ||
        !Array.isArray(state.owner[row]) ||
        state.beads[row].length !== BOARD_SIZE ||
        state.owner[row].length !== BOARD_SIZE
      ) {
        throw new RangeError("Saved board rows are invalid.");
      }

      for (let column = 0; column < BOARD_SIZE; column += 1) {
        assertInteger(state.beads[row][column], "Bead count");
        assertInteger(state.owner[row][column], "Cell owner");

        if (state.beads[row][column] < 0 || state.beads[row][column] > 3) {
          throw new RangeError("A stable cell must contain between zero and three beads.");
        }

        if (![0, PLAYER_RED, PLAYER_BLUE].includes(state.owner[row][column])) {
          throw new RangeError("Cell owner is invalid.");
        }

        if (state.beads[row][column] === 0 && state.owner[row][column] !== 0) {
          throw new RangeError("An empty cell cannot have an owner.");
        }

        if (state.beads[row][column] > 0 && state.owner[row][column] === 0) {
          throw new RangeError("A cell containing beads must have an owner.");
        }
      }
    }

    if (!Array.isArray(state.firstMove) || state.firstMove.length < 3) {
      throw new TypeError("First-move data is invalid.");
    }

    state.firstMove = [false, Boolean(state.firstMove[1]), Boolean(state.firstMove[2])];
    assertInteger(state.currentPlayer, "Current player");
    assertInteger(state.totalMoves, "Move count");
    assertInteger(state.winner ?? 0, "Winner");

    if (![PLAYER_RED, PLAYER_BLUE].includes(state.currentPlayer)) {
      throw new RangeError("Current player is invalid.");
    }

    if (state.totalMoves < 0) {
      throw new RangeError("Move count cannot be negative.");
    }

    state.winner = state.winner ?? 0;
    state.gameOver = Boolean(state.gameOver);
    state.version = 1;

    return state;
  }

  reset() {
    this.state = createInitialState();
    return this.snapshot();
  }

  snapshot() {
    return structuredClone(this.state);
  }

  load(state) {
    this.state = ColorWarEngine.validateState(state);
    return this.snapshot();
  }

  isValidMove(row, column, player = this.state.currentPlayer) {
    if (this.state.gameOver) {
      return false;
    }

    if (
      !Number.isInteger(row) ||
      !Number.isInteger(column) ||
      row < 0 ||
      column < 0 ||
      row >= BOARD_SIZE ||
      column >= BOARD_SIZE
    ) {
      return false;
    }

    if (this.state.firstMove[player]) {
      return this.state.owner[row][column] === 0;
    }

    return this.state.owner[row][column] === player;
  }

  applyMove(row, column) {
    const player = this.state.currentPlayer;

    if (!this.isValidMove(row, column, player)) {
      return {
        ok: false,
        player,
        message: this.state.firstMove[player]
          ? "Choose an empty cell for your first move."
          : `Choose a ${playerName(player)} cell.`,
        frames: [],
        winner: 0,
      };
    }

    const frames = [];

    if (this.state.firstMove[player]) {
      this.state.beads[row][column] = 3;
      this.state.owner[row][column] = player;
      this.state.firstMove[player] = false;
    } else {
      this.state.beads[row][column] += 1;
    }

    frames.push(this.#frame("move", row, column, player));

    if (this.state.beads[row][column] >= 4) {
      this.#resolveExplosions(player, frames);
    }

    this.state.totalMoves += 1;
    const winner = this.#checkWinner();

    if (winner !== 0) {
      this.state.winner = winner;
      this.state.gameOver = true;
    } else {
      this.state.currentPlayer = player === PLAYER_RED ? PLAYER_BLUE : PLAYER_RED;
    }

    return {
      ok: true,
      player,
      row,
      column,
      frames,
      winner,
      state: this.snapshot(),
      message: winner
        ? `${playerName(winner)} captured every occupied cell.`
        : `${playerName(player)} played row ${row}, column ${column}.`,
    };
  }

  #resolveExplosions(player, frames) {
    let exploded = true;
    let safetyCounter = 0;

    while (exploded) {
      exploded = false;

      for (let row = 0; row < BOARD_SIZE; row += 1) {
        for (let column = 0; column < BOARD_SIZE; column += 1) {
          if (this.state.beads[row][column] < 4) {
            continue;
          }

          exploded = true;
          safetyCounter += 1;

          if (safetyCounter > 2000) {
            throw new Error("The chain reaction exceeded its safe processing limit.");
          }

          this.state.beads[row][column] -= 4;
          if (this.state.beads[row][column] === 0) {
            this.state.owner[row][column] = 0;
          }

          const neighbours = [
            [row - 1, column],
            [row + 1, column],
            [row, column - 1],
            [row, column + 1],
          ];

          for (const [nextRow, nextColumn] of neighbours) {
            if (
              nextRow >= 0 &&
              nextRow < BOARD_SIZE &&
              nextColumn >= 0 &&
              nextColumn < BOARD_SIZE
            ) {
              this.state.beads[nextRow][nextColumn] += 1;
              this.state.owner[nextRow][nextColumn] = player;
            }
          }

          frames.push(this.#frame("explosion", row, column, player));
        }
      }
    }
  }

  #checkWinner() {
    if (this.state.firstMove[PLAYER_RED] || this.state.firstMove[PLAYER_BLUE]) {
      return 0;
    }

    let redCells = 0;
    let blueCells = 0;

    for (let row = 0; row < BOARD_SIZE; row += 1) {
      for (let column = 0; column < BOARD_SIZE; column += 1) {
        if (this.state.owner[row][column] === PLAYER_RED) {
          redCells += 1;
        } else if (this.state.owner[row][column] === PLAYER_BLUE) {
          blueCells += 1;
        }
      }
    }

    if (redCells === 0) {
      return PLAYER_BLUE;
    }

    if (blueCells === 0) {
      return PLAYER_RED;
    }

    return 0;
  }

  #frame(type, row, column, player) {
    return {
      type,
      row,
      column,
      player,
      beads: cloneMatrix(this.state.beads),
      owner: cloneMatrix(this.state.owner),
    };
  }

  score() {
    const score = { red: 0, blue: 0 };

    for (const row of this.state.owner) {
      for (const cell of row) {
        if (cell === PLAYER_RED) score.red += 1;
        if (cell === PLAYER_BLUE) score.blue += 1;
      }
    }

    return score;
  }

  toCppSaveText() {
    const lines = [`${this.state.currentPlayer} ${this.state.totalMoves}`];

    for (const row of this.state.beads) {
      lines.push(`${row.join(" ")} `);
    }

    for (const row of this.state.owner) {
      lines.push(`${row.join(" ")} `);
    }

    lines.push(`${Number(this.state.firstMove[1])} ${Number(this.state.firstMove[2])}`);
    return lines.join("\n");
  }
}
