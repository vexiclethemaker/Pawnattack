import type { Color, Move } from "chess.js";
import { lines, type Line } from "../data/openings";
import { Session, other, type Input } from "./session";
import type { Cue } from "./sounds";

type Role = "host" | "guest" | "local";
type Stage = "picker" | "guided" | "decision" | "memory" | "live";
export type FriendAction =
  | { type: "line"; id: string }
  | { type: "color"; host: Color }
  | { type: "start" | "live" | "memory" | "change" };

export type FriendView = {
  role: Role;
  stage: Stage;
  line: Line;
  host: Color;
  guided: number;
  revision: number;
  session: Session | null;
};

type Events = {
  update: (view: FriendView) => void;
  sound: (cue: Cue) => void;
  action?: (revision: number, action: FriendAction) => void;
  move?: (revision: number, move: Move) => void;
};

// The host orders shared controls. Each peer independently checks every ply,
// so neither a stale picker command nor a delayed move can enter another run.
export class FriendMatch {
  view: FriendView;
  constructor(
    role: Role,
    private events: Events,
  ) {
    this.view = { role, stage: "picker", line: lines[0], host: "w", guided: 0, revision: 0, session: null };
    events.update(this.view);
  }

  private publish(changes: Partial<FriendView>) {
    this.view = { ...this.view, ...changes, revision: this.view.revision + 1 };
    this.events.update(this.view);
  }

  private begin(stage: "guided" | "memory" | "live", guided: number) {
    const { role, line, host, session: previous, revision } = this.view;
    const session = new Session({
      kind: role === "local" ? "local" : "online",
      side: role === "local" ? "both" : role === "host" ? host : other(host),
      line,
      fen: stage === "live" ? previous!.get().fen : undefined,
      drill: stage === "live" ? undefined : stage,
      onSound: this.events.sound,
      onMove: (move) => this.events.move?.(revision + 1, move),
    });
    if (stage !== "live") {
      const unsubscribe = session.subscribe(() => {
        if (!session.get().completion || session !== this.view.session) return;
        unsubscribe();
        if (stage === "guided" && guided === 0) this.begin("guided", 1);
        else this.publish({ stage: "decision", guided: 2 });
      });
    }
    this.publish({ stage, session, guided });
  }

  private apply(action: FriendAction): boolean {
    const { stage } = this.view;
    if (stage === "picker") {
      if (action.type === "line") {
        const line = lines.find((l) => l.id === action.id);
        if (!line) return false;
        this.publish({ line });
      } else if (action.type === "color" && (action.host === "w" || action.host === "b")) {
        this.publish({ host: action.host });
      } else if (action.type === "start") this.begin("guided", 0);
      else return false;
    } else if (stage === "decision") {
      if (action.type === "change") this.publish({ stage: "picker", session: null, guided: 0 });
      else if (action.type === "memory" || action.type === "live") this.begin(action.type, 2);
      else return false;
    } else return false;
    return true;
  }

  choose = (action: FriendAction) => {
    const { role, revision } = this.view;
    if (role === "guest" || this.apply(action)) this.events.action?.(revision, action);
  };

  receiveAction(revision: number, action: unknown) {
    if (!Number.isSafeInteger(revision) || !action || typeof action !== "object") return false;
    // Simultaneous choices resolve to the first one accepted by the host.
    if (revision < this.view.revision) return true;
    if (revision !== this.view.revision || !this.apply(action as FriendAction)) return false;
    if (this.view.role === "host") this.events.action?.(revision, action as FriendAction);
    return true;
  }

  receiveMove(revision: number, fen: string, input: Input) {
    return revision === this.view.revision && !!this.view.session?.reply(fen, input);
  }
}
