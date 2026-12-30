# Testing guide — CLASHARENA

## 1. Automated test suite

```bash
npm test
```

The current suite uses the Node.js built-in test runner and contains **48 tests**:

| File | Tests | What it covers |
|---|---:|---|
| `test/contract.test.mjs` | 10 | Server event/client handler contract, snapshot fields, bundled libraries, audio/assets, routes, portraits, stream-view gating, idle UI and config knobs |
| `test/e2e.test.mjs` | 2 | Real HTTP + Socket.IO server, admin REST auth, simulator commands, snapshots/events, portrait upload/serving, and progression persistence across a restart |
| `test/engine.test.mjs` | 20 | Team assignment/dedupe, partial identities, out-of-order real events, social events, likes/gifts, deterministic projectile combat, kill/death/respawn, restored/offline roster handling, match state, specials and queue limits |
| `test/tiktok.test.mjs` | 9 | **Mocked connector transport only**: legacy/proto-v3 identity normalization, gift normalization, dedupe, reconnect/teardown behavior, automatic joins, exact combo awards, transport diagnostics and immediate/full-batch broadcast regressions |
| `test/unit.test.mjs` | 7 | Text/keyword matching, like thresholds, gift streak normalization, gift-to-tier resolution, damage levels and weapon tiers |

The TikTok tests do **not** open a real TikTok connection. They use a fake
connector and must not be reported as LIVE verification.

## 2. Load test (simulated viewers)

```bash
npm run stress                          # 150 viewers / 20 s
node scripts/stress.mjs --viewers 250 --seconds 30
```

The report includes tick interval, tick work, heap, damage/KOs, progression and
dropped events. Acceptance is tick interval average ≤ 150 ms at a 100 ms target,
tick work average < 25 ms, and zero critical queue drops.

Latest run (`--viewers 150 --seconds 20`): **PASS**, 180 simulated fighters,
red/blue split 90/90, 272/257 KOs, 53,082 damage, 9,185 likes, 38 buffered
gifts, 100.1 ms average / 101.0 ms p95 tick interval, 0.82 ms average / 2.28 ms
p95 tick work, 7.5 MB heap, **0 dropped events**. This is a server simulation,
not a physical-phone load test or real TikTok verification.

## 3. Real TikTok LIVE verification (manual, required on the operator host)

The simulator and mocked connector cannot prove TikTok connectivity. Before a
real show, run the server on a host with outbound access and do this once:

1. Start the server, open `/admin/`, and log in with the admin PIN for admin
   operations. Enter a TikTok username that is currently LIVE and press
   **KONEKCIJA**.
2. Confirm the status becomes `connected` and a room ID is reported. If the
   channel is offline, the server polls every 15 seconds; this is a waiting
   state, not a successful LIVE connection. Then open **TOK DOGAĐAJA** in the
   admin panel: `connected` alone is not enough. Require nonzero raw WebSocket
   and decoded-message counters, followed by viewer/join events and created
   players. The panel also shows the last raw event, last join, duplicate and
   ignored counts, real team counts, and the browser's Socket.IO state.
   `roomUser` contributor metadata is reported as metadata only; it is not a
   fabricated pre-existing viewer snapshot.
3. Open the game on a phone or second window. From another TikTok account (or
   with willing viewers), verify:
   - joining the LIVE creates one fighter with the correct team and avatar;
   - re-entering does not create a duplicate;
   - a chat containing `SAICIC` or `VUČIĆ` switches teams without losing damage;
   - likes arrive in batches and the configured threshold upgrades the weapon;
   - gifts produce the expected weapon tier/announcement and, for mapped gifts,
     special attacks and gift streaks;
   - follow/share events do not throw or create duplicate fighters.
4. Inspect the server log and admin diagnostics for TLS, signing, room and event
   errors. If any step fails, use `docs/TROUBLESHOOTING.md`.

### Real-LIVE Tests A–J

These are acceptance stages for a real LIVE, not claims that the mocked tests
passed them. A stage is marked **mocked only** when the automated regression
passed but no real TikTok payload was observed.

| Test | Pipeline stage | Status in this workspace |
|---|---|---|
| A | Username → room ID → TikTok WebSocket `connected` | **Blocked**: TLS room-ID retrieval failed with `ECONNRESET`-class errors; no room ID |
| B | Raw WebSocket frames → decoded connector messages | **Not verified**: 0 raw frames and 0 decoded messages in the attempt |
| C | `member`/join → normalized event → fighter creation | **Mocked only**; real join not observed |
| D | Stable TikTok IDs, aliases, dedupe and smaller-team assignment | **Mocked/unit only**; real dedupe not observed |
| E | Comments, team-switch keywords and preserved progression | **Mocked/unit only**; real comments not observed |
| F | Likes, room-like totals and weapon thresholds | **Mocked/unit only**; real likes not observed |
| G | Gifts, combo repeat counts, streaks and rewards | **Mocked/unit only**; real gifts/streaks not observed |
| H | `roomUser` stats, follow/share and pre-existing viewers | **Not verified**; no viewer snapshot was invented |
| I | Server events/snapshots → Socket.IO → Phaser, leaderboard and counters | **Simulated browser passed**; real TikTok-to-browser path not observed |
| J | Continuous real-LIVE soak and physical Android validation | **Not run** |

