import { Chess, type Move } from "chess.js";
import type { Input } from "./session";

const value = { p: 100, n: 320, b: 335, r: 500, q: 925, k: 0 };

function evaluate(game: Chess) {
  let sum = 0;
  for (const row of game.board())
    for (const piece of row) {
      if (!piece) continue;
      const { type, square, color } = piece;
      const rank = Number(square[1]);
      const advance = color === "w" ? rank - 2 : 7 - rank;
      const center = 7 - Math.abs(square.charCodeAt(0) - 100.5) - Math.abs(rank - 4.5);
      const centralPawn = square[0] === "e" || square[0] === "d";
      const pawnBonus = advance * (centralPawn ? 13 : 3) + center * 2 + Math.max(0, advance - 2) * 18;
      const bonus =
        type === "p"
          ? pawnBonus
          : type === "n" || type === "b"
            ? center * 7
            : type === "k"
              ? -center * 4
              : center;
      sum += (color === game.turn() ? 1 : -1) * (value[type] + bonus);
    }
  return sum;
}

function priority(m: Move) {
  return (
    (m.promotion ? value[m.promotion] : 0) +
    (m.captured ? 10 * value[m.captured] - value[m.piece] : 0) +
    (m.san.includes("+") ? 75 : 0)
  );
}

export function minimax(fen: string, elo: number, random = Math.random): Input | undefined {
  const game = new Chess(fen);
  if (game.isGameOver()) return;
  const legal = game.moves({ verbose: true }).sort((a, b) => priority(b) - priority(a));
  const weakness = (2000 - elo) / 1600;
  if (random() < 0.55 * weakness ** 2) return legal[Math.floor(random() * legal.length)];
  const limit = performance.now() + 140 + (elo - 400) * 0.42;
  const timeout = Symbol("deadline");

  // Negamax with alpha-beta pruning and iterative deepening. Discard unfinished depths.
  function search(depth: number, alpha: number, beta: number): number {
    if (performance.now() > limit) throw timeout;
    if (game.isCheckmate()) return -100000 - depth;
    if (game.isDraw()) return 0;
    if (!depth) return evaluate(game);
    let best = -Infinity;
    const moves = game.moves({ verbose: true }).sort((a, b) => priority(b) - priority(a));
    for (const m of moves) {
      game.move(m);
      const score = -search(depth - 1, -beta, -alpha);
      game.undo();
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return best;
  }

  let best = legal[0];
  const maxDepth = elo < 800 ? 1 : elo < 1400 ? 2 : elo < 1900 ? 3 : 4;
  for (let depth = 1; depth <= maxDepth; depth++) {
    try {
      let score = -Infinity,
        candidate = best;
      for (const m of legal) {
        game.move(m);
        const noise = (random() - 0.5) * (500 * weakness ** 2 + 3);
        const current = -search(depth - 1, -Infinity, -score + noise) + noise;
        game.undo();
        if (current > score) {
          score = current;
          candidate = m;
        }
      }
      best = candidate;
    } catch (e) {
      if (e !== timeout) throw e;
      break;
    }
  }
  return { from: best.from, to: best.to, promotion: best.promotion };
}
