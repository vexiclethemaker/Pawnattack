import { minimax } from "./minimax";

self.onmessage = (event: MessageEvent<{ fen: string; elo: number }>) => {
  self.postMessage(minimax(event.data.fen, event.data.elo));
};
