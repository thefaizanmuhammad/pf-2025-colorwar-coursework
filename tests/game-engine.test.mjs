import test from "node:test";
import assert from "node:assert/strict";
import {
  ColorWarEngine,
  PLAYER_BLUE,
  PLAYER_RED,
} from "../src/game-engine.js";

test("a fresh game starts with Red and an empty 5 by 5 board", () => {
  const engine = new ColorWarEngine();
  assert.equal(engine.state.currentPlayer, PLAYER_RED);
  assert.equal(engine.state.totalMoves, 0);
  assert.deepEqual(engine.score(), { red: 0, blue: 0 });
});

test("each player's first move places three beads on an empty cell", () => {
  const engine = new ColorWarEngine();
  const redMove = engine.applyMove(2, 2);
  assert.equal(redMove.ok, true);
  assert.equal(engine.state.beads[2][2], 3);
  assert.equal(engine.state.owner[2][2], PLAYER_RED);
  assert.equal(engine.state.currentPlayer, PLAYER_BLUE);

  const blueMove = engine.applyMove(1, 1);
  assert.equal(blueMove.ok, true);
  assert.equal(engine.state.beads[1][1], 3);
  assert.equal(engine.state.owner[1][1], PLAYER_BLUE);
});

test("later moves can be made only on the current player's own cells", () => {
  const engine = new ColorWarEngine();
  engine.applyMove(2, 2);
  engine.applyMove(1, 1);
  const invalid = engine.applyMove(1, 1);
  assert.equal(invalid.ok, false);
  assert.equal(engine.state.totalMoves, 2);
});

test("a corner cell explodes at four and spreads only to valid neighbours", () => {
  const state = ColorWarEngine.freshState();
  state.firstMove = [false, false, false];
  state.currentPlayer = PLAYER_RED;
  state.totalMoves = 2;
  state.beads[0][0] = 3;
  state.owner[0][0] = PLAYER_RED;
  state.beads[4][4] = 1;
  state.owner[4][4] = PLAYER_BLUE;

  const engine = new ColorWarEngine(state);
  const result = engine.applyMove(0, 0);

  assert.equal(result.ok, true);
  assert.equal(engine.state.beads[0][0], 0);
  assert.equal(engine.state.owner[0][0], 0);
  assert.equal(engine.state.beads[0][1], 1);
  assert.equal(engine.state.owner[0][1], PLAYER_RED);
  assert.equal(engine.state.beads[1][0], 1);
  assert.equal(engine.state.owner[1][0], PLAYER_RED);
});

test("an edge explosion affects exactly three orthogonal neighbours", () => {
  const state = ColorWarEngine.freshState();
  state.firstMove = [false, false, false];
  state.currentPlayer = PLAYER_RED;
  state.totalMoves = 2;
  state.beads[0][2] = 3;
  state.owner[0][2] = PLAYER_RED;
  state.beads[4][4] = 1;
  state.owner[4][4] = PLAYER_BLUE;

  const engine = new ColorWarEngine(state);
  engine.applyMove(0, 2);

  assert.equal(engine.state.beads[0][2], 0);
  assert.equal(engine.state.owner[0][2], 0);
  assert.equal(engine.state.beads[0][1], 1);
  assert.equal(engine.state.beads[0][3], 1);
  assert.equal(engine.state.beads[1][2], 1);
  assert.equal(engine.score().red, 3);
});

test("a center explosion affects exactly four orthogonal neighbours", () => {
  const state = ColorWarEngine.freshState();
  state.firstMove = [false, false, false];
  state.currentPlayer = PLAYER_RED;
  state.totalMoves = 2;
  state.beads[2][2] = 3;
  state.owner[2][2] = PLAYER_RED;
  state.beads[4][4] = 1;
  state.owner[4][4] = PLAYER_BLUE;

  const engine = new ColorWarEngine(state);
  engine.applyMove(2, 2);

  assert.equal(engine.state.beads[2][2], 0);
  assert.equal(engine.state.owner[2][2], 0);
  assert.equal(engine.state.beads[1][2], 1);
  assert.equal(engine.state.beads[3][2], 1);
  assert.equal(engine.state.beads[2][1], 1);
  assert.equal(engine.state.beads[2][3], 1);
  assert.equal(engine.score().red, 4);
});

