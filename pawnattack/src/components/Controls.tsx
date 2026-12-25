import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Color, Move } from "chess.js";
import {
  ArrowRight,
  BookOpen,
  Brain,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  Copy,
  GraduationCap,
  History,
  Lightbulb,
  RotateCcw,
  Settings2,
  Swords,
  Target,
  Users,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
} from "lucide-react";
import { Piece, names } from "./Piece";
import { colorName, type Position, type Session, type Side } from "../lib/session";

export type ModalName =
  "openings" | "progress" | "settings" | "play" | "friends" | "picker" | "variation" | null;
export function IconButton({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className="icon-btn"
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      disabled={disabled}
    >
      <Icon size={19} />
    </button>
  );
}

export function Header({
  muted,
  mute,
  open,
  active,
  inGame,
  together,
}: {
  muted: boolean;
  mute: () => void;
  open: (modal: ModalName) => void;
  active: ModalName;
  inGame: boolean;
  together: boolean;
}) {
  return (
    <header>
      <div className="header-inner">
        <div className="brand">
          <svg viewBox="0 0 42 42" aria-hidden="true">
            <path
              fill="currentColor"
              d="M7 39v-5h28v5zm1-8c0-6 7-6 8-14h-3a2 2 0 0 1 0-4h3a7 7 0 1 1 10 0h3a2 2 0 0 1 0 4h-3c1 8 8 8 8 14z"
            />
          </svg>
          PawnAttack
        </div>
        <nav aria-label="Main">
          <button
            className={active !== "openings" && active !== "progress" ? "active" : ""}
            onClick={() => open(null)}
          >
            <Target />
            {together ? "Friend Game" : inGame ? "Play On" : "Trainer"}
          </button>
          <button className={active === "openings" ? "active" : ""} onClick={() => open("openings")}>
            <BookOpen />
            Openings
          </button>
          <button className={active === "progress" ? "active" : ""} onClick={() => open("progress")}>
            <ChartNoAxesColumn />
            Progress
          </button>
        </nav>
        {!inGame && (
          <button className="friend-cta" onClick={() => open("friends")}>
            <Users size={18} />
            Play with a Friend
          </button>
        )}
        <div className="flex items-center justify-end gap-2">
          <IconButton icon={muted ? VolumeX : Volume2} label={muted ? "Unmute" : "Mute"} onClick={mute} />
          <IconButton icon={Settings2} label="Settings" onClick={() => open("settings")} />
        </div>
      </div>
    </header>
  );
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal-body">
        <div className="between mb-5">
          <h2 className="text-xl font-bold">{title}</h2>
          <IconButton icon={X} label="Close" onClick={close} />
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Toggle({ label, value, toggle }: { label: string; value: boolean; toggle: () => void }) {
  return (
    <button className="between toggle" role="switch" aria-checked={value} onClick={toggle}>
      {label}
      <span>
        <i />
      </span>
    </button>
  );
}

export function SidePicker({
  value,
  set,
  both = true,
}: {
  value: Side;
  set: (value: Side) => void;
  both?: boolean;
}) {
  return (
    <div className="segmented" role="group" aria-label="Practice side">
      {(["w", "b", "both"] as const).map((side) =>
        side === "both" && !both ? null : (
          <button key={side} aria-pressed={side === value} onClick={() => set(side)}>
            {side === "both" ? (
              <span className="split-circle" />
            ) : (
              <svg
                width="21"
                height="21"
                viewBox="0 0 64 64"
                aria-hidden="true"
                className={side === "b" ? "black-pawn" : ""}
              >
                <Piece type="p" color={side} />
              </svg>
            )}
            {side === "both" ? "Both" : colorName(side)}
          </button>
        ),
      )}
    </div>
  );
}

export function CopyButton({ getText, label }: { getText: () => string; label: string }) {
  const [copied, show] = useState(false);
  return (
    <IconButton
      label={copied ? "Copied" : label}
      icon={copied ? Check : Copy}
      onClick={async () => {
        const value = getText();
        try {
          await navigator.clipboard.writeText(value);
          show(true);
          setTimeout(() => show(false), 1500);
        } catch {
          window.prompt(label, value);
        }
      }}
    />
  );
}

type Row = { number: string; w?: Move; b?: Move };
export function HistoryPanel({
  session,
  s,
  index,
  review,
}: {
  session: Session;
  s: Position;
  index: number;
  review: (index: number) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const rows: Row[] = [];
  for (const m of s.moves) {
    const number = m.before.split(" ")[5];
    if (rows.at(-1)?.number !== number) rows.push({ number });
    rows[rows.length - 1][m.color] = m;
  }
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const row = el.querySelector<HTMLElement>("[aria-current=true]")?.parentElement;
    if (!row) {
      el.scrollTop = 0;
      return;
    }
    if (row.offsetTop < el.scrollTop) el.scrollTop = row.offsetTop;
    if (row.offsetTop + row.offsetHeight > el.scrollTop + el.clientHeight) {
      el.scrollTop = row.offsetTop + row.offsetHeight - el.clientHeight;
    }
  }, [index, s.moves.length]);
  return (
    <section className="panel history">
      <div className="between history-title">
        <h2>
          <History size={19} />
          Move History
        </h2>
        <CopyButton label="Copy PGN" getText={session.pgn} />
      </div>
      <div className="history-row captions">
        <span>#</span>
        <span>White</span>
        <span>Black</span>
      </div>
      <div ref={list} className="move-list">
        {!rows.length && <div className="empty">No moves yet</div>}
        {rows.map((row) => (
          <div key={row.number} className="history-row">
            <span>{row.number}.</span>
            {(["w", "b"] as Color[]).map((color) => {
              const m = row[color];
              if (!m) return <span key={color}>…</span>;
              const num = s.moves.indexOf(m) + 1;
              return (
                <button key={color} aria-current={index === num} onClick={() => review(num)}>
                  {m.san}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className="transport">
        <IconButton icon={ChevronsLeft} label="First position" onClick={() => review(0)} disabled={!index} />
        <IconButton
          icon={ChevronLeft}
          label="Previous move"
          onClick={() => review(index - 1)}
          disabled={!index}
        />
        <IconButton
          icon={ChevronRight}
          label="Next move"
          onClick={() => review(index + 1)}
          disabled={index === s.moves.length}
        />
        <IconButton
          icon={ChevronsRight}
          label="Latest position"
          onClick={() => review(s.moves.length)}
          disabled={index === s.moves.length}
        />
      </div>
    </section>
  );
}

export function TrainingPanel({
  session,
  s,
  setSide,
  error,
  reviewing,
  resume,
}: {
  session: Session;
  s: Position;
  setSide: (v: Side) => void;
  error: boolean;
  reviewing: boolean;
  resume: () => void;
}) {
  const { memory, progress: p, hint } = s;
  const HeaderIcon = memory ? Brain : GraduationCap;
  const title = error
    ? "Try again"
    : reviewing
      ? "Reviewing moves"
      : s.completion ||
        (s.queue
          ? "Premove queued"
          : !s.own
            ? "Opponent’s turn"
            : hint
              ? "Play "
              : colorName(s.turn) + " to move");
  const subtitle = error
    ? "That’s not the book move."
    : reviewing
      ? "Return to the latest move to practice."
      : s.completion === "Memory unlocked"
        ? "Your first recall starts in a few seconds."
        : s.done
          ? !s.clean
            ? "Try a clean run to earn credit."
            : memory
              ? "Ready for another run?"
              : "One more clean run to unlock Memory."
          : s.queue
            ? "Right-click to cancel."
            : !s.own
              ? "Waiting for the book reply…"
              : hint
                ? `Move the ${names[hint.piece]} from ${hint.from} to ${hint.to}.`
                : s.clean
                  ? "Recall the next move in the line."
                  : "Practice run · No mastery credit";
  return (
    <section className="panel training">
      <div className="between mode">
        <h2>
          <HeaderIcon />
          {memory ? "Memory Mode" : "Guided Mode"}
        </h2>
        <span className="runs">
          <b>{p.guided}</b>/2 runs
        </span>
      </div>
      <div className="progress-bars" aria-label={p.guided + " of 2 guided runs"}>
        {[0, 1].map((i) => (
          <i key={i} className={p.guided > i ? "filled" : ""} />
        ))}
      </div>
      <div className="label">Practice as</div>
      <SidePicker value={session.side} set={setSide} />
      <div className={"cue" + (error ? " wrong" : "")} aria-live="polite">
        <div className="cue-art" aria-hidden="true">
          {hint ? (
            <svg viewBox="0 0 64 64">
              <Piece color="w" type={hint.piece} />
            </svg>
          ) : (
            <Brain className="text-amber-300/70 size-28" strokeWidth={1.2} />
          )}
        </div>
        <div className="relative">
          <div className="eyebrow">
            {reviewing
              ? "History"
              : s.done
                ? "Line complete"
                : memory && !hint
                  ? "Active recall"
                  : "Next move"}
          </div>
          <h3>
            {title}
            {!error && !reviewing && hint && <strong>{hint.san}</strong>}
          </h3>
          <p>{subtitle}</p>
        </div>
      </div>
      <div className="between training-actions">
        <button onClick={session.reset}>
          <RotateCcw />
          Reset Line
        </button>
        {reviewing ? (
          <button onClick={resume}>
            Resume <ArrowRight />
          </button>
        ) : s.done ? (
          <button onClick={session.reset}>
            {memory ? "Start Memory" : "Next Run"} <ArrowRight />
          </button>
        ) : memory ? (
          <button
            disabled={s.hintUsed || !s.own}
            onClick={session.hint}
            title="Using a hint makes this a practice run"
          >
            <Lightbulb />
            {s.hintUsed ? "Hint used" : "Show Hint"}
          </button>
        ) : (
          <button onClick={session.skip}>
            Skip to Memory <ChevronsRight />
          </button>
        )}
      </div>
    </section>
  );
}

export function PlayButton({ open }: { open: () => void }) {
  return (
    <button className="primary play-button" onClick={open}>
      <Swords size={21} />
      Play On
      <ChevronDown size={17} />
    </button>
  );
}
