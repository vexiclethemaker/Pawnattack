import type { Color, PieceSymbol } from "chess.js";

export const names = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

export function Piece({ type, color }: { type: PieceSymbol; color: Color }) {
  const white = color === "w";
  const fill = white ? "#fffaf0" : "#252428";
  const ink = "#141316";
  const detail = white ? ink : "#e9e4dc";
  const base = (
    <>
      <path d="M15 46 Q12 48 12 51 Q8 53 8 58 H56 Q56 53 52 51 Q52 48 49 46Z" />
      <path d="M15 51H49" fill="none" stroke={detail} strokeWidth="2.1" />
    </>
  );
  return (
    <g fill={fill} stroke={ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      {type === "p" && (
        <>
          <path d="M12 57 Q12 50 18 47 Q25 43 26 32 H22 Q19 32 19 29 Q19 26 23 25 L26 24 A10 10 0 1 1 38 24 L41 25 Q45 26 45 29 Q45 32 42 32 H38 Q39 43 46 47 Q52 50 52 57Z" />
        </>
      )}
      {type === "r" && (
        <>
          <path d="M10 8 H19 V15 H27 V8 H37 V15 H45 V8 H54 V23 L47 29 V41 L51 46 H13 L17 41 V29 L10 23Z" />
          <path d="M12 23H52 M18 29H46 M18 41H46" fill="none" stroke={detail} strokeWidth="2" />
          {base}
        </>
      )}
      {type === "n" && (
        <>
          <path d="M14 46 C18 37 33 34 33 22 C30 26 26 27 23 29 L17 35 Q15 37 12 35 L6 30 Q5 29 7 26 L18 12 L17 5 Q23 6 26 10 L32 5 L33 10 C50 13 56 29 52 46Z" />
          <path d="M36 15 Q50 23 47 41" stroke={white ? ink : detail} strokeWidth="2.3" fill="none" />
          <path d="M20 20L22 18 M11 29L12 28" stroke={detail} strokeWidth="3.2" />
          {base}
        </>
      )}
      {type === "b" && (
        <>
          <circle cx="32" cy="8" r="4.6" />
          <path d="M18 42 Q20 39 21 37 C10 27 24 18 32 12 C40 18 54 27 43 37 Q44 39 46 42 L44 46 H20Z" />
          <path d="M38 18L30 28 M22 37H42 M22 42H42" stroke={detail} strokeWidth="2.5" fill="none" />
          <path d="M32 45 C25 47 18 52 7 50 L5 56 C16 59 25 57 32 54 C39 57 48 59 59 56 L57 50 C46 52 39 47 32 45Z" />
        </>
      )}
      {type === "q" && (
        <>
          <path d="M15 45 L6 19 L20 31 L17 13 L27 29 L32 9 L37 29 L47 13 L44 31 L58 19 L49 45 Q32 49 15 45Z" />
          {[
            [6, 18],
            [17, 12],
            [32, 8],
            [47, 12],
            [58, 18],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3.55" strokeWidth="2.35" />
          ))}
          <path d="M15 38 Q32 33 49 38 M16 43 Q32 39 48 43" stroke={detail} strokeWidth="2.2" fill="none" />
          {base}
        </>
      )}
      {type === "k" && (
        <>
          <path d="M32 4V17 M26 9H38" strokeWidth="4" />
          <path d="M24 24 Q21 15 32 15 Q43 15 40 24 L32 37Z" />
          <path d="M15 45 C16 39 6 35 6 26 C6 15 22 15 32 32 C42 15 58 15 58 26 C58 35 48 39 49 45 Q32 50 15 45Z" />
          <path
            d="M15 39 Q32 33 49 39 M17 44 Q32 39 47 44 M32 31 Q41 16 51 21 M32 31 Q23 16 13 21"
            stroke={detail}
            strokeWidth="2.25"
            fill="none"
          />
          {base}
        </>
      )}
    </g>
  );
}
