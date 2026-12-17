// Reading one line of output, as an engineer would: what is it about, which algorithms does it
// name, and a one-sentence explanation. Every Cast's answer is derived from this, never typed in.
import type { LineInfo, LineKind, Species, Status } from "./types.ts";

export type Catalog = readonly Species[];

export function speciesOf(catalog: Catalog, alg: string | undefined): Species | undefined {
  if (!alg) return undefined;
  const a = alg.toLowerCase();
  return catalog.find((s) => s.tokens.some((t) => t.toLowerCase() === a));
}

function short(catalog: Catalog, alg: string | undefined): string {
  return speciesOf(catalog, alg)?.short ?? "an algorithm Grep-pa doesn't know";
}

/** Splits a group or algorithm list as nginx, OpenSSL, OpenSSH and Java write it. */
function splitList(list: string): string[] {
  return list
    .replace(/["']/g, "")
    .split(/[:,/\s]+/)
    .map((s) => s.replace(/^[?*-]+/, ""))
    .filter(Boolean);
}

/** A pin's verdict: does the list let any hybrid or post-quantum key exchange through? */
function pinVerdict(catalog: Catalog, algs: string[]): string {
  if (algs.some(isDefaultKeyword)) return "`auto`/`DEFAULT` means the library's own defaults: with OpenSSL 3.5+ those prefer X25519MLKEM768";
  const pq = algs.filter((a) => isSafeStatus(speciesOf(catalog, a)?.status));
  return pq.length
    ? `it includes ${pq.join(", ")}, so a hybrid key exchange can still happen`
    : "every name on it is classical, so no hybrid key exchange can ever happen";
}

/** `auto` (nginx) and `DEFAULT` (OpenSSL) hand the choice back to the library's defaults. */
function isDefaultKeyword(alg: string): boolean {
  return /^(auto|default)$/i.test(alg);
}

export function isSafeStatus(s: Status | undefined): boolean {
  return s === "hybrid" || s === "pq" || s === "symmetric";
}

interface Rule {
  re: RegExp;
  kind: LineKind;
  algs?: (m: RegExpMatchArray) => string[];
  note: (m: RegExpMatchArray, c: Catalog, algs: string[]) => string;
}

const RULES: Rule[] = [
  // ---------- SSH (ssh -v) ----------
  {
    re: /kex: host key algorithm: (\S+)/,
    kind: "sig",
    algs: (m) => [m[1]!],
    note: (m, c) => `\`host key algorithm\` is the server's signature, proving who it is. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /kex: (server->client|client->server) cipher: (\S+)/,
    kind: "cipher",
    algs: (m) => [m[2]!],
    note: (m, c) => `The session cipher (${m[1]}): symmetric encryption of everything after the handshake. \`${m[2]}\`: ${short(c, m[2])}.`,
  },
  {
    re: /kex: algorithm: (\S+)/,
    kind: "kex",
    algs: (m) => [m[1]!],
    note: (m, c) => `\`kex: algorithm\` is the key exchange, where the session keys come from. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /Server host key: (\S+)/,
    kind: "sig",
    algs: (m) => [m[1]!],
    note: (m, c) => `The server's host key and its fingerprint: a signature key. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /SSH2_MSG_KEX_ECDH_REPLY|expecting SSH2_MSG/,
    kind: "noise",
    note: () => "Key exchange messages going back and forth. OpenSSH reuses the ECDH message names even for hybrids, so this line says nothing about which one: that's on `kex: algorithm`.",
  },
  {
    re: /SSH2_MSG_KEXINIT/,
    kind: "noise",
    note: () => "Both sides swapping their lists of algorithms. What they agreed on comes on the `kex: algorithm` line.",
  },
  {
    re: /version string|remote software version|^debug1: OpenSSH_/,
    kind: "noise",
    note: () => "A version string. Handy to know (OpenSSH 10.0 and later prefer the ML-KEM hybrid), but it isn't the key exchange.",
  },
  {
    re: /Connecting to|Connection established|Trying |was resolved|^\* IPv[46]:/,
    kind: "noise",
    note: () => "Just the network connection. No crypto yet.",
  },
  {
    re: /Authenticating to|Authentications that can continue|Next authentication method/,
    kind: "noise",
    note: () => "Who logs in and how. No algorithm named here.",
  },
  // ---------- TLS (openssl s_client, curl -v) ----------
  {
    re: /SSL connection using (\S+) \/ (\S+) \/ (\S+) \/ (\S+)/,
    kind: "summary",
    algs: (m) => [m[2]!, m[3]!, m[4]!],
    note: (m, c) =>
      `curl's summary: version / cipher / key exchange group / certificate key type. The third field, \`${m[3]}\`, is the key exchange: ${short(c, m[3])}.`,
  },
  {
    re: /Negotiated TLS1\.3 group: (\S+)/,
    kind: "kex",
    algs: (m) => [m[1]!],
    note: (m, c) => `\`Negotiated TLS1.3 group\` is the key exchange; OpenSSL prints this line when the group is a KEM. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /(Peer|Server) Temp Key: (?:ECDH, )?([A-Za-z0-9-]+)/,
    kind: "kex",
    algs: (m) => [m[2]!],
    note: (m, c) => `\`${m[1]} Temp Key\` is the key exchange: an ephemeral classical (EC)DH key. \`${m[2]}\`: ${short(c, m[2])}.`,
  },
  {
    re: /Peer signature type: (\S+)/,
    kind: "sig",
    algs: (m) => [m[1]!],
    note: (m, c) => `\`Peer signature type\` is how the server signed the handshake with its certificate key. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /Peer signing digest: (\S+)/,
    kind: "hash",
    algs: (m) => [m[1]!],
    note: () => "The hash inside the server's signature. Hashes aren't what Shor breaks; the signature algorithm is on another line.",
  },
  {
    re: /Cipher is (\S+)/,
    kind: "cipher",
    algs: (m) => [m[1]!],
    note: (m, c) => `The TLS 1.3 cipher suite: symmetric cipher and hash only. TLS 1.3 negotiates the key exchange separately. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /SSL handshake has read/,
    kind: "noise",
    note: () => "Byte counts. A hybrid handshake carries about a kilobyte more each way, but this line doesn't name the group.",
  },
  {
    re: /Verification: OK|Verify return code|verify result/,
    kind: "noise",
    note: () => "The certificate chain checked out. That says nothing about the key exchange.",
  },
  {
    re: /^Protocol: TLSv1\.3|^Protocol *: TLSv1\.3/,
    kind: "noise",
    note: () => "The TLS version. Post-quantum key exchange needs TLS 1.3, but this line doesn't say which group.",
  },
  {
    re: /Server public key is/,
    kind: "noise",
    note: () => "The size of the certificate's key: the signature side, and no algorithm named.",
  },
  {
    re: /Client hello/,
    kind: "noise",
    note: () => "The ClientHello leaving. With a hybrid key share it's about 1.2 KB bigger, but the chosen group is printed later.",
  },
  {
    re: /TLS handshake|TLS change cipher|\[\d+ bytes data\]/,
    kind: "noise",
    note: () => "One handshake message going by. curl names the agreed group on the `SSL connection using` line.",
  },
  {
    re: /ALPN/,
    kind: "noise",
    note: () => "ALPN: which HTTP version to speak (h2 or http/1.1). Not crypto.",
  },
  {
    re: /^\*\s+(subject|issuer|start date|expire date):/,
    kind: "noise",
    note: () => "A certificate detail: a name or a date, not an algorithm.",
  },
  // ---------- Certificates, packages, keys ----------
  {
    re: /Signature Algorithm: (\S+)/,
    kind: "sig",
    algs: (m) => [m[1]!],
    note: (m, c) => `How this certificate was signed. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /Public Key Algorithm: (\S+)/,
    kind: "sig",
    algs: (m) => [m[1]!],
    note: (m, c) => `The certificate's public key: a CA's signs certificates, a server's signs the handshake. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /Header V\d (\S+?)\/\S+ Signature/,
    kind: "sig",
    algs: (m) => [m[1]!],
    note: (m, c) => `A package signature. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /(Header|Payload) SHA\d+ digest/,
    kind: "hash",
    algs: () => ["SHA256"],
    note: () => "A plain hash of the package, no key involved. Hashes aren't what Shor breaks.",
  },
  {
    re: /^\s*\{ [^}]*?([A-Za-z0-9-]+)(?:, [A-Za-z0-9-]+)? \} @ \w+/,
    kind: "kem",
    algs: (m) => [kemName(m[0])],
    note: (m, c) => `A KEM this OpenSSL can use. \`${kemName(m[0])}\`: ${short(c, kemName(m[0]))}.`,
  },
  {
    re: /^\d+ SHA256:\S+ \S+ \(([A-Z0-9-]+)\)$/,
    kind: "sig",
    algs: (m) => [m[1]!],
    note: (m, c) => `A host key's fingerprint: a signature key. \`${m[1]}\`: ${short(c, m[1])}.`,
  },
  {
    re: /^\s*(Subject|Issuer): /,
    kind: "noise",
    note: () => "Whose certificate this is. A name, not an algorithm.",
  },
  {
    re: /\.rpm:$/,
    kind: "noise",
    note: () => "Which package. Its signatures are on the lines below.",
  },
  // ---------- Config files ----------
  {
    re: /^\s*#/,
    kind: "noise",
    note: () => "A comment. Fish can't read, but you should: it tells you how old the advice is.",
  },
  {
    re: /^\s*KexAlgorithms\s+(\S+)/i,
    kind: "pin",
    algs: (m) => splitList(m[1]!),
    note: (_m, c, algs) => `\`KexAlgorithms\` pins SSH's key exchange to exactly this list, and ${pinVerdict(c, algs)}.`,
  },
  {
    re: /ssl_ecdh_curve\s+([^;]+);/,
    kind: "pin",
    algs: (m) => splitList(m[1]!),
    note: (_m, c, algs) => `\`ssl_ecdh_curve\` pins nginx's TLS key exchange groups, and ${pinVerdict(c, algs)}.`,
  },
  {
    re: /SSLOpenSSLConfCmd\s+(?:Curves|Groups)\s+(\S+)/,
    kind: "pin",
    algs: (m) => splitList(m[1]!),
    note: (_m, c, algs) => `\`SSLOpenSSLConfCmd Curves\` pins Apache's TLS groups (\`Groups\` is a synonym), and ${pinVerdict(c, algs)}.`,
  },
  {
    re: /ssl-default-bind-curves\s+(\S+)/,
    kind: "pin",
    algs: (m) => splitList(m[1]!),
    note: (_m, c, algs) => `\`ssl-default-bind-curves\` pins HAProxy's TLS groups, and ${pinVerdict(c, algs)}.`,
  },
  {
    re: /-Djdk\.tls\.namedGroups=(\S+)/,
    kind: "pin",
    algs: (m) => splitList(m[1]!),
    note: (_m, c, algs) => `\`jdk.tls.namedGroups\` overrides Java's default TLS groups, and ${pinVerdict(c, algs)}.`,
  },
  {
    re: /^\s*Ciphers\s+(\S+)/i,
    kind: "cipher",
    algs: (m) => splitList(m[1]!),
    note: () => "`Ciphers` lists SSH's symmetric session ciphers. Shor doesn't touch them, and they don't decide the key exchange.",
  },
  {
    re: /^\s*(ssl_ciphers|SSLCipherSuite)\s/i,
    kind: "noise",
    note: () => "Cipher suite choices. In TLS 1.2 a suite also picks the kind of key exchange (ECDHE or plain RSA); the groups, and TLS 1.3's key exchange, are set elsewhere.",
  },
  {
    re: /^\s*HostKeyAlgorithms\s+(\S+)/i,
    kind: "sig",
    algs: (m) => splitList(m[1]!),
    note: () => "Which host key types the server offers: the signature side. Nothing Pcap can harvest, and not what keeps the key exchange classical.",
  },
  {
    re: /ssl_protocols|SSLProtocol/,
    kind: "noise",
    note: () => "Which TLS versions are on. TLS 1.3 is there, which post-quantum key exchange needs; the groups are set elsewhere.",
  },
  {
    re: /ssl_certificate|SSLCertificate/,
    kind: "noise",
    note: () => "Where the certificate and key live. Their type decides the signature, not the key exchange.",
  },
  {
    re: /^\s*(PermitRootLogin|PasswordAuthentication|PubkeyAuthentication|ServerAliveInterval|Host |Match |User[= ]|\[Service\]|\[Unit\]|Description=|Restart=|ssl_session|SSLHonorCipherOrder|listen |server_name|global|bind |defaults|mode |log |ssl-default-bind-options)/i,
    kind: "noise",
    note: () => "Ordinary config. Good hygiene, maybe, but no key exchange choice in it.",
  },
];

/** `{ 2.16.840.1.101.3.4.4.1, id-alg-ml-kem-512, ML-KEM-512, MLKEM512 } @ default` → ML-KEM-512. */
function kemName(line: string): string {
  const names = line
    .replace(/^\s*\{\s*/, "")
    .replace(/\s*\}.*$/, "")
    .split(/,\s*/)
    .filter((n) => !/^[\d.]+$/.test(n) && !n.startsWith("id-") && n !== "rsaEncryption" && n !== "2.5.8.1.1");
  return names[0] ?? line.trim();
}

export function readLine(catalog: Catalog, text: string): LineInfo {
  // `grep -n` prefixes line numbers; they aren't part of the config.
  const body = text.replace(/^\d+:/, "");
  for (const rule of RULES) {
    const m = body.match(rule.re);
    if (!m) continue;
    const algorithms = rule.algs ? rule.algs(m) : [];
    const info: LineInfo = { kind: rule.kind, algorithms, note: rule.note(m, catalog, algorithms) };
    if (rule.kind === "summary") info.kex = algorithms[1];
    return info;
  }
  if (/^\s*-+\s*$/.test(text)) return { kind: "noise", algorithms: [], note: "A separator. Not even a minnow." };
  return { kind: "noise", algorithms: [], note: "Chatter. No algorithm named here." };
}

/** The key exchange a kex or summary line names. */
export function kexOf(info: LineInfo): string | undefined {
  if (info.kind === "kex") return info.algorithms[0];
  if (info.kind === "summary") return info.kex;
  return undefined;
}

/** The status that decides the line's fate against a quantum computer. */
export function lineStatus(catalog: Catalog, info: LineInfo): Status | undefined {
  if (info.kind === "pin") {
    const open = info.algorithms.some((a) => isDefaultKeyword(a) || isSafeStatus(speciesOf(catalog, a)?.status));
    return open ? "hybrid" : "classical";
  }
  const alg = info.kind === "summary" ? info.kex : info.algorithms[0];
  return speciesOf(catalog, alg)?.status;
}
