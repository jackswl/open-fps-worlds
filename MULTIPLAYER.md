# Open FPS Worlds multiplayer

Choose **5v5 Multiplayer** on the main menu. The same lobby works on a local Node server or on a Cloudflare Worker. It shows rooms connected to that server. The local server binds to this Mac by default. Sharing a loopback link with another computer will send that person to their own machine.

[Room list](previews/multiplayer/room-list.jpg) · [Waiting room](previews/multiplayer/lobby.jpg) · [Live scoreboard](previews/multiplayer/room-board.jpg)

## Playing

1. Enter a display name. The browser remembers it. Everyone starts with all three slots available. Use **1** for the rifle, **2** for the Desert Eagle, **3** for the knife and **Q** for the previous slot.
2. Choose an open room or paste a six-character code. An invite link opens the lobby and fills the code. Choose **Join** to take a seat.
3. To host, choose the rules and press **Create room**. Turn off **List room publicly** to keep the room out of the directory. Anyone with the code can enter. Copy the link from the waiting room.
4. Players fill alternating seats on Blue and Red. At ten human players, the match starts automatically. Blue starts on the rapid platform and Red starts across the tracks on the local platform. Click the game to capture the mouse. There are no bots in online rooms.
5. **Respawn** brings you back after 2.35 seconds with the rifle selected and fresh ammunition. First to 12 points wins. **Elimination** gives each player one life. Watch a surviving teammate after you go down. Eliminating the opposing team wins. A player who quits while alive forfeits their life.
6. Both modes last up to three minutes. At time, higher score wins and equal scores draw. Esc releases the mouse while the match continues. A team that entirely leaves forfeits. After the result, choose **Find room** to play again.

An unfilled room expires 15 minutes after creation. Leaving the lobby frees the seat immediately. During play, an interrupted connection keeps the seat for 15 seconds while that tab reconnects. The player remains in the simulation during the grace period. Quitting explicitly releases the seat. Mid-match replacements are disabled.

## Scoreboard

Tap **Tab** to keep the scoreboard open and tap again to close it. Holding Tab shows it until release. The red and blue tables stay in the same order whichever side you join. Your row has a gold highlight. Each side shows its score, total kills and deaths, and the number of players alive. A forfeit in Elimination affects the team score without giving another player a kill.

The rank beside each name is the current place on that team. The board sorts by kills, then assists, then fewer deaths, then seat number. The status column shows who is alive, respawning, eliminated, reconnecting or gone. Online signal bars use round-trip time measured by the room every three seconds. Local matches label the human player and bots.

The design follows the supplied Sudden Attack scoreboard image and [Nexon’s interface guide](https://guide.sa.nexon.com/guide/31). Open FPS Worlds uses match status and live player counts in place of clan names and rounds won. Following [Nexon’s assist rules](https://sa.nexon.com/news/update/view.aspx?n4ArticleSN=389), the teammate who contributed the most damage before a kill gets one assist. Kōenji awards ties to the first contributor. In Respawn, a helper who dies loses pending credit. In Elimination, earlier contributions still count after death.

## Running locally

Use Node 22.17.1 or a compatible newer version, current Chrome and WebGPU. From the project root run the following.

```sh
npm ci --ignore-scripts
npm run build
npm test
npm start
```

Open [the local game](http://127.0.0.1:5327/). The Mac launcher starts the same service. Vite development also supports rooms via `npm run dev`. To verify an invitation, two independent browser sessions and eight additional protocol connections, run the following with the local server running.

```sh
node tests/online.mjs --invite
```

## Cloudflare

[Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) serve the built game from `dist/`. A same-origin WebSocket upgrade at `/rooms` connects to a SQLite-backed Durable Object. [Workers require precompiled WebAssembly](https://developers.cloudflare.com/workers/runtime-apis/webassembly/). The Wrangler build extracts the same movement bytes used in the browser. Only the Worker bundle and public game assets are deployment inputs. Source archives, audit records and source art stay outside the web root.

The commands below check the bundle and run the Worker locally. Restart the simulator after a fresh client build so its asset list includes the new filenames.

```sh
npm run build
npm run edge:check
npm run edge
```

In a separate terminal, use `PORT=8787 node tests/online.mjs --invite`. The dry run and simulator leave the game unpublished. Public hosting requires a release to an authorized Cloudflare account with `npx wrangler deploy` or a single Node service behind HTTPS with WebSocket forwarding to `/rooms`. For Node, set HOST and PORT for the service and preserve the original Host and Origin headers at the proxy. [WebGPU requires a secure context](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/gpu). Confirm rights to distribute the supplied content before any public release.

### Cost of a full room

The [Durable Objects free allowance](https://developers.cloudflare.com/durable-objects/platform/pricing/) includes 100,000 requests and 13,000 GB-seconds per day. Cloudflare counts 20 incoming WebSocket messages as one billing request. Static file requests and outgoing WebSocket messages are free. The current client batches six 120 Hz input ticks into each message.

| Ten players for three minutes | Estimate |
| --- | ---: |
| Input messages per second per player | 20 |
| Incoming input messages | 36,000 |
| Incoming latency replies | About 600 |
| Request units for inputs and latency replies | About 1,830 |
| Full matches from that request allowance alone | 54 |
| Three minutes of active object time at 128 MB | About 23 GB-seconds |

These are estimates, before lobby messages, connections, retries and other account usage. The active object also incurs duration while a lobby socket stays open. Operations may fail when free allowances are exhausted. Check the account limits and [paid pricing](https://developers.cloudflare.com/workers/platform/pricing/) before a larger launch.

## Service design and limits

- One Hub holds the public listings, private codes, memberships and active matches for this deployment. The Node service and Worker use the same code. A single Worker Durable Object keeps the directory consistent. State lives in memory and a restart can end active rooms. Keep one Node process per shared directory.
- The server advances the shared map and match at 120 Hz, accepts bounded input batches and sends snapshots at a target of 20 Hz. The browser predicts its own motion, corrects against acknowledged input and interpolates remote poses. Falling bodies and decorative scenery are rendered locally. Equipment changes, hits, timers and scores come from the server.
- The implementation caps the directory at 32 rooms and 350 sockets. These are configured limits. Measured capacity is still unknown. Local checks used two real WebGPU sessions and eight protocol clients for one room. Internet latency, ten distinct devices and sustained multi-room capacity still need a hosted playtest.
- Names are temporary and self-selected. The service checks origins and limits message size and rate. It has no identity verification, moderation console, dedicated anti-cheat or server-side lag compensation. For broader use, measure latency and concurrent room load, add abuse controls, and split live matches across objects if needed.

## Multiplayer reference

[One in a Krillion](https://krillion.io/party) calls its live mode Puffer Party. Its [player guide](https://nisu.io/guides/krillion-multiplayer/) describes sharing a code or link for a private party. [Krillion’s privacy notice](https://krillion.io/privacy) identifies Cloudflare as the party host, Vercel as the site host and Neon as its database. Its underlying room implementation and hosting bill are unconfirmed.
