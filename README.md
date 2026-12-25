# PawnAttack

A client-side opening trainer built with the Next.js App Router, TypeScript, Tailwind CSS and chess.js. The catalogue includes 10 White openings and 8 Black defences, with 26 variations of 8 full moves each. The SVG board and all four sounds are generated locally.

## Run locally

Use Node.js 22 or 24 and npm. From the directory containing package.json, run the following commands.

```sh
npm ci
npm run dev
```

Open [localhost on port 3000](http://localhost:3000). To verify the project and preview its production export, stop the development process first.

```sh
npm run validate:openings
npm run typecheck
npm test
npm run build
npm start
```

The production build generates static files in `out/`. The start command serves those files locally for inspection. The exported app needs no API routes, database, backend process or environment variables.

## Deploy to Vercel

1. Apply the update ZIP at the root of the existing project, alongside package.json. Keep unchanged files in place. Push the resulting project to GitHub with its lockfile and .gitignore.
2. Import the repository in Vercel. Select the folder containing package.json as the root if the project is nested.
3. Use the Next.js preset with the default build and output settings. Leave environment variables empty and deploy.

Use HTTPS for shared games. A local invite containing localhost will only work on the same device.

## Practice

- Select an opening and variation. White or Black plays against automatic book replies. Both plays every ply. The arrows beside the title change the view without changing your practice side.
- Finish two clean guided runs. Select Next Run after the first. After the second the trainer switches to Memory and holds the final position briefly for Play On.
- Skip to Memory starts recall immediately. Show Hint reveals one move once per attempt. An incorrect move or hint makes that attempt ineligible for credit. You can retry the move or reset the attempt.
- Reset Line restarts the current attempt and keeps past credit. Restart Guided Mode in settings resets the guided count for the current variation and side. It keeps prior mastery counts.
- Each unaided, error-free recall adds one mastery. Opening choice, settings and progress are stored in this browser under `pawnattack.v1`. When no PawnAttack settings exist, the app reads your previous settings on the same origin. Clearing site data removes them.
- Click two squares, tap, drag, or focus the board with Tab and use the arrow keys with Enter or Space. Use the move list or history controls to review any position. The copy buttons export PGN or FEN.
- In Memory and versus a bot or online opponent, make a move on the opponent’s turn to queue it. Reclick its source or right-click to cancel. A premove that becomes illegal disappears. A legal premove outside the book counts as an error during recall.

## Play with a Friend

Use **Play with a Friend** in the header to begin a shared session. Solo progress stays separate.

1. Choose **Local Pass-and-Play** to share a device, or **Create room** to play online. Send your friend the six-character code or copy the invite link. The link only contains the room code. Keep the host tab open.
2. Once connected, either player can select any of the 26 variations, pick a colour or swap sides. The selection updates on both screens. On a shared device, Player 1 picks a colour and Player 2 takes the other. Auto-flip is optional.
3. Select **Start Guided Rounds**. Both players make their own moves. Only the player to move sees the book hint. A wrong move stays off the board and can be retried. Completing the first line starts the second round automatically.
4. After the second full round, either player can choose **Play On** from the final position, **Practice from Memory** from the start without hints, or **Change Opening** to return to the picker in the same room. Completing Memory brings back the same choices. If choices conflict, the first one accepted by the host applies to both screens.
5. Online premoves work during Memory and live play. Both players must agree to a live rematch. Closing a room requires a new invite for the next session.

## Solo Play On

Start a bot game from any displayed position, including a history position. Each game starts a new move record at that exact FEN. Repetition tracking begins there. A rematch restores the same position and sides.

- **Vs. Bot** offers 17 estimated strength levels from 400 to 2000 Elo. The browser loads [Stockfish.js 18 Lite, single-threaded](https://github.com/nmrugg/stockfish.js) from [UNPKG](https://unpkg.com/stockfish@18.0.8/bin/) on demand. Higher levels use UCI strength limits. Lower levels use skill, depth and mistake scaling. If loading fails or times out, the local TypeScript engine uses iterative deepening, alpha-beta pruning and rating-dependent noise. These are practice levels and actual strength varies with the device.

## Online connectivity

Rooms use [PeerJS](https://peerjs.com/) and WebRTC. The host orders shared choices. Each client validates the current round, turn, previous FEN and legality of incoming moves. Online games depend on public PeerJS signalling and network support for WebRTC. Restrictive networks or service outages can block a room. No server setup or credentials are required from the site owner. Only send invites to the intended player.

The friend flow was tested in Chromium with local PeerJS signalling and a local WebRTC relay. Public signalling and connections across separate networks were not verified.

## Project guide

- `src/data/openings.ts` contains the SAN lines. The opening tests check strict SAN, exact move count, nonterminal positions and PGN round trips.
- `src/lib/session.ts` owns game state, training credit, premoves and results. Tests also cover castling, en passant, promotion, stale replies, draws and rematches.
- `src/components/Board.tsx` handles board interaction. `Piece.tsx` draws all six piece types in both colours.
- `src/lib/engine.ts`, `fallback.worker.ts` and `minimax.ts` handle engine selection and play. `room.ts` manages the connection and `friends.ts` coordinates shared rounds and choices.
- `public/NOTICE.txt` includes dependency notices. The Stockfish worker is fetched at runtime under GPLv3. Its code and WebAssembly are not bundled in this repository.
