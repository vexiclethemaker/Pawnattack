import { Chess, type Color, type Move, type Square } from "chess.js";
import type { Line } from "../data/openings";
import type { Cue } from "./sounds";

export type Side = Color | "both";
export type Input = { from: Square; to: Square; promotion?: string };
export type Kind = "trainer" | "bot" | "local" | "online";
export type Progress = { guided: number; mastery: number; skipped: boolean };
export const emptyProgress: Progress = { guided: 0, mastery: 0, skipped: false };
export const other = (side: Color) => (side === "w" ? "b" : "w");
export const colorName = (side: Color) => (side === "w" ? "White" : "Black");
export const isMemory = (p: Progress) => p.skipped || p.guided >= 2;

export function result(game: Chess) {
  if (game.isCheckmate()) return "Checkmate · " + colorName(other(game.turn())) + " wins";
  if (game.isStalemate()) return "Stalemate";
  if (game.isInsufficientMaterial()) return "Draw · Insufficient material";
  if (game.isThreefoldRepetition()) return "Draw · Threefold repetition";
  if (game.isDrawByFiftyMoves()) return "Draw · Fifty-move rule";
  return game.isDraw() ? "Draw" : "";
}

interface Options {
  kind: Kind;
  line: Line;
  side: Side;
  fen?: string;
  drill?: "guided" | "memory";
  progress?: Progress;
  onProgress?: (progress: Progress) => void;
  onSound?: (cue: Cue) => void;
  onMove?: (move: Move) => void;
}

function legalMove(game: Chess, input: Input) {
  return game
    .moves({ square: input.from, verbose: true })
    .find((m) => m.to === input.to && m.promotion === input.promotion);
}

// All turn decisions and premove dispatch run synchronously, including remote replies.
export class Session {
  readonly kind: Kind;
  readonly side: Side;
  readonly line: Line;
  readonly start: string;
  private game: Chess;
  private progress: Progress;
  private clean = true;
  private hintAt = -1;
  private error = 0;
  private attempt = 0;
  private queue?: Input;
  private completion = "";
  private listeners = new Set<() => void>();
  private snapshot: ReturnType<Session["read"]>;

  constructor(private options: Options) {
    this.kind = options.kind;
    this.side = options.side;
    this.line = options.line;
    this.game = new Chess(options.fen);
    this.start = this.game.fen();
    this.progress = options.progress ?? emptyProgress;
    this.snapshot = this.read();
  }

  private read() {
    const game = this.game;
    const moves = game.history({ verbose: true });
    const turn = game.turn();
    const memory = this.options.drill === "memory" || isMemory(this.progress);
    const own = this.side === "both" || this.side === turn;
    const trainer = this.kind === "trainer" || !!this.options.drill;
    const over = result(game);
    const done = Boolean(over || this.completion);
    const show = trainer && !done && own && (!memory || this.hintAt === moves.length);
    const hint = show
      ? game.moves({ verbose: true }).find((m) => m.san === this.line.moves[moves.length])
      : undefined;
    return {
      fen: game.fen(),
      moves,
      turn,
      over,
      own,
      done,
      memory,
      hint,
      attempt: this.attempt,
      progress: this.progress,
      queue: this.queue,
      completion: this.completion,
      hintUsed: this.hintAt !== -1,
      clean: this.clean,
      error: this.error,
      inCheck: game.inCheck(),
      canQueue: !done && !own && (!trainer || memory),
    };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  get = () => this.snapshot;
  pgn = () => this.game.pgn();
  private emit() {
    this.snapshot = this.read();
    this.listeners.forEach((fn) => fn());
  }
  private save(p: Progress) {
    this.progress = p;
    this.options.onProgress?.(p);
  }

  reset = () => {
    this.attempt++;
    this.game = new Chess(this.start);
    this.queue = undefined;
    this.clean = true;
    this.hintAt = -1;
    this.error = 0;
    this.completion = "";
    this.emit();
  };
  skip = () => {
    this.save({ ...this.progress, skipped: true });
    this.reset();
  };
  guided = () => {
    this.save({ ...this.progress, skipped: false, guided: 0 });
    this.reset();
  };
  hint = () => {
    const s = this.snapshot;
    if (this.kind !== "trainer" || s.done || !s.memory || s.hintUsed || !s.own) return;
    this.hintAt = s.moves.length;
    this.clean = false;
    this.emit();
  };
  cancel = () => {
    if (!this.queue) return;
    this.queue = undefined;
    this.emit();
  };
  private reject() {
    if (this.kind === "trainer") this.clean = false;
    this.error++;
    this.options.onSound?.("error");
    this.emit();
    return false;
  }

  play = (input: Input) => {
    const s = this.snapshot;
    if (s.done || input.from === input.to) return false;
    if (!s.own) {
      if (!s.canQueue || this.game.get(input.from)?.color !== this.side) return false;
      this.queue = input;
      this.emit();
      return true;
    }
    const move = legalMove(this.game, input);
    if (
      !move ||
      ((this.kind === "trainer" || this.options.drill) && move.san !== this.line.moves[s.moves.length])
    ) {
      return this.reject();
    }
    this.commit(move, true);
    return true;
  };

  // A delayed worker or network message may only advance its original position.
  reply = (fen: string, input?: Input) => {
    const s = this.snapshot;
    if (s.done || s.own || s.fen !== fen) return false;
    const move =
      this.kind === "trainer"
        ? this.game.moves({ verbose: true }).find((m) => m.san === this.line.moves[s.moves.length])
        : input && legalMove(this.game, input);
    if (!move || (this.options.drill && move.san !== this.line.moves[s.moves.length])) return false;
    const queued = this.queue;
    this.queue = undefined;
    this.commit(move, false);
    if (queued && !this.snapshot.done && legalMove(this.game, queued)) this.play(queued);
    return true;
  };

  private commit(move: Move, local: boolean) {
    const played = this.game.move(move);
    this.options.onSound?.(this.game.inCheck() ? "check" : played.captured ? "capture" : "move");
    const endOfLine = this.snapshot.moves.length + 1 === this.line.moves.length;
    if (this.options.drill && endOfLine) this.completion = "Round complete";
    if (this.kind === "trainer" && endOfLine) {
      const p = this.progress;
      if (!this.clean) {
        this.completion = "Practice complete";
      } else if (isMemory(p)) {
        this.save({ ...p, mastery: p.mastery + 1 });
        this.completion = "Line mastered";
      } else {
        this.save({ ...p, guided: p.guided + 1 });
        this.completion = this.progress.guided === 2 ? "Memory unlocked" : "Guided run complete";
      }
    }
    if (this.game.isGameOver()) {
      this.game.setHeader(
        "Result",
        this.game.isCheckmate() ? (this.game.turn() === "w" ? "0-1" : "1-0") : "1/2-1/2",
      );
    }
    if (local) this.options.onMove?.(played);
    this.emit();
  }
}
export type Position = ReturnType<Session["get"]>;
