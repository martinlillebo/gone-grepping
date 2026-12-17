# AGENTS.md

Gone Grepping: an ice-fishing arcade game that teaches sysadmins to read post-quantum handshakes in verbose output. Each line of output is a fish; Grep-pa the walrus orders a catch; Pcap the shark harvests. A warm-up for Licence to KEM (`../pqc`). Vite + TypeScript, npm on Node 26.

## Docs

- `docs/design.md`: the design and the rules, and the Status. Keep it describing the game as it is.
- `GLOSSARY.md`: the domain language. Name code, tests and player-facing text with its terms.
- `docs/research/`: facts and sources behind every claim the game makes. Read before changing content; add sources for new facts.

## Conventions

- `npm run check` (typecheck, tests, build) must pass before every commit. After changing content or screens, also run `npm run dev` and `npm run smoke` (set `PORT` if 5173 is taken).
- `src/game/` and `src/content/` are pure TypeScript with no DOM; `tsconfig.pure.json` enforces it.
- Facts first: algorithm names, versions, output formats and config syntax follow `docs/research/` and real tool output. When unsure, leave it out. Mark modelled (not captured) output with a `// modelled` comment.
- Never write a Cast's answer in content: give it an Ask, and the rules derive the answer from the lines. If a new kind of line appears, teach `src/game/lines.ts` to read it; tests fail on any line that names an algorithm but reads as chatter.
- One idea per Hole; intros of at most five short lines.
- Sound is synthesised with Web Audio; no audio files. Tests stay silent.
- Visuals: tests can't judge looks. After a visual change, `tools/shot.sh '#fish/3/play'` (needs `npm run dev`) and look at the PNG.
- Parody and puns only about crypto and infrastructure; Pcap is fictional and not any real project's mascot.
