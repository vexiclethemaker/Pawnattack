import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Chess, type Color, type Square } from "chess.js";
import { Piece, names } from "./Piece";
import { colorName, type Input, type Position } from "../lib/session";

type Props = {
  position: Position;
  orientation: Color;
  player: Color;
  locked: boolean;
  targets: boolean;
  coords: boolean;
  play: (input: Input) => boolean;
  cancel: () => void;
};

type Point = { x: number; y: number };

function arrow(a: Point, b: Point) {
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  return (
    <g transform={`translate(${a.x},${a.y}) rotate(${angle})`} pointerEvents="none">
      <path
        d={`M42 -7 H${length - 36} V-21 L${length + 3} 0 L${length - 36} 21 V7 H42Z`}
        strokeWidth="3"
        strokeLinejoin="round"
        className="guide-arrow"
      />
    </g>
  );
}

export function Board({ position: s, orientation, player, locked, targets, coords, play, cancel }: Props) {
  const white = orientation === "w";
  const game = useMemo(() => new Chess(s.fen), [s.fen]);
  const [selected, select] = useState<Square>();
  const [drag, setDrag] = useState<{ from: Square; at: Point }>();
  const [promotion, promote] = useState<Input>();
  const [focus, setFocus] = useState<Square>("e2");
  const press = useRef<{ from: Square; at: Point; id: number; moving: boolean } | null>(null);
  const playing = !locked && !s.done && (s.own || s.canQueue);
  const legal = selected && targets && s.own ? game.moves({ square: selected, verbose: true }) : [];
  const last = s.moves.at(-1);
  // Keep an in-progress gesture across the 300 ms reply, unless its piece was taken.
  useLayoutEffect(() => {
    const source = press.current?.from ?? selected ?? promotion?.from;
    if (!source || (playing && game.get(source)?.color === player)) return;
    press.current = null;
    select(undefined);
    setDrag(undefined);
    promote(undefined);
  }, [game, player, playing, selected, promotion]);

  function at(i: number) {
    const n = white ? i : 63 - i;
    return ("abcdefgh"[n % 8] + (8 - Math.floor(n / 8))) as Square;
  }
  function center(sq: Square) {
    const x = sq.charCodeAt(0) - 97,
      y = 8 - Number(sq[1]);
    return { x: 50 + (white ? x : 7 - x) * 100, y: 50 + (white ? y : 7 - y) * 100 };
  }
  function pointer(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 800) / rect.width;
    const y = ((e.clientY - rect.top) * 800) / rect.height;
    const sq =
      x >= 0 && x < 800 && y >= 0 && y < 800 ? at(Math.floor(x / 100) + Math.floor(y / 100) * 8) : undefined;
    return { x, y, sq };
  }
  function clear() {
    press.current = null;
    setDrag(undefined);
    promote(undefined);
    select(undefined);
    cancel();
  }
  function attempt(from: Square, to: Square) {
    select(undefined);
    if (game.get(from)?.type === "p" && to[1] === (player === "w" ? "8" : "1")) {
      if (!s.own || game.moves({ square: from, verbose: true }).some((m) => m.to === to)) {
        promote({ from, to });
        return;
      }
    }
    play({ from, to });
  }
  function click(sq: Square) {
    if (!playing || promotion) return;
    if (sq === selected || sq === s.queue?.from) return clear();
    if (game.get(sq)?.color === player && !(selected && s.canQueue)) {
      cancel();
      select(sq);
    } else if (selected) attempt(selected, sq);
    else clear();
  }
  function down(e: PointerEvent<SVGSVGElement>) {
    if (e.button === 2) return clear();
    if (!playing || promotion || e.button !== 0 || !e.isPrimary) return;
    const p = pointer(e);
    if (!p.sq) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { id: e.pointerId, at: p, from: p.sq, moving: false };
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    const ref = press.current;
    if (!ref || ref.id !== e.pointerId || game.get(ref.from)?.color !== player) return;
    const p = pointer(e);
    if (!ref.moving && Math.hypot(p.x - ref.at.x, p.y - ref.at.y) < 6) return;
    ref.moving = true;
    select(ref.from);
    setDrag({ from: ref.from, at: p });
  }
  function up(e: PointerEvent<SVGSVGElement>) {
    const ref = press.current;
    if (!ref || ref.id !== e.pointerId) return;
    press.current = null;
    setDrag(undefined);
    const { sq } = pointer(e);
    if (!sq || (ref.moving && sq === ref.from)) return clear();
    if (ref.moving) attempt(ref.from, sq);
    else if (sq === ref.from) click(sq);
  }

  const floating = drag && game.get(drag.from);
  return (
    <div className="board-wrap">
      <svg
        viewBox="0 0 800 800"
        className="board"
        aria-label="Chessboard"
        role="group"
        onContextMenu={(e) => {
          e.preventDefault();
          clear();
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={clear}
      >
        {Array.from({ length: 64 }, (_, i) => {
          const sq = at(i),
            piece = game.get(sq);
          const x = i % 8,
            y = Math.floor(i / 8);
          const dark = (x + y) % 2 === 1;
          const guide = sq === s.hint?.from || sq === s.hint?.to;
          const tint =
            s.queue && [s.queue.from, s.queue.to].includes(sq)
              ? "queued"
              : piece?.type === "k" && piece.color === s.turn && s.inCheck
                ? "danger"
                : sq === selected
                  ? "selected"
                  : guide
                    ? "highlight"
                    : last && [last.from, last.to].includes(sq)
                      ? "previous"
                      : "";
          return (
            <g
              key={sq}
              transform={`translate(${100 * x},${100 * y})`}
              role="button"
              data-square={sq}
              className={playing && (selected || piece?.color === player) ? "interactive" : ""}
              tabIndex={sq === focus ? 0 : -1}
              aria-label={sq + (piece ? " " + colorName(piece.color) + " " + names[piece.type] : "")}
              onKeyDown={(e) => {
                if (e.key === " " || e.key === "Enter") {
                  e.preventDefault();
                  click(sq);
                }
                if (e.key === "Escape") clear();
                const delta: Record<string, number> = {
                  ArrowUp: -8,
                  ArrowDown: 8,
                  ArrowLeft: -1,
                  ArrowRight: 1,
                };
                if (e.key in delta) {
                  e.preventDefault();
                  const j = i + delta[e.key];
                  if (j < 0 || j > 63 || Math.abs((j % 8) - x) > 1) return;
                  setFocus(at(j));
                  e.currentTarget.ownerSVGElement
                    ?.querySelector<SVGGElement>(`[data-square="${at(j)}"]`)
                    ?.focus();
                }
              }}
            >
              <rect width="100" height="100" className={dark ? "dark-square" : "light-square"} />
              {tint && <rect width="100" height="100" className={tint} />}
              {coords && (
                <g className={dark ? "light-square" : "dark-square"} fontSize="16" fontWeight="700">
                  {x === 0 && (
                    <text x="5" y="18">
                      {sq[1]}
                    </text>
                  )}
                  {y === 7 && (
                    <text x="96" y="95" textAnchor="end">
                      {sq[0]}
                    </text>
                  )}
                </g>
              )}
              {piece && (
                <g
                  className="piece"
                  transform="translate(5.5 4) scale(1.39)"
                  opacity={drag?.from === sq ? 0.25 : 1}
                >
                  <Piece {...piece} />
                </g>
              )}
              {legal.some((m) => m.to === sq) &&
                (piece ? (
                  <circle cx="50" cy="50" r="44" fill="none" stroke="#19171055" strokeWidth="9" />
                ) : (
                  <circle cx="50" cy="50" r="14" fill="#19171050" />
                ))}
            </g>
          );
        })}
        {s.hint && !drag && arrow(center(s.hint.from), center(s.hint.to))}
        {drag && floating && (
          <g transform={`translate(${drag.at.x - 54} ${drag.at.y - 54}) scale(1.6875)`} pointerEvents="none">
            <Piece {...floating} />
          </g>
        )}
      </svg>
      {promotion && (
        <div className="promotion" role="dialog" aria-label="Choose promotion">
          <div className="flex max-w-full rounded-xl bg-neutral-400 p-1">
            {(["q", "r", "b", "n"] as const).map((type) => (
              <button
                key={type}
                aria-label={"Promote to " + names[type]}
                className="rounded-lg hover:bg-white/40"
                onClick={() => {
                  promote(undefined);
                  play({ ...promotion, promotion: type });
                }}
              >
                <svg className="w-[15vw] max-w-14" viewBox="0 0 64 64">
                  <Piece type={type} color={player} />
                </svg>
              </button>
            ))}
            <button className="px-3 text-black" onClick={clear}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {s.error > 0 && <div key={s.error} className="board-error" />}
    </div>
  );
}
