import type { FriendAction } from "./friends";
import type { Peer, DataConnection } from "peerjs";
import { type Move, type Square } from "chess.js";
import { type Input } from "./session";

export interface RoomState {
  code: string;
  status: "connecting" | "waiting" | "connected" | "closed";
  error?: string;
  offered?: boolean;
  requested?: boolean;
}

type Callbacks = {
  update: (state: RoomState) => void;
  start: () => void;
  action: (revision: number, action: unknown) => boolean;
  receive: (revision: number, fen: string, input: Input) => boolean;
  finished: () => boolean;
  rematch: () => void;
};

const prefix = "pawnattack-v2-";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const validCode = (code: string) => /^[A-HJ-NP-Z2-9]{6}$/.test(code);

export function newCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => alphabet[n % 32]).join("");
}

export function inviteLink(code: string) {
  const link = new URL(location.pathname, location.origin);
  link.searchParams.set("room", code);
  return link.href;
}

export class Room {
  private peer?: Peer;
  private channel?: DataConnection;
  private state: RoomState;
  private closed = false;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(
    code: string,
    private cb: Callbacks,
    private host: boolean,
  ) {
    this.state = { code, status: "connecting" };
    cb.update(this.state);
    this.deadline();
    void this.connect();
  }

  private set(patch: Partial<RoomState>) {
    this.state = { ...this.state, ...patch };
    this.cb.update(this.state);
  }

  private deadline() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.fail("Connection timed out. Check the code and try again."), 20000);
  }

  private async connect() {
    try {
      const { Peer } = await import("peerjs");
      if (this.closed) return;
      const id = prefix + this.state.code;
      const peer = (this.peer = this.host ? new Peer(id) : new Peer());
      peer.on("open", () => {
        if (this.closed || this.channel) return;
        if (this.host) {
          clearTimeout(this.timer);
          this.set({ status: "waiting" });
        } else this.bind(peer.connect(id, { reliable: true, serialization: "json" }));
      });
      peer.on("connection", (c) => {
        if (this.closed || !this.host || this.channel) {
          c.on("open", () => c.close());
          return;
        }
        this.deadline();
        this.bind(c);
      });
      peer.on("error", (e) => {
        if (this.channel?.open && (e.type === "network" || e.type === "disconnected")) return;
        this.fail(
          e.type === "peer-unavailable"
            ? "Room unavailable. Check the code or ask the host to reopen it."
            : e.type === "unavailable-id"
              ? "Room code in use. Create another room."
              : "Cannot connect to PeerJS. Check your network and retry.",
        );
      });
      peer.on("disconnected", () => {
        if (!this.channel?.open) this.fail("Signalling disconnected. Please try again.");
      });
    } catch {
      this.fail("WebRTC is unavailable in this browser or network.");
    }
  }

  private bind(c: DataConnection) {
    this.channel = c;
    c.on("open", () => {
      if (this.host) this.send({ type: "lobby" });
    });
    c.on("data", (data) => {
      if (this.closed) return;
      try {
        if (!this.handle(data)) this.fail("Room out of sync. Open a new room to continue.");
      } catch {
        this.fail("Invalid room message. Connection closed.");
      }
    });
    c.on("close", () => this.fail("Your friend left the room."));
    c.on("error", () => this.fail("Connection lost. Open a new room to continue."));
  }

  private handle(data: unknown) {
    if (!data || typeof data !== "object") return false;
    const msg = data as Record<string, unknown>;
    if (this.state.status !== "connected") {
      if (this.host ? msg.type !== "ready" : msg.type !== "lobby") return false;
      if (!this.host) this.send({ type: "ready" });
      if (this.closed) return false;
      this.cb.start();
      clearTimeout(this.timer);
      if (!this.closed) this.set({ status: "connected" });
      return true;
    }
    if (msg.type === "control" && typeof msg.revision === "number") {
      return this.cb.action(msg.revision, msg.action);
    }
    if (
      msg.type === "move" &&
      typeof msg.revision === "number" &&
      typeof msg.before === "string" &&
      typeof msg.lan === "string" &&
      /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(msg.lan)
    ) {
      return this.cb.receive(msg.revision, msg.before, {
        from: msg.lan.slice(0, 2) as Square,
        to: msg.lan.slice(2, 4) as Square,
        promotion: msg.lan[4],
      });
    }
    if (msg.type === "again" && this.cb.finished()) {
      this.set({ offered: true });
      this.tryRematch();
      return true;
    }
    return false;
  }

  action = (revision: number, action: FriendAction) => this.send({ type: "control", revision, action });
  move = (revision: number, m: Move) => this.send({ type: "move", revision, before: m.before, lan: m.lan });

  requestRematch = () => {
    if (this.state.requested || !this.cb.finished() || this.closed) return;
    this.send({ type: "again" });
    this.set({ requested: true });
    this.tryRematch();
  };

  private tryRematch() {
    if (!this.state.requested || !this.state.offered) return;
    this.set({ requested: false, offered: false });
    this.cb.rematch();
  }

  private send(packet: object) {
    try {
      if (!this.channel?.open) throw new Error();
      void Promise.resolve(this.channel.send(packet)).catch(() =>
        this.fail("Message failed. Please reconnect."),
      );
    } catch {
      this.fail("Room disconnected.");
    }
  }

  private fail(error: string) {
    if (this.closed) return;
    this.destroy();
    this.set({ status: "closed", error });
  }

  destroy() {
    this.closed = true;
    clearTimeout(this.timer);
    this.channel?.close();
    this.peer?.destroy();
  }
}
