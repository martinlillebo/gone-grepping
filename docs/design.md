# Gone Grepping: design

The agreed design. Terms are in [GLOSSARY.md](../GLOSSARY.md); facts and sources in [research/](research/).

## Pitch

An ice-fishing arcade game in the browser. Tux sits by a hole on Lattice Lake. Every command he runs spills its output into the water, and each line of output swims off as a fish towing a banner with its text. Grep-pa the walrus asks for one particular catch ("the key exchange"). The player aims the hook at the right banner and strikes; the wrong line is a red herring and costs bait. Under the ice circles Pcap, a shark who records every handshake into `harvest.pcap` to decrypt on Q-Day, and bites any line in his way.

- Title: **Gone Grepping**. Tagline: *"Every line is a fish. Most are red herrings."*
- Live at https://martinlillebo.github.io/gone-grepping/ (GitHub Pages, deployed by `.github/workflows/deploy.yml` on every push to `main`).
- A warm-up for Licence to KEM (the full migration strategy game): a simpler, higher-level subset of its curriculum, one idea per level, and much more game than reading.
- Audience: a Linux admin who has never looked for post-quantum crypto in verbose output. After the game they can find the key exchange in `ssh -v`, `openssl s_client` and `curl -v`, tell hybrid from classical, know why key exchange is migrated first, know the new NIST names, and find the old config pin that keeps an upgraded server classical.
- Tone: winter-cabin Linux humour. Jokes are about crypto, tools and infrastructure, and stay technically correct ("thin ice: RSA", "trawl now, decrypt later", red herrings).

## How it plays

1. **Title** → **Lake map**: nine Holes drilled through the ice in a lattice. A Hole opens when the one before it is finished (1 star or more).
2. **Intro**: Grep-pa explains the Hole's one idea in 3–5 lines (Enter advances, Esc skips).
3. **Casts**: 4–8 per Hole. Each Cast shows a command on the terminal strip and stocks the lake with its output, one fish per line, one lane per fish. Grep-pa's order ticket says what to catch.
   - Aim: arrow keys or WASD (lane and along it), or the mouse. Strike: Space, or click the banner.
   - The strike catches the fish whose banner (or body) is under the hook. Striking empty water is a harmless splash.
   - Right line: points (100, a speed bonus up to 50, times a streak multiplier up to ×2). Wrong line: **red herring**, one bait lost, the fish is thrown back and the Cast goes on.
   - Some Casts then ask a **Judge** question about the catch (quantum-safe or not, which curl field, the old name, the fix). Right: +50. Wrong: one bait, and the right answer is explained.
   - From Hole 6, **All clear** (C) says there's nothing to catch. Wrong when there is.
   - Hole 6 and 9: **Pcap** swims through a lane now and then. If the hook is in his path he bites the line: 2 seconds to re-tie (no bait lost).
   - Hole 9: 30 seconds per Cast; running out costs a bait.
4. Three bait per Hole. Lose all three and the trip ends: retry.
5. **Outro** and **Results**: stars (3 clean, 2 after one mistake, 1 after two), score, and the **Field note**: the real one-liner that does what the player just did by hand (`ssh -v host 2>&1 | grep 'kex: algorithm'`), with a Copy button.
6. **Catch log**: every algorithm in the lake, revealed when a Cast showing it is finished, with its status (hybrid, post-quantum, Shor-breakable, symmetric), one fact and a source.

Every explanation is shown whether the player was right or wrong. Feedback that would give away a pending Judge question (a status badge, a verdict) waits until it is answered.

## The Holes

`src/content/holes.ts` is the source of truth for wording.

| # | Title | One idea |
|---|---|---|
| 1 | First Bite | The key exchange line in `ssh -v`: `kex: algorithm:` |
| 2 | Shor Thing | Classical (curve25519, ecdh, DH) or hybrid (mlkem768x25519, sntrup761x25519) |
| 3 | Red Herrings | One handshake, three jobs: key exchange, host key signature, symmetric cipher |
| 4 | The TLS Shallows | `openssl s_client`: `Negotiated TLS1.3 group` vs `Peer/Server Temp Key` |
| 5 | Curling Season | `curl -v`'s `SSL connection using` line and its four fields |
| 6 | Trawl Now, Decrypt Later | Harvest now, decrypt later: only the key exchange can be harvested |
| 7 | The Fish Formerly Known As | ML-KEM (Kyber), ML-DSA (Dilithium), SLH-DSA (SPHINCS+): KEM vs signature |
| 8 | Snagged | A stale pin (KexAlgorithms, ssl_ecdh_curve, Curves, jdk.tls.namedGroups) beats the new defaults |
| 9 | Q-Day Drill | All of it, timed, with Pcap |

