# Facts and sources (December 2026)

Everything the game claims comes from here. The detailed, sourced research lives in Licence to KEM's notes, which this game follows; the sections cited are in `../pqc/docs/research/`:

- `pqc-protocols-and-implementations-2026-12.md` (P): TLS groups and RFC 10024, OpenSSL output, OpenSSH versions and the post-quantum warning, nginx/Apache/HAProxy/Java syntax, RPM 6 signatures, RHEL 10.1 defaults and FIPS mode.
- `pqc-standards-and-timelines-2026-12.md` (S): FIPS 203/204/205, sizes, what Shor and Grover break, harvest now / decrypt later, hybrid.

## Captured locally (2026-12-17)

Fedora 45, OpenSSL 4.0.3, OpenSSH 10.6p1, curl 8.21.0. Hosts renamed to `*.lake.example`, IPs to 192.0.2.0/24 (TEST-NET-1), fingerprints replaced with made-up ones.

| Output | Command |
|---|---|
| `debug1: kex: algorithm: mlkem768x25519-sha256`, `kex: host key algorithm: ssh-ed25519`, `kex: server->client cipher: chacha20-poly1305@openssh.com …`, `Server host key: ssh-ed25519 SHA256:…` | `ssh -F /dev/null -v git@github.com` |
| `kex: algorithm: curve25519-sha256` / `ecdh-sha2-nistp256` / `sntrup761x25519-sha512` | the same with `-o KexAlgorithms=…` |
| `Negotiated TLS1.3 group: X25519MLKEM768`, `SSL handshake has read 3966 bytes and written 1638 bytes`, `New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384` | `openssl s_client -connect cloudflare.com:443` |
| `Peer Temp Key: X25519, 253 bits`; `Peer Temp Key: ECDH, prime256v1, 256 bits` | the same with `-groups X25519` / `-groups prime256v1` |
| `* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768 / id-ecPublicKey`; `… / x25519 / …`; `… / secp256r1 / …` after two Client hellos | `curl -sv -o /dev/null https://cloudflare.com`, with `--curves X25519` / `--curves secp256r1` |
| `ssh -Q kex` and `ssh -Q key` lists (incl. `ssh-mldsa44-ed25519`) | as written |
| `{ 2.16.840.1.101.3.4.4.1, id-alg-ml-kem-512, ML-KEM-512, MLKEM512 } @ default` and the four lines before it | `openssl list -kem-algorithms` |
| `Signature Algorithm: ML-DSA-65`, `Public Key Algorithm: ML-DSA-65` / `SLH-DSA-SHA2-128s` / `id-ecPublicKey` / `rsaEncryption` | `openssl genpkey` + `openssl req -x509` + `openssl x509 -text` |
| `512 SHA256:… (MLDSA44-ED25519)` | `ssh-keygen -t mldsa44-ed25519`, `ssh-keygen -lf` |

## Modelled (marked `// modelled` in `src/content/holes.ts`)

- `Negotiated TLS1.3 group: SecP256r1MLKEM768` from a RHEL server in FIPS mode: the line format is OpenSSL's for any KEM group (P §2.2); only the P-256 and P-384 hybrids work in RHEL FIPS mode (P §8.1, Red Hat KB 7119430).
- `Server Temp Key:` and `Peer signature type: ECDSA` from a client with OpenSSL ≤ 3.4 (P §2.2; 3.4's `s_cb.c`). These lines describe the client's OpenSSL, not the server's.
- `Peer signature type: mldsa65` with a classical group, and no `Peer signing digest` line (ML-DSA has no separate digest; checked against `s_server` with an ML-DSA-65 certificate).
- SSH casts that negotiate sntrup assume upstream OpenSSH client defaults: Fedora 45's crypto-policy client list has no sntrup (P §8.2), so a Fedora/RHEL client would get curve25519 from a 9.0–9.6 server.
- `rpm -Kv` lines: as Red Hat shows them for RHEL 10.1 (P §8, S18); the lake's own package uses made-up key IDs.
- Config files: syntax from P §2.3 (nginx `ssl_ecdh_curve`, Apache `SSLOpenSSLConfCmd Curves`, HAProxy `ssl-default-bind-curves`), P §3 (`KexAlgorithms`, the warning suppressed by a client-side `KexAlgorithms`), P §7 (JDK 27 `jdk.tls.namedGroups`).
- `sshd -T` prints lowercase keywords (`kexalgorithms …`).

## Fact-check (2026-12-17)

A review against the notes above and local runs found 4 errors and 11 imprecisions; all were fixed: the `Server Temp Key` lesson (client-side, not server-side), the ML-DSA digest line, two hosts with contradicting configs, `ssl_ciphers AES256-GCM-SHA384` (TLS 1.2 RSA key transport, not "just symmetric"), FIPS-mode servers in the hybrid test (offer the NIST-curve hybrids too), RHEL 10's OpenSSH 9.9 predating the warning, and wording on FIPS, RPM v6 and certificate keys.

## Claims the game makes, and where they come from

- Shor breaks RSA, (EC)DH, ECDSA, EdDSA; bigger keys don't help; AES-256 sits in NIST's highest category; 128-bit symmetric keys and SHA-256 can continue (NCSC): S §3.
- Harvest now, decrypt later; key exchange first; signatures only have to hold when checked, except long-lived roots and firmware: S §6.
- FIPS 203/204/205 (13 August 2024), formerly Kyber/Dilithium/SPHINCS+; ML-KEM-768 the default (1,184-byte key, 1,088-byte ciphertext); ML-DSA-65 signature 3,309 bytes; SLH-DSA-SHA2-128s 32-byte key, 7,856-byte signature: S facts 1–7, §2.
- X25519MLKEM768: RFC 10024 (August 2026), 0x11EC, client share 1,216 bytes; X25519Kyber768Draft00 (0x6399) obsolete; Chrome switched in 131: P §1, S §2.
- OpenSSH: sntrup761x25519 default 9.0; mlkem768x25519-sha256 added 9.9, default 10.0; warning from 10.1, suppressed by an explicit client `KexAlgorithms`; sshd 10.6 logs one; ssh-mldsa44-ed25519 enabled in 10.6; RFC 10042 and RFC 9941: P §3, §11.
- OpenSSL 3.5+ prefers X25519MLKEM768 by default; nginx `auto` uses it; RHEL 10.1 DEFAULT prefers PQ; Fedora 43+: P §2.1, §2.3, §8.
- RHEL 10.1 signs RPMs with ML-DSA-87+Ed448 alongside RSA: P §6.
- SecP384r1MLKEM1024 is the only RFC 10024 hybrid with ML-KEM-1024, which CNSA 2.0 asks for: S §7.