test("an explosion captures neighbouring cells", () => {
  const state = ColorWarEngine.freshState();
  state.firstMove = [false, false, false];
  state.currentPlayer = PLAYER_RED;
  state.totalMoves = 2;
  state.beads[2][2] = 3;
  state.owner[2][2] = PLAYER_RED;
  state.beads[2][3] = 2;
  state.owner[2][3] = PLAYER_BLUE;

  const engine = new ColorWarEngine(state);
  engine.applyMove(2, 2);

  assert.equal(engine.state.beads[2][3], 3);
  assert.equal(engine.state.owner[2][3], PLAYER_RED);
  assert.equal(engine.state.winner, PLAYER_RED);
});

test("a multi-stage chain reaction resolves until every cell is stable", () => {
  const state = ColorWarEngine.freshState();
  state.firstMove = [false, false, false];
  state.currentPlayer = PLAYER_RED;
  state.totalMoves = 8;
  state.beads[2][2] = 3;
  state.owner[2][2] = PLAYER_RED;
  state.beads[2][3] = 3;
  state.owner[2][3] = PLAYER_RED;
  state.beads[4][4] = 1;
  state.owner[4][4] = PLAYER_BLUE;

  const engine = new ColorWarEngine(state);
  const result = engine.applyMove(2, 2);
  const explosions = result.frames.filter((frame) => frame.type === "explosion");

  assert.equal(explosions.length, 2);
  assert.equal(
    engine.state.beads.flat().every((count) => count < 4),
    true,
  );
  assert.equal(engine.state.owner[2][4], PLAYER_RED);
  assert.equal(engine.state.owner[1][3], PLAYER_RED);
  assert.equal(engine.state.owner[3][3], PLAYER_RED);
});

test("a winner is not declared until both players have entered the board", () => {
  const state = ColorWarEngine.freshState();
  state.currentPlayer = PLAYER_RED;
  state.totalMoves = 7;
  state.firstMove = [false, false, true];
  state.beads[2][2] = 1;
  state.owner[2][2] = PLAYER_RED;

  const engine = new ColorWarEngine(state);
  const result = engine.applyMove(2, 2);

  assert.equal(result.winner, 0);
  assert.equal(engine.state.gameOver, false);
});

test("a completed game rejects further moves", () => {
  const state = ColorWarEngine.freshState();
  state.firstMove = [false, false, false];
  state.currentPlayer = PLAYER_RED;
  state.totalMoves = 4;
  state.beads[0][0] = 1;
  state.owner[0][0] = PLAYER_RED;
  state.winner = PLAYER_RED;
  state.gameOver = true;

  const engine = new ColorWarEngine(state);
  const before = engine.snapshot();
  const result = engine.applyMove(0, 0);

  assert.equal(result.ok, false);
  assert.deepEqual(engine.snapshot(), before);
});

test("save text follows the original C++ save.txt layout", () => {
  const engine = new ColorWarEngine();
  engine.applyMove(0, 0);
  const text = engine.toCppSaveText();
  const lines = text.split("\n");
  assert.equal(lines.length, 12);
  assert.equal(lines[0], "2 1");
  assert.equal(lines.at(-1), "0 1");
});

test("saved state can be validated and loaded without mutation", () => {
  const source = new ColorWarEngine();
  source.applyMove(3, 3);
  const snapshot = source.snapshot();
  const loaded = new ColorWarEngine(snapshot);
  assert.deepEqual(loaded.snapshot(), snapshot);
});

test("save and load preserve turn, move count, owners, and first-move flags", () => {
  const source = new ColorWarEngine();
  source.applyMove(3, 3);
  source.applyMove(1, 1);
  source.applyMove(3, 3);
  const snapshot = source.snapshot();

  const loaded = new ColorWarEngine();
  loaded.load(snapshot);

  assert.equal(loaded.state.currentPlayer, PLAYER_BLUE);
  assert.equal(loaded.state.totalMoves, 3);
  assert.deepEqual(loaded.state.firstMove, [false, false, false]);
  assert.equal(loaded.state.owner[3][3], 0);
  assert.equal(loaded.state.owner[2][3], PLAYER_RED);
  assert.equal(loaded.state.owner[1][1], PLAYER_BLUE);
  assert.deepEqual(loaded.snapshot(), snapshot);
});

test("saved state rejects beads without an owner", () => {
  const state = ColorWarEngine.freshState();
  state.beads[0][0] = 1;
  assert.throws(() => new ColorWarEngine(state), /must have an owner/);
});
