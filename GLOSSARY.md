# Glossary

Gone Grepping: Tux ice-fishes for lines of verbose output on Lattice Lake. Use these terms in code, docs and player-facing text.

## Game

**Hole**:
One level, drilled through the ice. Teaches one idea. `Hole` in code.
_Avoid_: Level, stage (in player text)

**Lake map**:
The Hole select screen.

**Cast**:
One command and its output in a Hole. Each line becomes a Fish.
_Avoid_: Round, question

**Fish**:
One line of output swimming in its own lane, towing a **Banner** with the line's text.

**Order ticket**:
Grep-pa's request for the Cast, shown top left: what to catch.

**Ask**:
What the order wants, in code: `kex`, `sig`, `cipher`, `harvestable`, `classical-pin`, `pq-sig`, `pq-kem`. The answer is derived from the lines.

**Strike**:
Hook the Fish under the hook.

**Red herring**:
A wrong catch. Costs one Bait; the fish is thrown back.

**Judge**:
The question after a right catch: quantum-safe or not, which field, the old name, or the fix.

**All clear**:
The player's claim that a Cast has nothing to catch. Allowed in some Holes.

**Bait**:
Three per Hole. A red herring, a wrong Judge answer, a wrong All clear or a timeout costs one. None left: the trip ends.

**Streak**:
Consecutive right catches; multiplies catch points up to ×2.

**Field note**:
The real one-liner at the end of a Hole that does what the player just did by hand.

**Fish speed**:
The setting for slow fish (half speed). `calm` in code and saves.
_Avoid_: Calm water (old name: players didn't know what it did)

**Catch log**:
The collection of **Species**: every algorithm the lake's fish name, with status, fact and source.
_Avoid_: Pokédex, glossary (this file)

**Species**:
One algorithm in the Catch log, with the spellings (`tokens`) real tools print for it.

**Status**:
How Shor sees a Species: Hybrid, Post-quantum, Shor-breakable (classical) or Symmetric.

**Pin**:
A config line that fixes the key exchange list (`KexAlgorithms`, `ssl_ecdh_curve`, `SSLOpenSSLConfCmd Curves`, `ssl-default-bind-curves`, `-Djdk.tls.namedGroups`). A **Snag** is a pin with no hybrid on it.

## Cast of characters

**Tux**: the player, a sysadmin on an upturned bucket.
**Grep-pa**: a walrus with forty winters of uptime. Teaches, orders, explains.
**Pcap**: a shark who records every handshake into `harvest.pcap`, to decrypt on Q-Day. Bites lines. Fictional; no relation to any real tool's mascot.

## Cryptography (as the game uses it)

**Key exchange (kex)**: how client and server agree the session's secret. The part harvest-now-decrypt-later attacks.
**Hybrid**: a classical and a post-quantum key exchange combined; safe while either holds. `mlkem768x25519-sha256`, `X25519MLKEM768`.
**Signature**: proves who's talking (host key, certificate). Only has to hold when it's checked, so it can't be harvested.
**Symmetric cipher**: AES, ChaCha20. Not what Shor breaks.
**Harvest now, decrypt later**: record ciphertext today, decrypt it once a big enough quantum computer exists.
**Q-Day**: when that computer exists. Unknown.
**ML-KEM / ML-DSA / SLH-DSA**: NIST's FIPS 203 / 204 / 205, formerly CRYSTALS-Kyber / CRYSTALS-Dilithium / SPHINCS+.
