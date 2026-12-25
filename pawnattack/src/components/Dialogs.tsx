import { useState } from "react";
import type { Color } from "chess.js";
import {
  ArrowRight,
  ArrowLeftRight,
  Brain,
  GraduationCap,
  Swords,
  BookOpen,
  Check,
  ChevronRight,
  Globe2,
  Search,
  Users,
} from "lucide-react";
import { lines, type Line } from "../data/openings";
import { colorName, emptyProgress, other, type Side, type Position } from "../lib/session";
import type { FriendAction, FriendView } from "../lib/friends";
import { inviteLink, validCode, type RoomState } from "../lib/room";
import type { Settings } from "../lib/storage";
import { CopyButton, SidePicker, Toggle } from "./Controls";

export function Library({
  settings,
  select,
  view,
}: {
  settings: Settings;
  select: (line: Line, side: Side) => void;
  view: "openings" | "variation" | "progress";
}) {
  const [query, change] = useState("");
  const [side, setSide] = useState(settings.side);
  const current = lines.find((l) => l.id === settings.line)!;
  const stats = Object.values(settings.progress);
  const mastered = lines.filter((l) =>
    ["w", "b", "both"].some((s) => settings.progress[l.id + "." + s]?.mastery),
  ).length;
  const scope = view === "variation" ? lines.filter((l) => l.opening === current.opening) : lines;
  const found = scope.filter((l) =>
    (l.opening + " " + l.variation).toLowerCase().includes(query.toLowerCase().trim()),
  );
  return (
    <>
      {view === "progress" && (
        <>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="stat">
              <strong>
                {mastered} / {lines.length}
              </strong>
              Lines mastered
            </div>
            <div className="stat">
              <strong>{stats.reduce((sum, p) => sum + p.mastery, 0)}</strong>Clean recalls
            </div>
          </div>
          <p className="sub mb-3">Review progress for each practice side. Select a line to train it.</p>
          <SidePicker value={side} set={setSide} />
        </>
      )}
      {view === "openings" && (
        <label className="field flex items-center gap-2">
          <Search size={18} />
          <input
            className="w-full outline-none"
            placeholder="Search openings and variations"
            aria-label="Search openings"
            value={query}
            onChange={(e) => change(e.target.value)}
          />
        </label>
      )}
      <div className="library">
        {!found.length && <p className="sub py-6">No matching openings.</p>}
        {(["w", "b"] as const).map((group) => {
          const data = found.filter((l) => l.side === group);
          if (!data.length) return null;
          return (
            <div key={group}>
              {view !== "variation" && (
                <h3 className="eyebrow">{group === "w" ? "White Openings" : "Black Defenses"}</h3>
              )}
              {data.map((l) => {
                const choice = view === "progress" || view === "variation" ? side : l.side;
                const p = settings.progress[l.id + "." + choice] ?? emptyProgress;
                const active = l.id === current.id && (view !== "progress" || side === settings.side);
                return (
                  <button
                    key={l.id}
                    className={"line-item" + (active ? " current" : "")}
                    onClick={() => select(l, choice)}
                  >
                    <div>
                      {view !== "variation" && <strong>{l.opening}</strong>}
                      {l.variation}
                      {view === "variation" && <span className="block sub">8 moves</span>}
                    </div>
                    {view === "progress" ? (
                      <small>
                        {p.guided}/2 guided
                        <br />
                        {p.mastery} mastered
                      </small>
                    ) : active ? (
                      <Check size={18} />
                    ) : (
                      <ChevronRight size={17} />
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </>
  );
}

export function PlayDialog({
  fen,
  initialSide,
  start,
  settings,
  patch,
}: {
  fen: string;
  initialSide: Color;
  start: (side: Color) => void;
  settings: Settings;
  patch: (changes: Partial<Settings>) => void;
}) {
  const [side, setSide] = useState(initialSide);
  return (
    <div className="space-y-5">
      <p className="sub">
        Play against the bot from this position. {colorName(fen.split(" ")[1] as Color)} to move.
      </p>
      <div>
        <div className="label">Play as</div>
        <SidePicker
          value={side}
          set={(s) => {
            if (s !== "both") setSide(s);
          }}
          both={false}
        />
      </div>
      <label className="block">
        <span className="label block">Bot rating</span>
        <select
          className="field"
          value={settings.elo}
          onChange={(e) => patch({ elo: Number(e.target.value) })}
        >
          {Array.from({ length: 17 }, (_, i) => 400 + i * 100).map((v) => (
            <option key={v} value={v}>
              {v} Elo
            </option>
          ))}
        </select>
      </label>
      <button className="primary w-full" onClick={() => start(side)}>
        Start game <ArrowRight size={18} />
      </button>
    </div>
  );
}

export function FriendLobby({
  local,
  online,
  room,
  leave,
}: {
  local: () => void;
  online: (code?: string) => void;
  room?: RoomState;
  leave: () => void;
}) {
  const [code, setCode] = useState("");
  if (room)
    return (
      <div className="space-y-4">
        <h3 className="font-semibold">
          {room.error || (room.status === "waiting" ? "Waiting for a friend" : "Connecting…")}
        </h3>
        {room.status === "waiting" && (
          <>
            <p className="sub">
              Share the code or invite link. Keep this window open while your friend joins.
            </p>
            <div className="field between">
              <b className="text-xl tracking-widest">{room.code}</b>
              <CopyButton label="Copy room code" getText={() => room.code} />
            </div>
            <div className="field between gap-3">
              <span className="truncate text-sm">{inviteLink(room.code)}</span>
              <CopyButton label="Copy invite link" getText={() => inviteLink(room.code)} />
            </div>
          </>
        )}
        <button className="secondary w-full" onClick={leave}>
          {room.error ? "Try again" : "Cancel connection"}
        </button>
      </div>
    );

  return (
    <div className="space-y-4">
      <p className="sub">Connect first, then choose an opening and practise two guided rounds together.</p>
      <button className="friend-option" onClick={local}>
        <Users />
        <span>
          Local Pass-and-Play<small>Share one board on this device</small>
        </span>
        <ChevronRight />
      </button>
      <button className="friend-option" onClick={() => online()}>
        <Globe2 />
        <span>
          Create room<small>Invite a friend to play online</small>
        </span>
        <ChevronRight />
      </button>
      <form
        className="border-t border-white/10 pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (validCode(code)) online(code);
        }}
      >
        <label className="label block" htmlFor="code">
          Or join a friend
        </label>
        <div className="flex gap-2">
          <input
            id="code"
            className="field min-w-0 flex-1"
            placeholder="Room code"
            value={code}
            onChange={(e) =>
              setCode(
                e.target.value
                  .toUpperCase()
                  .replace(/[^A-Z0-9]/g, "")
                  .slice(0, 6),
              )
            }
          />
          <button className="secondary" disabled={!validCode(code)}>
            Join room
          </button>
        </div>
      </form>
    </div>
  );
}

type SharedProps = {
  view: FriendView;
  choose: (action: FriendAction) => void;
  flip: boolean;
  toggle: () => void;
};

export function FriendPicker({ view, choose, flip, toggle, code }: SharedProps & { code?: string }) {
  const local = view.role === "local";
  const mine = view.role === "guest" ? other(view.host) : view.host;
  return (
    <div className="space-y-5">
      <div className="friend-status">{local ? "Local Pass-and-Play" : "Connected · Room " + code}</div>
      <label className="block">
        <span className="label block">Opening variation</span>
        <select
          value={view.line.id}
          className="field"
          onChange={(e) => choose({ type: "line", id: e.target.value })}
        >
          {(["w", "b"] as const).map((side) => (
            <optgroup key={side} label={side === "w" ? "White Openings" : "Black Defenses"}>
              {lines
                .filter((l) => l.side === side)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.opening} · {l.variation}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <div>
        <div className="between mb-3">
          <span>{local ? "Player 1 plays" : "You play"}</span>
          <button className="swap" onClick={() => choose({ type: "color", host: other(view.host) })}>
            <ArrowLeftRight size={16} />
            Swap Colors
          </button>
        </div>
        <SidePicker
          value={mine}
          both={false}
          set={(color) => {
            if (color !== "both")
              choose({ type: "color", host: view.role === "guest" ? other(color) : color });
          }}
        />
        <p className="sub mt-2">
          {local ? "Player 2" : "Your friend"} plays {colorName(other(mine))}.
        </p>
        {local && <Toggle label="Auto-flip board" value={flip} toggle={toggle} />}
      </div>
      <button className="primary w-full" onClick={() => choose({ type: "start" })}>
        Start Guided Rounds <ArrowRight size={18} />
      </button>
    </div>
  );
}

export function FriendPanel({
  view,
  choose,
  flip,
  toggle,
  s,
  error,
  reviewing,
}: SharedProps & {
  s: Position;
  error: boolean;
  reviewing: boolean;
}) {
  const local = view.role === "local";
  const memory = view.stage === "memory";
  const deciding = view.stage === "decision";
  const name = local
    ? s.turn === view.host
      ? "Player 1"
      : "Player 2"
    : s.own
      ? "Your turn"
      : "Friend’s turn";
  return (
    <section className="panel training game-panel friend-panel">
      <div className="between mode">
        <h2>
          {memory ? <Brain /> : <GraduationCap />}
          {memory ? "Memory Mode" : "Guided " + view.guided + "/2"}
        </h2>
        <span className="runs">{local ? "Local" : "Online"}</span>
      </div>
      <div className="progress-bars">
        {[0, 1].map((i) => (
          <i key={i} className={view.guided > i ? "filled" : ""} />
        ))}
      </div>
      {deciding ? (
        <div className="space-y-3">
          <h3 className="font-semibold text-lg">Opening complete</h3>
          <p className="sub">Choose what to do next for both players.</p>
          <button className="primary w-full" onClick={() => choose({ type: "live" })}>
            <Swords size={18} />
            Play On
          </button>
          <button className="secondary w-full" onClick={() => choose({ type: "memory" })}>
            <Brain size={18} />
            Practice from Memory
          </button>
          <button className="secondary w-full" onClick={() => choose({ type: "change" })}>
            <BookOpen size={18} />
            Change Opening
          </button>
        </div>
      ) : (
        <>
          <div className="between sub">
            <span>
              {local ? "Player 1" : "You"} · {colorName(view.role === "guest" ? other(view.host) : view.host)}
            </span>
            <span>
              {local ? "Player 2" : "Friend"} ·{" "}
              {colorName(view.role === "guest" ? view.host : other(view.host))}
            </span>
          </div>
          <div className={"cue" + (error ? " wrong" : "")} aria-live="polite">
            <div className="eyebrow">
              {name} · {colorName(s.turn)}
            </div>
            <h3>
              {reviewing ? (
                "Reviewing moves"
              ) : error ? (
                "Try again"
              ) : s.hint ? (
                <>
                  Play <strong>{s.hint.san}</strong>
                </>
              ) : s.queue ? (
                "Premove queued"
              ) : s.own ? (
                "Recall the move"
              ) : (
                "Waiting for friend"
              )}
            </h3>
            <p>
              {reviewing
                ? "Return to the latest move to play."
                : error
                  ? "That’s not the book move."
                  : s.hint
                    ? "Move from " + s.hint.from + " to " + s.hint.to + "."
                    : s.queue
                      ? "Right-click to cancel."
                      : memory
                        ? "Follow the opening without hints."
                        : "Your hint appears on your turn."}
            </p>
          </div>
          {local && <Toggle label="Auto-flip board" value={flip} toggle={toggle} />}
        </>
      )}
    </section>
  );
}
