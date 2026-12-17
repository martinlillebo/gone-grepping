> **Dette er et vibbekoda hobbyprosjekt**
>
> Tanken her er å leke med å se hva man kan lage gjennom å gå ganske uansvarlig fram og ikke kaste et eneste blikk på koden. Så her har jeg kun jobba ut fra et par skills for å sette opp en semi-ryddig /docs-mappe som inneholder status, spec, og annet viktig som kan tas vare på mellom agentsesjoner. Også går alt arbeid gjennom sesjoner med KI-agenter, ofte mens jeg egentlig driver med andre ting, som husarbeid eller matlaging.

# Gone Grepping

*"Every line is a fish. Most are red herrings."*

An ice-fishing arcade game in the browser that teaches you to read post-quantum handshakes. Tux fishes on Lattice Lake, where every command's output spills into the water and each line swims off as a fish towing its text. Grep-pa the walrus orders a catch: *the key exchange*, *the host key*, *what the shark can harvest*. Hook the right banner. Under the ice, Pcap the shark records every classical handshake to decrypt on Q-Day.

**Play it:** https://martinlillebo.github.io/gone-grepping/

A warm-up for Licence to KEM, the full post-quantum migration game: fewer ideas, one at a time, and more game.

## Play

- Nine Holes on the lake map, one idea each: the key exchange in `ssh -v`, classical vs hybrid, key exchange vs signature vs cipher, `openssl s_client`, `curl -v`, harvest now / decrypt later, the new NIST names (ML-KEM, ML-DSA, SLH-DSA), old config pins that keep an upgraded server classical, and a timed Q-Day drill.
- **Aim** with the arrow keys or the mouse, **strike** with Space or a click. Wrong line: red herring, one bait gone. Three bait per Hole.
- Some catches come with a question: quantum-safe or Shor-breakable? Which field? What was it called before NIST renamed it? What's the fix?
- Every Hole ends with a **Field note**: the real one-liner that does what you just did by hand.
- The **Catch log** collects every algorithm you've met, with one fact and a source each.

Keyboard or mouse; desktop recommended. Music and sound toggles sit in the top-right corner; slow the fish down on the title screen or in the pause menu (Esc).

Every push to `main` runs the check on GitHub Actions and deploys `dist/` to GitHub Pages (`.github/workflows/deploy.yml`).

## Develop

Needs Node 26 and npm.

```sh
npm install
npm run dev      # local dev server
npm test         # rules and content tests (answers derived from the output lines)
npm run check    # typecheck, tests and build: run before every commit
npm run smoke    # plays all nine Holes in headless Chromium (needs npm run dev; PORT=…)
npm run build    # static site in dist/, works from any sub-path
tools/shot.sh '#fish/3/play'   # screenshot a dev route (needs npm run dev)
```

Dev routes: `#title`, `#lake`, `#fish/<n>` (with intro), `#fish/<n>/play` (straight to the casts), `#log`.

- `src/game/`: reading output lines, deriving answers, a run, progress
- `src/content/`: the Holes and the Catch log
- `src/ui/`, `src/audio/`: the lake, screens, pixel art, synthesised sound

The design is in [docs/design.md](docs/design.md), the vocabulary in [GLOSSARY.md](GLOSSARY.md), facts and sources in [docs/research/](docs/research/).

## Licence

GPL-3.0 for code and text (see LICENSE). Fonts: [VT323](https://fonts.google.com/specimen/VT323) and [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P), both SIL Open Font License 1.1, bundled via Fontsource.

Tux was originally drawn by Larry Ewing with The GIMP; the sprite here is pixelled anew. Pcap is a fictional shark.
