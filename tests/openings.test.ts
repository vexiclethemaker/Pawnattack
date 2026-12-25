import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { lines } from "../src/data/openings";

test("18 distinct openings, 26 unique lines", () => {
  assert.equal(new Set(lines.map((l) => l.opening)).size, 18);
  assert.equal(lines.length, 26);
  assert.equal(new Set(lines.map((l) => l.id)).size, lines.length);
});

for (const line of lines) {
  test(line.opening + " / " + line.variation, () => {
    const game = new Chess();
    assert.equal(line.moves.length, 16);
    for (const san of line.moves) {
      assert.equal(game.move(san, { strict: true }).san, san);
      assert(!game.isGameOver());
    }
    const copy = new Chess();
    copy.loadPgn(game.pgn(), { strict: true });
    assert.equal(copy.fen(), game.fen());
  });
}
