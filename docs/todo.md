# TODO

Open work from the review of 2026-12-17: game design, post-quantum content, and the rest. Terms are in [GLOSSARY.md](../GLOSSARY.md). Tick an item when it lands, and move what it changes into [design.md](design.md) and [research/facts.md](research/facts.md). File references name the function or Hole, not line numbers.

## 1. Bugs (verified)

- [ ] **Hole 8 gives away an All clear.** Only the HAProxy Cast's prompt ends "Nothing does? All clear." (`src/content/holes.ts`, Hole `snagged`), and it is the Hole's only All-clear Cast. Fix: in an `allClear` Hole the UI adds "Nothing? All clear." to every order (as `ASK_PROMPT.harvestable` already does), and custom prompts stop saying it. Test: no custom `prompt` mentions All clear.
- [ ] **curl's 4th field is the signature type, not the certificate key type.** curl prints `OBJ_nid2sn()` of `SSL_get_peer_signature_type_nid()` (curl `lib/vtls/openssl.c`, `Curl_ossl_report_handshake`; its own comment: "RSA-PSS: AWS-LC reports the key type, OpenSSL the signature type"). With an RSA certificate under TLS 1.3 OpenSSL reports `RSASSA-PSS`.
  - Hole 5, cabin Cast: `… / X25519MLKEM768 / rsaEncryption` becomes `RSASSA-PSS`. Mark it `// modelled` unless captured.
  - Add the token `RSASSA-PSS` to the RSA Species.
  - Reword "certificate key type" in: Hole 5's intro and Field note (`holes.ts`), `roles` in `judgeQuestion` (`ask.ts`), `NEUTRAL.summary` (`run.ts`), the `SSL connection using` rule (`lines.ts`), the `ec` Species fact (`species.ts`), and `research/facts.md` where it says so.