Deliberately left to Licence to KEM: Mosca's inequality, CBOMs, dependencies and rollout, fragility and middleboxes, PKI and roots, LMS/XMSS state, timelines and deadlines.

## Rules

- Pure and deterministic in `src/game/`: `lines.ts` reads a line of output (what it's about, which algorithms it names, a one-sentence note), `ask.ts` derives each Cast's answer from its lines, `run.ts` plays a Hole, `progress.ts` keeps stars and the Catch log.
- **Answers are never written in content.** A Cast names an Ask (`kex`, `sig`, `cipher`, `harvestable`, `classical-pin`, `pq-sig`, `pq-kem`); the answer is the unique line that matches it (or none, for All clear). Algorithm statuses come from the Catch log's species table. Tests check that every Cast has exactly one answer (or none where All clear is allowed), that no "chatter" line names an algorithm, and that every algorithm shown is in the Catch log.
- Judge questions of type `quantum`, `field` and `formerly` are derived the same way; `custom` ones (the fixes in Hole 8) carry their own answer.

## Look and sound

- One 960×540 stage scaled to the window: a canvas for the lake (sky with aurora, the ice with its hexagonal lattice, the water and its lanes) and DOM overlays for the HUD, cards, dialogue, map and Catch log.
- Pixel sprites as text grids (`src/ui/sprites.ts`): Tux on a bucket in a beanie, Grep-pa the walrus in a fishing cap, Pcap the shark with a blinking REC light. Fish are drawn procedurally; while swimming they all look alike (colour never gives the answer away); in the Catch log they wear their status colour.
- Fonts: VT323 (banners, body) and Press Start 2P (titles), bundled.
- Sound and music synthesised with Web Audio after the first key press or click; no audio files.
- **Music** (`src/audio/score.ts`, pure and tested): five original tracks: *Lattice Lake* (title and map), *Aurora over Port 22*, *Shanty for a Bad Handshake* (6/8), *Thin Ice (RSA Blues)* (swung) and *Q-Day* (the drill). A track is a scale, a chord progression and motifs in scale degrees. Each 8-bar phrase plays one Part: intro (bass and pad), theme, counter (an answering lead over arpeggios), variation (ornamented motifs, seeded so it's the same every time), break (drums and bass, half a lead) or high (the theme an octave up). After every round of Parts the key moves; after two rounds (1½–3 minutes) the playlist moves on. Holes start on different tracks.
- **Corner toggles** on every screen (top right): music and sound, saved in localStorage.
- **Fish speed**: normal or slow (half speed, for more reading time), on the title screen and in the pause menu; applies at once.
- `prefers-reduced-motion` turns off the typewriter, twinkling and most bobbing.

## Tech

- TypeScript + Vite, npm on Node 26, Vitest. `npm run check` = typecheck (including a DOM-free pass over `src/game` and `src/content`), tests and build.
- `npm run smoke` plays every Hole in headless Chromium through the real screens (odd Holes by keyboard, even Holes by mouse) and fails on any page error or on less than three stars.
- Built with relative paths so it works from any sub-path. Progress in localStorage. No network requests at runtime.

## Status

v1.0, 2026-12-17: nine Holes, Catch log of 24 species, all played by the smoke test with three stars.

Next up:

1. A human play-through for feel: fish speed per Hole, Pcap's frequency, how long the intros feel.
2. Listen to the sound and music in a real browser (tests can't).
3. Listen to the five tracks in a real browser and tune the mix (lead vs pad vs drums).
4. Phone layout: the stage scales down, but banners get small below ~700 px wide.
5. The review of 2026-12-17: bugs, design, content and the rest, in [todo.md](todo.md).