**Verification status for this workspace:** on 2026-12-30 a real username-only
connection to `@lady24.05` was attempted without an API key using connector
2.6.0. Every room-ID source failed during secure TLS establishment with
`ECONNRESET`-class errors. The attempt produced no room ID, no WebSocket data,
no decoded viewer event and no real player. The connector remains mocked-tested
only in this environment; run A–J on an operator host with outbound access.

## 4. Browser QA and physical-device checklist

```bash
node scripts/browser-test.mjs
```

The browser script starts an isolated server and uses **headless Chromium with
30 simulated viewers**. It checks canvas/scene startup, server combat, avatar
sizing, match status, responsive layouts at 320×568, 360×640, 390×844 and
412×915, dialog/fullscreen controls, WebAudio unlocking and toggles, demo
start/stop, admin audio saving, the new real/SIM diagnostics panel and runtime
errors. It is not a real TikTok test or a physical-device FPS/audio claim.

Latest browser run: **all 31 checks passed**, approximately 41 FPS in headless
Chromium, WebAudio `running`, 14 loaded buffers, and one music loop without
duplication. Screenshots are in `docs/screenshots/`.

Manual checks still required on the exact Android phone/browser:

| Check | How | Expected |
|---|---|---|
| Canvas fallback | Open `/` in Chrome with WebGL blocked | Game still renders in Phaser CANVAS mode |
| Fullscreen/touch | Tap ⛶ and use the dock on Android | Immersive layout; controls remain usable |
| Portrait fit | Rotate the device | Phaser Scale.FIT letterboxes without clipping |
| Quality scaling | Watch sustained low FPS | Low-quality mode reduces effects without breaking the HUD |
| Simulated load | Run the simulator with 150 viewers and open `/` | UI remains responsive; this is not a device benchmark |
| Audio output | Tap once, then test music and SFX on the phone | Audible output through the actual speaker/headphones |
| TikTok capture | Stream the phone screen to TikTok LIVE | No operator controls in `?stream=1`; real viewers appear |

## 5. Simulator safety rules

- Every simulated player is created with `sim: true` and a `[SIM]` suffix.
- The in-game viewer line shows `🤖 SIM AKTIVAN` while the simulator runs.
- Simulated gift announcements include `[SIM]`.
- Simulator events do not increment real TikTok room statistics.
- Admin pipeline counters separate real joins/players from `sim` counters;
  simulated viewers are never presented as real TikTok evidence.
- Demo/simulator modes are blocked while a real connection or active real
  viewers are present; a successful real connection removes simulator players.

## 6. ZIP completeness and clean startup

```bash
npm run zip
unzip -t dist/saicic-vs-vucic.zip
```

The archive contains `server/`, `public/` (vendor libraries, fonts, original and
enhanced portraits, audio and licences), `config/`, `test/`, `scripts/`, `docs/`,
`package.json`, `package-lock.json`, `.env.example`, `README.md`, `render.yaml`,
`Dockerfile` and `.dockerignore`. It must **not** contain `node_modules`, `data/`,
`dist/`, `.env`, `google_drive/`, `hakedrivinglicense/`, or uploaded portraits
(`public/uploads`).

Clean verification performed on 2026-12-30: the updated ZIP passed `unzip -t`,
was extracted to `/tmp/clasharena-clean-check`, installed with
`npm ci --omit=dev` (142 packages), and booted on isolated port `38575`.
Game, admin, feed, original/enhanced portraits, audio, fonts, authenticated
config and the new diagnostics endpoint returned HTTP 200; the PIN was not
exposed and the admin pipeline panel was present. The test server was stopped
afterward.

## 7. Verification report — 2026-12-30

- `npm test`: **48/48 passed** (TAP duration approximately 45 s).
- Stress simulation: **PASS** with the current metrics in section 2 (180
  simulated fighters, 0 dropped events).
- Headless browser QA: **31/31 checks passed** with simulated viewers, including
  the admin diagnostics panel.
- Clean ZIP extraction/install/startup, diagnostics and asset HTTP checks:
  **passed for the updated archive**.
- Real TikTok connection: **not verified**; the attempted sandbox connection
  failed at TLS room-ID retrieval with zero raw/decoded viewer events.
- Real-LIVE Tests A–J: see the stage table above; only mocked/simulated stages
  have automated evidence.
- A 30-minute continuous soak was **not run** in this session.
- Physical Android touch, thermal/FPS, screen-capture and speaker/headphone
  validation were **not performed**.

All automated combat, connector and browser results above use simulated viewers
or mocked transports unless explicitly stated otherwise. They are not evidence
of real TikTok events or physical-device behavior.
