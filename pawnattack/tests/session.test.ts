import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { lines } from "../src/data/openings";
import { Session, result, type Side, type Progress } from "../src/lib/session";
import { minimax } from "../src/lib/minimax";
import { newCode, validCode } from "../src/lib/room";

const line = lines[0];
const d4 = { from: "d2", to: "d4" } as const;
const e4 = { from: "e2", to: "e4" } as const;
const bf4 = { from: "c1", to: "f4" } as const;
const make = (side: Side = "w") => new Session({ kind: "trainer", side, line });
function finish(s: Session) {
  for (let i = s.get().moves.length; i < line.moves.length; i++) {
    const { own, fen, hint, memory } = s.get();
    const move = new Chess(fen).move(line.moves[i]);
    if (own && !memory) assert.equal(hint?.san, move.san);
    if (own) assert(s.play(move));
    else assert(s.reply(fen));
  }
  assert(s.get().done);
}

for (const side of ["w", "b", "both"] as const) {
  test("Two clean runs unlock recall for " + side, () => {
    let saved: Progress | undefined;
    const s = new Session({ kind: "trainer", side, line, onProgress: (p) => (saved = p) });
    finish(s);
    assert.equal(s.get().progress.guided, 1);
    assert.equal(s.get().memory, false);
    s.reset();
    finish(s);
    assert.equal(s.get().progress.guided, 2);
    assert.equal(s.get().memory, true);
    const resumed = new Session({ kind: "trainer", side, line, progress: saved });
    assert.equal(resumed.get().hint, undefined);
    finish(resumed);
    assert.equal(resumed.get().progress.mastery, 1);
  });
}

test("Incorrect moves preserve FEN and invalidate credit in both phases", () => {
  const s = make();
  for (const phase of [0, 1]) {
    if (phase) s.skip();
    assert(!s.play(e4));
    assert.equal(s.get().fen, s.start);
    assert.equal(s.get().error, 1);
    finish(s);
    assert.equal(s.get().progress.guided, 0);
    assert.equal(s.get().progress.mastery, 0);
  }
});

test("Hint only reveals one ply and disqualifies this run", () => {
  const s = make();
  s.skip();
  s.hint();
  assert.equal(s.get().hint?.san, "d4");
  s.play(d4);
  s.reply(s.get().fen);
  s.hint();
  assert.equal(s.get().hint, undefined);
  finish(s);
  assert.equal(s.get().progress.mastery, 0);
  s.reset();
  finish(s);
  assert.equal(s.get().progress.mastery, 1);
});

test("Premove executes once and rejects stale replies", () => {
  const s = make();
  s.skip();
  s.play(d4);
  const fen = s.get().fen;
  assert(s.play(bf4));
  assert.deepEqual(s.get().queue, bf4);
  assert(s.reply(fen));
  assert(!s.reply(fen));
  assert.deepEqual(
    s.get().moves.map((m) => m.san),
    ["d4", "d5", "Bf4"],
  );
  assert.equal(s.get().queue, undefined);
});

test("Cancelled and impossible premoves disappear silently, off-book legal premoves count as errors", () => {
  for (const mode of ["cancel", "illegal", "wrong"]) {
    const s = make();
    s.skip();
    s.play(d4);
    s.play(mode === "illegal" ? { from: "a1", to: "a6" } : mode === "cancel" ? bf4 : e4);
    if (mode === "cancel") s.cancel();
    s.reply(s.get().fen);
    assert.equal(s.get().error, mode === "wrong" ? 1 : 0);
    assert.equal(s.get().moves.length, 2);
    assert.equal(s.get().queue, undefined);
  }
});

test("Play On starts and rematches at exact FEN with Black to move", () => {
  const game = new Chess();
  game.move("e4");
  const s = new Session({ kind: "local", side: "both", line, fen: game.fen() });
  assert.equal(s.get().turn, "b");
  assert(s.play(game.move("c5")));
  assert.equal(s.get().fen, game.fen());
  s.reset();
  assert.equal(s.get().fen, s.start);
  assert.equal(s.get().turn, "b");
});

test("Game over covers checkmate, stalemate and draws", () => {
  const game = new Chess();
  for (const m of ["f3", "e5", "g4", "Qh4#"]) game.move(m);
  assert.equal(result(game), "Checkmate · Black wins");
  assert.equal(result(new Chess("7k/5K2/6Q1/8/8/8/8/8 b - - 0 1")), "Stalemate");
  assert.match(result(new Chess("7k/5K2/8/8/8/8/8/8 b - - 0 1")), /^Draw/);
  const s = new Session({ kind: "local", side: "both", line });
  game.reset();
  for (const m of ["Nf3", "Nf6", "Ng1", "Ng8", "Nf3", "Nf6", "Ng1", "Ng8"]) s.play(game.move(m));
  assert.match(s.get().over, /Threefold/);
});

test("Online validates turn, FEN and legality, including a queued reply", () => {
  assert(validCode(newCode()));
  assert(!validCode("BAD"));
  const s = new Session({ kind: "online", side: "b", line });
  assert(!s.reply(s.start, { from: "a1", to: "g7" }));
  s.play({ from: "e7", to: "e5" });
  assert(s.reply(s.start, e4));
  assert.deepEqual(
    s.get().moves.map((m) => m.san),
    ["e4", "e5"],
  );
  assert(!s.reply(s.start, e4));
});

test("Local engine finds mate, returns legal low-rated moves and stops at game over", () => {
  const g = new Chess();
  for (const san of ["f3", "e5", "g4"]) g.move(san);
  const low = minimax(g.fen(), 400, () => 0);
  assert(low && g.moves({ verbose: true }).some((m) => m.from === low.from && m.to === low.to));
  const best = minimax(g.fen(), 1000, () => 0.8);
  assert(best);
  assert.equal(g.move(best).san, "Qh4#");
  assert.equal(minimax(g.fen(), 2000), undefined);
});

test("Promotion requires a specific piece, PGN records the game result", () => {
  const promotion = new Session({ kind: "local", side: "both", line, fen: "7k/P7/8/8/8/8/8/7K w - - 0 1" });
  assert(!promotion.play({ from: "a7", to: "a8" }));
  assert(promotion.play({ from: "a7", to: "a8", promotion: "n" }));
  assert.match(promotion.get().over, /Insufficient/);
  assert.match(promotion.pgn(), /1\/2-1\/2/);
  const replay = new Chess();
  replay.loadPgn(promotion.pgn());
  assert.equal(replay.fen(), promotion.get().fen);
});

test("En passant and castling rights survive starting Play On", () => {
  const g = new Chess();
  for (const m of ["e4", "a6", "e5", "d5"]) g.move(m);
  const s = new Session({ kind: "local", line, side: "both", fen: g.fen() });
  assert(s.play({ from: "e5", to: "d6" }));
  assert.equal(s.get().moves[0].san, "exd6");
  assert.equal(new Chess(s.get().fen).get("d5"), undefined);
  const r = new Session({ kind: "local", line, side: "both", fen: "r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 4 12" });
  assert(r.play({ from: "e8", to: "c8" }));
  assert(r.play({ from: "e1", to: "g1" }));
  assert.equal(r.get().fen, "2kr3r/8/8/8/8/8/8/R4RK1 b - - 6 13");
});
