// What Grep-pa asks for, and which lines answer it. A Cast's answer is the unique line that
// matches its Ask (or none, where All clear is allowed); content tests check uniqueness.
import { type Catalog, isSafeStatus, kexOf, lineStatus, readLine, speciesOf } from "./lines.ts";
import type { Ask, Cast, Formerly, Judge, LineInfo } from "./types.ts";

export const ASK_PROMPT: Record<Ask, string> = {
  kex: "Hook the key exchange.",
  sig: "Hook the server's signature: its host key or certificate key.",
  cipher: "Hook the symmetric cipher.",
  harvestable: "Hook what Pcap can harvest now and decrypt later. Nothing? All clear.",
  "classical-pin": "Hook the line that keeps this server classical.",
  "pq-sig": "Hook the post-quantum signature.",
  "pq-kem": "Hook the post-quantum KEM.",
};

/** Short label for the HUD ticket. */
export const ASK_TICKET: Record<Ask, string> = {
  kex: "KEY EXCHANGE",
  sig: "SIGNATURE",
  cipher: "CIPHER",
  harvestable: "HARVESTABLE?",
  "classical-pin": "THE SNAG",
  "pq-sig": "PQ SIGNATURE",
  "pq-kem": "PQ KEM",
};

/** What a right All clear means, per Ask. */
export const ALL_CLEAR_TEXT: Partial<Record<Ask, string>> = {
  harvestable: "Nothing harvestable: the key exchange is hybrid, and signatures and ciphers can't be harvested.",
  "classical-pin": "No snag: nothing here forces a classical key exchange.",
};

export function matches(catalog: Catalog, ask: Ask, info: LineInfo): boolean {
  const status = lineStatus(catalog, info);
  switch (ask) {
    case "kex":
      return info.kind === "kex" || info.kind === "summary";
    case "sig":
      return info.kind === "sig";
    case "cipher":
      return info.kind === "cipher";
    case "harvestable":
      return (info.kind === "kex" || info.kind === "summary") && status === "classical";
    case "classical-pin":
      return info.kind === "pin" && status === "classical";
    case "pq-sig":
      return info.kind === "sig" && (status === "pq" || status === "hybrid");
    case "pq-kem":
      return info.kind === "kem" && status === "pq";
  }
}

/** Indexes of the lines that answer the Cast. */
export function answers(catalog: Catalog, cast: Cast): number[] {
  const out: number[] = [];
  cast.lines.forEach((text, i) => {
    if (matches(catalog, cast.ask, readLine(catalog, text))) out.push(i);
  });
  return out;
}

/** Why a wrongly caught line isn't what was asked for, after its own note. */
export function herringHint(ask: Ask, info: LineInfo): string {
  if (ask === "harvestable") {
    if (info.kind === "kex" || info.kind === "summary") return "This key exchange is hybrid: Pcap's recording stays sealed even after Q-Day.";
    if (info.kind === "sig") return "Signatures only have to hold at the moment they're checked. A recording of one is no use to Pcap.";
    if (info.kind === "cipher") return "Symmetric ciphers aren't what Shor breaks. Pcap needs the key exchange.";
    return "Pcap harvests key exchanges. This isn't one.";
  }
  if (ask === "classical-pin" && info.kind === "pin") return "This pin lets a hybrid through, so it isn't the snag.";
  if (ask === "pq-sig" && info.kind === "sig") return "That's a signature, but a classical one.";
  if (ask === "pq-kem" && info.kind === "kem") return "That's a KEM, but a classical one.";
  if (ask === "kex" && info.kind === "sig") return "Signatures prove who's talking; the key exchange makes the secret.";
  if (ask === "kex" && info.kind === "cipher") return "The cipher uses the secret; the key exchange is what makes it.";
  return "";
}

export interface JudgeQuestion {
  prompt: string;
  options: string[];
  answer: number;
  /** Explanation per option, shown after the answer. */
  why: string[];
}

const FORMERLY: Formerly[] = ["CRYSTALS-Kyber", "CRYSTALS-Dilithium", "SPHINCS+"];

/** The question after a catch, derived from the caught line where possible. */
export function judgeQuestion(catalog: Catalog, judge: Judge, line: string): JudgeQuestion {
  const info = readLine(catalog, line);
  if (judge.type === "custom") {
    return { prompt: judge.prompt, options: judge.options.map((o) => o.text), answer: judge.answer, why: judge.options.map((o) => o.why) };
  }
  if (judge.type === "quantum") {
    const alg = kexOf(info) ?? info.algorithms[0];
    const sp = speciesOf(catalog, alg);
    const safe = isSafeStatus(sp?.status);
    const fact = sp?.fact ?? "";
    return {
      prompt: `\`${alg}\`: will it survive a quantum computer?`,
      options: ["Quantum-safe: hybrid or post-quantum", "Shor-breakable: classical"],
      answer: safe ? 0 : 1,
      why: [fact, fact],
    };
  }
  if (judge.type === "field") {
    const m = line.match(/SSL connection using (\S+) \/ (\S+) \/ (\S+) \/ (\S+)/);
    const fields = m ? [m[1]!, m[2]!, m[3]!, m[4]!] : [];
    const roles = ["the TLS version", "the cipher suite: symmetric", "the key exchange group", "the certificate's key type: the signature side"];
    return {
      prompt: "Which field is the key exchange?",
      options: fields,
      answer: 2,
      why: fields.map((f, i) => `\`${f}\` is ${roles[i]}.`),
    };
  }
  const sp = speciesOf(catalog, info.algorithms[0]);
  const aka = sp?.aka ?? "CRYSTALS-Kyber";
  const names: Record<Formerly, string> = {
    "CRYSTALS-Kyber": "ML-KEM (FIPS 203)",
    "CRYSTALS-Dilithium": "ML-DSA (FIPS 204)",
    "SPHINCS+": "SLH-DSA (FIPS 205)",
  };
  return {
    prompt: `\`${info.algorithms[0]}\`: ${sp?.status === "hybrid" ? "its post-quantum half" : "it"} got a new name when NIST standardised it. What was it called before?`,
    options: FORMERLY,
    answer: FORMERLY.indexOf(aka),
    why: FORMERLY.map((f) => `${f} became ${names[f]}.`),
  };
}
