import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { lines } from "../src/data/openings";
import { FriendMatch } from "../src/lib/friends";
import type { Cue } from "../src/lib/sounds";

const events = { update: () => {}, sound: () => {} };
const d4 = { from: "d2", to: "d4" } as const;
const e4 = { from: "e2", to: "e4" } as const;

test("All variations are available locally and two full rounds unlock the exact live position", () => {
  const game = new FriendMatch("local", events);
  for (const line of lines) {
    game.choose({ type: "line", id: line.id });
    assert.equal(game.view.line, line);
  }
  game.choose({ type: "color", host: "b" });
  game.choose({ type: "start" });
  assert.equal(game.view.host, "b");
  const line = game.view.line;
  for (let run = 0; run < 2; run++) {
    const ref = new Chess();
    const session = game.view.session!;
    assert.equal(game.view.guided, run);
    game.choose({ type: "live" });
    assert.equal(game.view.stage, "guided");
    for (const san of line.moves) {
      assert.equal(session.get().hint?.san, san);
      assert(session.play(ref.move(san)));
    }
    assert.equal(game.view.guided, run + 1);
    if (run === 1) {
      assert.equal(game.view.stage, "decision");
      assert(!session.play(e4));
      game.choose({ type: "live" });
      assert.equal(game.view.session!.start, ref.fen());
      assert.equal(game.view.session!.get().hint, undefined);
      assert(game.view.session!.play(ref.moves({ verbose: true })[0]));
    }
  }
});

test("Opposite colours, book rules, memory, premoves and opening changes stay in sync", () => {
  const pending: (() => void)[] = [];
  const flush = () => {
    while (pending.length) pending.shift()!();
  };
  const cues: Cue[] = [];
  const host: FriendMatch = new FriendMatch("host", {
    ...events,
    action: (n, a) => pending.push(() => assert(guest.receiveAction(n, a))),
    move: (n, m) => pending.push(() => assert(guest.receiveMove(n, m.before, m))),
  });
  const guest: FriendMatch = new FriendMatch("guest", {
    ...events,
    sound: (c) => cues.push(c),
    action: (n, a) => pending.push(() => assert(host.receiveAction(n, a))),
    move: (n, m) => pending.push(() => assert(host.receiveMove(n, m.before, m))),
  });
  guest.choose({ type: "color", host: "b" });
  flush();
  host.choose({ type: "start" });
  flush();
  assert.equal(host.view.session!.side, "b");
  assert.equal(guest.view.session!.side, "w");
  assert(!host.view.session!.play(d4));
  assert(!guest.view.session!.play(e4));
  assert.equal(cues.at(-1), "error");
  assert(!host.receiveMove(host.view.revision, host.view.session!.start, e4));
  assert.equal(pending.length, 0);
  for (let run = 0; run < 3; run++) {
    const ref = new Chess();
    const memory = run === 2;
    for (const san of host.view.line.moves) {
      const white = ref.turn() === "w";
      const own = (white ? guest : host).view.session!;
      const waiting = (white ? host : guest).view.session!;
      assert.equal(own.get().hint?.san, memory ? undefined : san);
      assert.equal(waiting.get().hint, undefined);
      if (memory && !ref.history().length) {
        assert(!own.play(e4));
        assert.equal(own.get().fen, ref.fen());
        assert(waiting.play({ from: "d7", to: "d5" }));
      }
      const move = ref.move(san);
      if (own.get().fen !== ref.fen()) assert(own.play(move));
      flush();
      assert.equal(host.view.session!.get().fen, guest.view.session!.get().fen);
      assert.equal(host.view.revision, guest.view.revision);
    }
    if (run === 1) {
      assert.equal(host.view.stage, "decision");
      assert.equal(guest.view.guided, 2);
      guest.choose({ type: "memory" });
      flush();
      assert.equal(host.view.stage, "memory");
    }
  }
  host.choose({ type: "change" });
  flush();
  assert.equal(guest.view.stage, "picker");
  guest.choose({ type: "line", id: "najdorf" });
  flush();
  assert.equal(host.view.line.id, "najdorf");
  guest.choose({ type: "start" });
  flush();
  assert.equal(host.view.guided, 0);
  assert.equal(guest.view.session!.get().hint?.san, "e4");
  assert(!host.receiveMove(1, host.view.session!.start, e4));
});
