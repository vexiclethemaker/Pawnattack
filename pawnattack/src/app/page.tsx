"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Chess, type Color } from "chess.js";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Bot,
  RotateCcw,
  ChevronDown,
  Expand,
  GitBranch,
  Globe2,
  Minimize,
  Trophy,
  Users,
} from "lucide-react";
import { Board } from "@/components/Board";
import {
  CopyButton,
  Header,
  HistoryPanel,
  IconButton,
  Modal,
  PlayButton,
  Toggle,
  TrainingPanel,
  type ModalName,
} from "@/components/Controls";
import { FriendMatch, type FriendView } from "@/lib/friends";
import { Library, PlayDialog, FriendLobby, FriendPicker, FriendPanel } from "@/components/Dialogs";
import { lines, type Line } from "@/data/openings";
import { Session, colorName, other, type Side, type Position } from "@/lib/session";
import { defaults, load, save, type Settings } from "@/lib/storage";
import { Engine, type EngineLabel } from "@/lib/engine";
import { Room, newCode, validCode, type RoomState } from "@/lib/room";
import { sound, unlock, type Cue } from "@/lib/sounds";

function useEngine(session: Session, s: Position, rating: number) {
  const [label, setLabel] = useState<EngineLabel>("Loading engine");
  const engine = useRef<Engine | null>(null);
  useEffect(() => {
    if (session.kind !== "bot") return;
    const worker = (engine.current = new Engine(rating, setLabel));
    return () => {
      worker.destroy();
      engine.current = null;
    };
  }, [session, rating]);
  useEffect(() => {
    if (s.own || s.done || !engine.current) return;
    let cancelled = false;
    const bot = engine.current;
    const timer = setTimeout(async () => {
      const move = await bot.choose(s.fen);
      if (!cancelled) session.reply(s.fen, move);
    }, 380);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [session, s.own, s.done, s.fen]);
  return label;
}

export default function Page() {
  const settingsRef = useRef(defaults);
  const [settings, setSettings] = useState(defaults);
  const [persistent, setPersistent] = useState(true);
  const [ready, setReady] = useState(false);
  const [modal, show] = useState<ModalName>(null);
  const [focus, focusBoard] = useState(false);
  const [flipped, flip] = useState(false);
  const [review, setReview] = useState<number | null>(null);
  const [errorAt, setErrorAt] = useState("");
  const room = useRef<Room | null>(null);
  const match = useRef<FriendMatch | null>(null);
  const [friend, setFriend] = useState<FriendView | null>(null);
  const [roomState, updateRoom] = useState<RoomState>();
  const [live, setLive] = useState<Session | null>(null);
  const [trainer, setTrainer] = useState(() => new Session({ line: lines[0], kind: "trainer", side: "w" }));
  const session = live ?? trainer;
  const s = useSyncExternalStore(session.subscribe, session.get, session.get);
  const { line, kind, side } = session;
  const engine = useEngine(session, s, settings.elo);
  const error = s.error > 0 && errorAt === s.fen;

  const patch = useCallback((next: Partial<Settings>) => {
    const changed = { ...settingsRef.current, ...next };
    settingsRef.current = changed;
    setSettings(changed);
    setPersistent(save(changed));
  }, []);
  const cue = useCallback((type: Cue) => {
    if (!settingsRef.current.muted) sound(type);
  }, []);
  const makeTrainer = useCallback(
    (line: Line, side: Side) => {
      const key = line.id + "." + side;
      return new Session({
        kind: "trainer",
        line,
        side,
        progress: settingsRef.current.progress[key],
        onSound: cue,
        onProgress: (p) => patch({ progress: { ...settingsRef.current.progress, [key]: p } }),
      });
    },
    [cue, patch],
  );

  const beginFriends = useCallback(
    (role: FriendView["role"]) => {
      match.current = new FriendMatch(role, {
        sound: cue,
        update(view) {
          setFriend(view);
          setLive(view.session);
          setReview(null);
          flip(false);
          focusBoard(false);
          show(view.stage === "picker" ? "picker" : null);
        },
        action: (revision, action) => room.current?.action(revision, action),
        move: (revision, move) => room.current?.move(revision, move),
      });
    },
    [cue],
  );

  const connect = useCallback(
    (code?: string) => {
      room.current?.destroy();
      room.current = new Room(
        code ?? newCode(),
        {
          update(state) {
            updateRoom(state);
            if (state.status === "closed") {
              focusBoard(false);
              if (match.current?.view.stage === "picker") {
                match.current = null;
                setFriend(null);
                show("friends");
              }
            }
          },
          start: () => beginFriends(code ? "guest" : "host"),
          receive: (revision, fen, input) => match.current?.receiveMove(revision, fen, input) ?? false,
          action: (revision, action) => match.current?.receiveAction(revision, action) ?? false,
          finished: () => !!match.current?.view.session?.get().over,
          rematch: () => {
            setReview(null);
            match.current?.view.session?.reset();
          },
        },
        !code,
      );
    },
    [beginFriends],
  );

  useEffect(() => {
    if (friend?.stage === "decision" && window.matchMedia("(max-width:965px)").matches) {
      document.querySelector(".friend-panel")?.scrollIntoView({ block: "center" });
    } else if (friend && friend.stage !== "picker") {
      document.querySelector(".board-column")?.scrollIntoView({ block: "nearest" });
    }
  }, [friend?.stage]);

  useEffect(() => {
    const saved = load();
    settingsRef.current = saved;
    setSettings(saved);
    setTrainer(
      makeTrainer(
        lines.find((l) => l.id === saved.line)!,
        saved.side,
      ),
    );
    setReady(true);
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    const code = new URL(location.href).searchParams.get("room")?.toUpperCase();
    if (code && validCode(code)) {
      show("friends");
      connect(code);
    }
    return () => {
      room.current?.destroy();
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, [connect, makeTrainer]);

  const index = Math.min(review ?? s.moves.length, s.moves.length);
  const reviewing = index < s.moves.length;
  const fen = reviewing ? (s.moves[index]?.before ?? session.start) : s.fen;
  const visible = reviewing
    ? {
        ...s,
        moves: s.moves.slice(0, index),
        fen,
        hint: undefined,
        queue: undefined,
        inCheck: new Chess(fen).inCheck(),
        turn: fen.split(" ")[1] as Color,
        error: 0,
      }
    : s;
  const homeSide =
    side === "both" ? (kind === "local" && settings.flipLocal ? visible.turn : (friend?.host ?? "w")) : side;
  const orientation = flipped ? other(homeSide) : homeSide;
  const disconnected = kind === "online" && roomState?.status !== "connected";
  const panelKey = (friend?.revision ?? 0) + session.kind + line.id + side + s.attempt;

  useEffect(() => {
    if (!s.error) {
      setErrorAt("");
      return;
    }
    setErrorAt(session.get().fen);
    const timer = setTimeout(() => setErrorAt(""), 900);
    return () => clearTimeout(timer);
  }, [s.error, session]);
  useEffect(() => {
    setReview(null);
  }, [s.fen, session]);
  useEffect(() => {
    if (!ready || live || modal || reviewing || s.own || s.done) return;
    const timer = setTimeout(() => trainer.reply(s.fen), 300);
    return () => clearTimeout(timer);
  }, [trainer, live, ready, modal, reviewing, s.own, s.done, s.fen]);
  useEffect(() => {
    if (live || modal || reviewing || s.completion !== "Memory unlocked") return;
    const timer = setTimeout(trainer.reset, 4500);
    return () => clearTimeout(timer);
  }, [live, modal, reviewing, s.completion, trainer]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !modal) {
        focusBoard(false);
        session.cancel();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session, modal]);

  function leaveRoom() {
    room.current?.destroy();
    room.current = null;
    match.current = null;
    setFriend(null);
    updateRoom(undefined);
    if (location.search.includes("room=")) history.replaceState(null, "", location.pathname);
  }
  function close() {
    if (modal === "picker" && !window.confirm("Leave this friend session?")) return;
    if (modal === "friends" || modal === "picker") leaveRoom();
    show(null);
  }
  function back() {
    leaveRoom();
    setLive(null);
    flip(false);
    setReview(null);
    show(null);
  }
  function choose(selected: Line, practice: Side) {
    if (
      live &&
      (!s.done || friend?.stage === "decision") &&
      !disconnected &&
      !window.confirm("Leave the current game and start training?")
    )
      return;
    back();
    patch({ side: practice, line: selected.id });
    setTrainer(makeTrainer(selected, practice));
  }
  function start(color: Color) {
    trainer.cancel();
    setLive(new Session({ kind: "bot", line, side: color, fen, onSound: cue }));
    flip(false);
    setReview(null);
    show(null);
  }
  function reviewAt(n: number) {
    session.cancel();
    setReview(n === s.moves.length ? null : n);
  }

  const friendProps =
    friend && match.current
      ? {
          view: friend,
          choose: match.current.choose,
          flip: settings.flipLocal,
          toggle: () => {
            flip(false);
            patch({ flipLocal: !settings.flipLocal });
          },
        }
      : null;
  const gameTitle = kind === "bot" ? "Vs. Bot" : kind === "online" ? "Online Room" : "Pass and Play";
  const LiveIcon = kind === "bot" ? Bot : kind === "online" ? Globe2 : Users;
  const titles = {
    openings: "Openings",
    progress: "Progress",
    variation: line.opening,
    settings: "Settings",
    play: "Play On",
    friends: "Play with a Friend",
    picker: "Choose your opening",
  };
  const turn = colorName(visible.turn);

  return (
    <div className={focus ? "focus-view" : ""}>
      {!focus && (
        <Header
          active={modal}
          muted={settings.muted}
          mute={() => patch({ muted: !settings.muted })}
          open={show}
          inGame={!!live}
          together={!!friend}
        />
      )}
      {!persistent && (
        <div className="warning">Storage unavailable. Progress will last for this tab only.</div>
      )}
      <main>
        <div className="board-column">
          <div className="between board-head">
            <div className="min-w-0">
              {live ? (
                <>
                  <h1 className="truncate">{friend ? line.opening : gameTitle}</h1>
                  <div className="variation">
                    <LiveIcon />
                    <span className="truncate">{friend ? line.variation : line.opening}</span>
                    {friend && (
                      <span className="shrink-0">
                        {kind === "online" ? "Room " + roomState?.code : "Local"}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <h1>
                    <button onClick={() => show("openings")}>
                      <span className="truncate">{line.opening}</span>
                      <ChevronDown />
                    </button>
                  </h1>
                  <div className="variation">
                    <button onClick={() => show("variation")}>
                      <GitBranch />
                      <span className="truncate">{line.variation}</span>
                      <ChevronDown />
                    </button>
                    <i />
                    <span className="shrink-0">{line.moves.length / 2} moves</span>
                  </div>
                </>
              )}
            </div>
            <div className="flex gap-2 shrink-0">
              <IconButton label="Flip board" icon={ArrowUpDown} onClick={() => flip((v) => !v)} />
              <IconButton
                label={focus ? "Exit focus view" : "Expand board"}
                icon={focus ? Minimize : Expand}
                onClick={() => focusBoard(!focus)}
              />
            </div>
          </div>
          <Board
            key={panelKey + orientation + (reviewing ? "review" : "")}
            position={visible}
            orientation={orientation}
            player={side === "both" ? s.turn : side}
            locked={!ready || reviewing || disconnected}
            targets={settings.targets}
            coords={settings.coords}
            play={session.play}
            cancel={session.cancel}
          />
          {reviewing && (
            <button className="review-note" onClick={() => reviewAt(s.moves.length)}>
              Reviewing move {index} · Return to latest <ArrowRight size={15} />
            </button>
          )}
          {focus && (
            <div className="between mt-3 text-sm">
              <span>{s.over || s.completion || (s.hint ? "Play " + s.hint.san : turn + " to move")}</span>
              {s.done && <button onClick={() => focusBoard(false)}>Show controls</button>}
            </div>
          )}
        </div>

        <aside>
          {friendProps && friendProps.view.stage !== "live" && live && !disconnected ? (
            <FriendPanel {...friendProps} s={s} error={error} reviewing={reviewing} />
          ) : live ? (
            <section className="panel training game-panel">
              <div className="between mode">
                <h2>
                  <LiveIcon />
                  {kind === "bot" ? settings.elo + " Elo" : gameTitle}
                </h2>
                {kind === "online" && <span className="sub">{roomState?.status}</span>}
                {kind === "bot" && <span className="sub">{engine}</span>}
              </div>
              {s.over ? (
                <div className="cue">
                  <div className="eyebrow flex items-center gap-2">
                    <Trophy size={16} />
                    Game over
                  </div>
                  <h3>{s.over}</h3>
                </div>
              ) : (
                <div className={"cue" + (error || disconnected ? " wrong" : "")} aria-live="polite">
                  <div className="eyebrow">
                    {side === "both" ? "Local game" : "Playing as " + colorName(side)}
                  </div>
                  <h3>{disconnected ? "Disconnected" : error ? "Illegal move" : turn + " to move"}</h3>
                  <p>
                    {roomState?.error ||
                      (reviewing
                        ? "Return to the latest move to play."
                        : s.queue
                          ? "Premove queued · Right-click to cancel"
                          : s.inCheck
                            ? "Check"
                            : s.own
                              ? "Make your move."
                              : "You can queue a premove.")}
                  </p>
                </div>
              )}
              {kind === "local" && (
                <Toggle
                  label="Auto-flip board"
                  value={settings.flipLocal}
                  toggle={() => {
                    flip(false);
                    patch({ flipLocal: !settings.flipLocal });
                  }}
                />
              )}
              {s.over && (
                <>
                  <button
                    className="primary w-full mt-4"
                    disabled={disconnected || roomState?.requested}
                    onClick={() => (kind === "online" ? room.current?.requestRematch() : live.reset())}
                  >
                    <RotateCcw size={18} />
                    {roomState?.requested
                      ? "Waiting for friend"
                      : roomState?.offered
                        ? "Accept rematch"
                        : "Rematch"}
                  </button>
                  {roomState?.error && <p className="sub mt-3">{roomState.error}</p>}
                </>
              )}
              <div className="between mt-3 sub">
                Copy FEN
                <CopyButton label="Copy FEN" getText={() => fen} />
              </div>
            </section>
          ) : (
            <TrainingPanel
              session={trainer}
              s={s}
              error={error}
              reviewing={reviewing}
              resume={() => reviewAt(s.moves.length)}
              setSide={(v) => {
                if (v !== side) choose(line, v);
              }}
            />
          )}
          <HistoryPanel session={session} s={s} index={index} review={reviewAt} />
          {live ? (
            <button className="secondary back" onClick={back}>
              <ArrowLeft size={18} />
              Back to Opening Trainer
            </button>
          ) : (
            <PlayButton open={() => show("play")} />
          )}
        </aside>
      </main>
      {modal && (
        <Modal key={modal} title={titles[modal]} close={close}>
          {(modal === "openings" || modal === "progress" || modal === "variation") && (
            <Library settings={settings} select={choose} view={modal} />
          )}
          {modal === "settings" && (
            <>
              <Toggle
                label="Sound effects"
                value={!settings.muted}
                toggle={() => patch({ muted: !settings.muted })}
              />
              <Toggle
                label="Board coordinates"
                value={settings.coords}
                toggle={() => patch({ coords: !settings.coords })}
              />
              <Toggle
                label="Show legal moves"
                value={settings.targets}
                toggle={() => patch({ targets: !settings.targets })}
              />
              <div className="between mt-3 sub">
                Current position
                <CopyButton label="Copy FEN" getText={() => fen} />
              </div>
              {!live && (
                <div className="mt-5 space-y-3">
                  <h3 className="font-semibold">How to train</h3>
                  <p className="sub">
                    Finish two guided runs without a mistake to unlock Memory. Recall the entire line without
                    mistakes or hints to earn a mastery. Progress is saved separately for each side.
                  </p>
                  <p className="sub">
                    In Memory and live games, move during the opponent’s turn to queue a premove. Right-click
                    or tap its source to cancel.
                  </p>
                  {s.memory && (
                    <button
                      className="secondary w-full"
                      onClick={() => {
                        trainer.guided();
                        setReview(null);
                        close();
                      }}
                    >
                      Restart Guided Mode
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          {modal === "friends" && (
            <FriendLobby
              local={() => beginFriends("local")}
              online={connect}
              room={roomState}
              leave={leaveRoom}
            />
          )}
          {modal === "picker" && friendProps && <FriendPicker {...friendProps} code={roomState?.code} />}
          {modal === "play" && (
            <PlayDialog
              fen={fen}
              initialSide={side === "both" ? visible.turn : side}
              start={start}
              settings={settings}
              patch={patch}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
