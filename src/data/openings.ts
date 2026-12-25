import type { Color } from "chess.js";

export interface Line {
  id: string;
  opening: string;
  variation: string;
  side: Color;
  moves: string[];
}

function opening(side: Color, name: string, variations: Record<string, [string, string]>): Line[] {
  return Object.entries(variations).map(([id, [variation, san]]) => ({
    id,
    opening: name,
    variation,
    side,
    moves: san.split(" "),
  }));
}

export const whiteOpenings = [
  ...opening("w", "London System", {
    london: ["Main Line", "d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O Bd3 b6"],
    londonKID: ["King's Indian Setup", "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 O-O Nbd7 h3 Qe8 Bh2 e5"],
  }),
  ...opening("w", "Vienna Game", {
    vienna: ["Vienna Gambit", "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 Qe2 Nxc3 dxc3 O-O Bf4 c5"],
    copycat: ["Quiet Copycat", "e4 e5 Nc3 Nc6 Bc4 Bc5 d3 d6 f4 Nf6 Nf3 O-O Na4 Bb6 Nxb6 axb6"],
  }),
  ...opening("w", "Italian Game", {
    piano: ["Giuoco Piano", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5"],
    twoKnights: ["Two Knights Defense", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6"],
  }),
  ...opening("w", "Ruy Lopez", {
    morphy: ["Morphy Defense", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O"],
  }),
  ...opening("w", "Queen's Gambit", {
    qgd: ["Queen's Gambit Declined", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3 dxc4"],
    qga: ["Queen's Gambit Accepted", "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6 Qe2 b5 Bb3 Bb7"],
  }),
  ...opening("w", "Scotch Game", {
    scotch: ["Main Line", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4 Ne5 Be2 d5"],
  }),
  ...opening("w", "King's Gambit", {
    kings: ["Accepted", "e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5 exd5 Bd6 d4 Nh5"],
  }),
  ...opening("w", "English Opening", {
    symmetric: ["Symmetrical", "c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 Nf6 O-O O-O d3 d6 a3 a6"],
    reversed: ["Reversed Sicilian", "c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3 O-O"],
  }),
  ...opening("w", "Catalan Opening", {
    closed: ["Closed Catalan", "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O Nbd7 Qc2 c6 Nbd2 b6"],
  }),
  ...opening("w", "Jobava London", {
    jobava: ["Main Line", "d4 d5 Nc3 Nf6 Bf4 e6 Nb5 Na6 e3 Be7 Nf3 O-O Be2 c5 O-O b6"],
  }),
];

export const blackDefenses = [
  ...opening("b", "Caro-Kann Defense", {
    caroAdvance: ["Advance Variation", "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 cxd4 Nxd4 Ne7 O-O Nbc6"],
    caroClassical: ["Classical Variation", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7"],
  }),
  ...opening("b", "Sicilian Defense", {
    najdorf: ["Open Sicilian · Najdorf", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7"],
    sicilianClosed: ["Closed Sicilian", "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 f4 e6 Nf3 Nge7 O-O O-O"],
  }),
  ...opening("b", "French Defense", {
    frenchAdvance: ["Advance Variation", "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Nh6 b4 cxd4 cxd4 Nf5"],
    frenchExchange: ["Exchange Variation", "e4 e6 d4 d5 exd5 exd5 Bd3 Nc6 c3 Bd6 Nf3 Nge7 O-O O-O Re1 Bg4"],
  }),
  ...opening("b", "Scandinavian Defense", {
    mieses: ["Mieses-Kotrc", "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6 Nd5 Qd8"],
  }),
  ...opening("b", "King's Indian Defense", {
    kid: ["Classical Variation", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7"],
  }),
  ...opening("b", "Nimzo-Indian Defense", {
    rubinstein: ["Rubinstein Variation", "d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6 a3 Bxc3"],
  }),
  ...opening("b", "Slav Defense", {
    slav: ["Main Line", "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O"],
  }),
  ...opening("b", "Stafford Gambit", {
    stafford: ["Main Line", "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Be2 h5 c3 Ng4 d4 Bb6"],
  }),
];

export const lines = [...whiteOpenings, ...blackDefenses];
