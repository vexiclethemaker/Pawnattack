import { Chess, type Square } from "chess.js";
import type { Input } from "./session";

const base = "https://unpkg.com/stockfish@18.0.8/bin/stockfish-18-lite-single";
export type EngineLabel = "Loading engine" | "Stockfish 18" | "Local minimax";

export class Engine {
  private worker?: Worker;
  private local?: Worker;
  private url?: string;
  private timer?: ReturnType<typeof setTimeout>;
  private pending?: { fen: string; resolve: (move: Input) => void };
  private ready = false;
  private failed = false;
  private stopped = false;
  private generation = 0;
  private abort = new AbortController();

  constructor(
    private elo: number,
    private label: (status: EngineLabel) => void,
  ) {
    label("Loading engine");
    this.timer = setTimeout(() => this.fallback(), 6500);
    void this.load();
  }

  private async load() {
    try {
      const file = await fetch(base + ".js", { signal: this.abort.signal });
      if (!file.ok) throw new Error("Engine unavailable");
      const source = await file.text();
      if (this.stopped || this.failed) return;
      // Stockfish.js reads the absolute WASM location from the worker's URL fragment.
      this.url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      const worker = new Worker(this.url + "#" + encodeURIComponent(base + ".wasm"));
      this.worker = worker;
      worker.onerror = (e) => {
        e.preventDefault();
        this.fallback();
      };
      worker.onmessage = ({ data }) => {
        if (this.stopped || this.failed || typeof data !== "string") return;
        if (data.trim() === "uciok") {
          if (this.elo >= 1320) {
            worker.postMessage("setoption name UCI_LimitStrength value true");
            worker.postMessage("setoption name UCI_Elo value " + this.elo);
          } else {
            worker.postMessage("setoption name Skill Level value " + Math.floor((this.elo - 400) / 180));
          }
          worker.postMessage("isready");
        } else if (data.trim() === "readyok") {
          clearTimeout(this.timer);
          this.ready = true;
          this.label("Stockfish 18");
          this.search();
        } else if (data.startsWith("bestmove ") && this.pending) {
          const move = data.split(" ")[1];
          this.finish({
            from: move.slice(0, 2) as Square,
            to: move.slice(2, 4) as Square,
            promotion: move[4],
          });
        }
      };
      worker.postMessage("uci");
    } catch {
      this.fallback();
    }
  }

  choose(fen: string) {
    return new Promise<Input>((resolve) => {
      this.pending = { fen, resolve };
      if (this.failed) this.localSearch();
      else if (this.ready) this.search();
    });
  }

  private search() {
    if (!this.pending || !this.worker || this.stopped) return;
    this.timer = setTimeout(() => this.fallback(), 4000);
    this.worker.postMessage("position fen " + this.pending.fen);
    const depth = this.elo < 1320 ? Math.floor(2 + (this.elo - 400) / 170) : Math.floor(this.elo / 135);
    this.worker.postMessage("go depth " + depth + " movetime 850");
  }

  private finish(input: Input) {
    if (!this.pending || this.stopped) return;
    clearTimeout(this.timer);
    const { fen, resolve } = this.pending;
    const moves = new Chess(fen).moves({ verbose: true });
    const valid = moves.find(
      (m) => m.from === input?.from && m.to === input?.to && m.promotion === input?.promotion,
    );
    if (!valid && !this.failed) return this.fallback();
    const mistake = !this.failed && Math.random() < 0.6 * (Math.max(0, 1400 - this.elo) / 1000) ** 1.55;
    this.pending = undefined;
    resolve(mistake || !valid ? moves[Math.floor(Math.random() * moves.length)] : valid);
  }

  private fallback() {
    if (this.stopped || this.failed) return;
    clearTimeout(this.timer);
    this.failed = true;
    this.abort.abort();
    this.worker?.terminate();
    this.label("Local minimax");
    if (this.pending) this.localSearch();
  }

  private localSearch() {
    if (!this.pending) return;
    const { fen } = this.pending;
    const id = ++this.generation;
    const inline = async () => {
      if (this.stopped || !this.pending || id !== this.generation) return;
      this.local?.terminate();
      this.local = undefined;
      clearTimeout(this.timer);
      const { minimax } = await import("./minimax");
      if (this.stopped || id !== this.generation) return;
      const move = minimax(fen, this.elo);
      if (move) this.finish(move);
    };
    try {
      const worker = (this.local ??= new Worker(new URL("./fallback.worker.ts", import.meta.url)));
      worker.onerror = (e) => {
        e.preventDefault();
        void inline();
      };
      worker.onmessage = (e) => this.finish(e.data);
      this.timer = setTimeout(inline, 3000);
      worker.postMessage({ fen, elo: this.elo });
    } catch {
      void inline();
    }
  }

  destroy() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.abort.abort();
    this.worker?.terminate();
    this.local?.terminate();
    if (this.url) URL.revokeObjectURL(this.url);
    this.pending = undefined;
  }
}