- [ ] **Hole 4: the answer is always the third fish.** All five Casts put the key exchange on lane index 2. Trim each output differently. Test: within a Hole with 4+ catches, the answer's lane varies.
- [ ] **`tools/shot.sh` shows banners half faded** (Chromium's `--virtual-time-budget`); a real-time Playwright screenshot shows them fine. Rewrite it on Playwright with real waiting, as `tools/smoke.ts` does, so the visual check in AGENTS.md sees what players see.

## 2. Game design

- [ ] **Output that scrolls away**, like `tail -f`: fish leave the lake after a pass or two, and new lines keep arriving. Today fish turn at the shore and never escape, so motion makes reading harder without forcing a decision. Its own Hole, or the rule from some Hole on.
- [ ] **Pcap acts out harvest now, decrypt later.** He heads for the key-exchange fish and records it if it's classical and not yet hooked; hybrids he bounces off. Show his verdict only after the player answers, so he doesn't give it away. Today his bite is a 2 s delay unrelated to the lesson (`updateShark` in `src/ui/scene.ts`).
- [ ] **Make the score count, or drop it.** Stars count only mistakes; speed bonus and Streak only change a number. Options: a "gold hook" or the third star for speed; best score on the Lake map.
- [ ] **Fewer blocking cards.** A Cast with a Judge takes three. Skip the "Got it! … Now judge it." card (`NEUTRAL` in `run.ts`) and open the Judge card, which already shows the caught line. Consider a non-blocking explanation after right answers, keeping the rule that every explanation is shown.
- [ ] **Shorter start.** Holes 1 and 2 have 4 and 5 Casts with the same Ask; three each.
- [ ] **Deep water**: a late Cast or Hole with 15–20 lines (real `ssh -v` prints ~50), so the grep Field notes feel earned. Needs more than 8 lanes, or scrolling (`MAX_LINES` in `content.test.ts`).
- [ ] **Judges that need reading.**
  - The `field` Judge always answers the third field. Vary the question: which field is the cipher, or the signature?
  - The `quantum` Judge is a 50/50. In later Holes add a third option, e.g. "hybrid, but obsolete" for `X25519Kyber768Draft00`.
- [ ] **Endless / daily mode.** Build Casts from a pool of lines and keep those where `answers()` gives exactly one line (or none, where All clear is allowed); seed per day. The rules already derive every answer, so this is a generator plus a line pool.
- [ ] **Accessibility.**
  - "Still water": fish don't move at all, next to Fish speed. Add the term to GLOSSARY.md.
  - A plain-HTML list of the Cast's lines for screen readers; doubles as a practice mode.

## 3. Post-quantum content

- [ ] **RSA Species fact vs the final NIST IR 8547** (published October 2026, replacing the 2024 draft's timeline). The draft deprecated only 112-bit strength (RSA-2048 and the like) after 2030; RSA-3072 and up went straight to disallowed after 2035, and the same schedule covered ECDSA, EdDSA and ECDH. Re-check, fix the fact, and source it in `research/facts.md`.
- [ ] **OpenSSH's warning as a fish.** OpenSSH 10.1+ prints, without `-v`:
  ```
  ** WARNING: connection is not using a post-quantum key exchange algorithm.
  ** This session may be vulnerable to "store now, decrypt later" attacks.
  ** The server may need to be upgraded. See https://openssh.com/pq.html
  ```
  Verified: `warn_nonpq_kex()` in openssh-portable `sshconnect.c`, skipped when `KexAlgorithms` is set explicitly or `WarnWeakCrypto no` (https://www.openssh.com/pq.html). Teach: it marks a harvestable session, and no warning doesn't mean post-quantum (Fedora and RHEL crypto-policies set `KexAlgorithms`, so they never warn). `lines.ts` needs a rule for it: it names no algorithm.
- [ ] **TLS 1.2.** Rule of thumb: `Protocol: TLSv1.2` means harvestable, always (no hybrid groups in 1.2). In 1.2 the cipher suite names the key exchange (`ECDHE-RSA-AES256-GCM-SHA384`), unlike 1.3. One or two Casts in Hole 4 or 9, from captured output (`openssl s_client -tls1_2`).
- [ ] **Which hop?** curl to a site behind a CDN or load balancer tests the edge; the origin and internal hops may be classical. One Cast or aside in Hole 5 or 6.
- [ ] **Hole 7 tests KEM vs signature.** Each Cast holds one post-quantum name, so "find the ML-/SLH- name" is enough today. Add a Cast with both, e.g. `Negotiated TLS1.3 group: X25519MLKEM768` and `Peer signature type: mldsa65`, asking for the post-quantum signature; check that `pq-sig`/`pq-kem` in `ask.ts` handle it.
- [ ] **Unseen names in Hole 9**, to tell rule-learning from list-memorising: `MLKEM1024` (a pure post-quantum group), `X448`, `ffdhe3072`. Say somewhere that pure ML-KEM groups exist: today the game implies post-quantum key exchange is always hybrid. Each name needs a Species token and a source.
- [ ] **Hole 8 names the mechanism.** sshd and ssh keep the first value they read, so `sshd_config.d/00-hardening.conf` beats crypto-policies' `50-redhat.conf`, and a fix appended to the end of `sshd_config` does nothing. An intro line or the first Cast's aside.
- [ ] **Hole 1 Field note works without a login.** The key exchange comes before authentication, and `exit` needs a successful login. Use `ssh -v -o BatchMode=yes -o ConnectTimeout=5 user@host exit 2>&1 | grep -m1 'kex: algorithm'`: no credentials needed, never stops at a prompt, loops over a host list. Add that it shows what this client and the server agree on; for what the server offers, `nmap -p22 --script ssh2-enum-algos host` or `ssh-audit`. Run it for real first, and check the results panel fits it.
- [ ] **Hole 8 Field note finds more snags.** The grep misses `/etc/haproxy`, `Groups =` in the system OpenSSL config (`/etc/pki/tls/openssl.cnf`, `/etc/ssl/openssl.cnf`), crypto-policies modules (`/etc/crypto-policies/policies/modules/`) and `JAVA_TOOL_OPTIONS`/`JDK_JAVA_OPTIONS`; and `groups` also matches `AllowGroups`. Tighten it; keep it one line.
- [ ] **Two jokes that teach the wrong thing.**
  - Hole 2 outro, "Hybrid in, classical out. That's the whole migration": it's the first step; signatures follow (Hole 6's outro says so).
  - Hole 3 outro on AES-256: CNSA 2.0 does ask for AES-256; it just doesn't stop harvest. Aim the joke at "AES-256 *instead of* fixing the key exchange".

## 4. Other

- [ ] **Tests against leaks and drift**: no custom prompt mentions All clear; answer lanes vary within a Hole (both in 1); `modelled` becomes a field on Cast instead of a comment, so tests and the Catch log can see it.
- [ ] **Facts date in the Catch log** ("Facts checked: December 2026"), and a regular re-check of versions: OpenSSH shipped 10.3 to 10.6 in 2026 alone.
- [ ] **Tackle box**: one screen (or download) with every Field note earned so far; optionally a script that runs them against a host list. Add the term to GLOSSARY.md.
- [ ] **Fishing licence**: an end-of-game image to share, and a link to Licence to KEM once it has a URL.
- [ ] **`renderStats`** (`src/ui/screens/fishing.ts`): use `BAITS` instead of a literal 3, and export the Streak multiplier from `run.ts` instead of repeating its formula.

## Checked in the review, and fine

- OpenSSH's warning is silenced by an explicit `KexAlgorithms` (openssh-portable `sshconnect.c`: `!options.kex_algorithms_set`), as Hole 8's last Judge says.
- `Negotiated TLS1.3 group:`, `Peer Temp Key:`, `Peer signature type:` and `Peer signing digest:` match OpenSSL's `apps/lib/s_cb.c`.
- RFC 10024 (TLS hybrids), RFC 10042 (SSH ML-KEM hybrid) and RFC 9941 (sntrup761x25519-sha512) are what the game says they are.
- Answers sit on the hook's starting lane in 9 of 48 Casts, about chance.
