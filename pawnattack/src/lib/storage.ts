import { lines } from "../data/openings";
import { type Progress, type Side } from "./session";

export type Settings = {
  muted: boolean;
  flipLocal: boolean;
  coords: boolean;
  targets: boolean;
  line: string;
  side: Side;
  elo: number;
  progress: Record<string, Progress>;
};

export const defaults: Settings = {
  muted: false,
  flipLocal: true,
  coords: true,
  targets: true,
  line: lines[0].id,
  side: "w",
  elo: 1200,
  progress: {},
};

const key = "pawnattack.v1";

export function load(): Settings {
  try {
    const obj = JSON.parse(localStorage.getItem(key) ?? localStorage.getItem("knightline.v1") ?? "{}");
    const result = { ...defaults, progress: {} as Settings["progress"] };
    for (const option of ["muted", "flipLocal", "coords", "targets"] as const) {
      if (typeof obj[option] === "boolean") result[option] = obj[option];
    }
    if (lines.some((l) => l.id === obj.line)) result.line = obj.line;
    if (["w", "b", "both"].includes(obj.side)) result.side = obj.side;
    if (Number.isInteger(obj.elo) && obj.elo >= 400 && obj.elo <= 2000 && obj.elo % 100 === 0)
      result.elo = obj.elo;
    for (const line of lines) {
      for (const side of ["w", "b", "both"]) {
        const id = line.id + "." + side;
        const data = obj.progress?.[id];
        if (
          data &&
          [0, 1, 2].includes(data.guided) &&
          Number.isSafeInteger(data.mastery) &&
          data.mastery >= 0
        ) {
          result.progress[id] = {
            guided: data.guided,
            mastery: data.mastery,
            skipped: data.skipped === true,
          };
        }
      }
    }
    return result;
  } catch {
    return defaults;
  }
}

export function save(settings: Settings) {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
