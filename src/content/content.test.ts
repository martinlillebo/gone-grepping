import { describe, expect, it } from "vitest";
import { answers, judgeQuestion } from "../game/ask.ts";
import { isSafeStatus, kexOf, readLine, speciesOf } from "../game/lines.ts";
import { HOLES } from "./holes.ts";
import { SPECIES } from "./species.ts";

/** The longest banner a fish can tow across the lake. */
const MAX_LINE = 92;
const MAX_LINES = 8;

describe("species", () => {
  it("have unique ids and tokens", () => {
    const ids = SPECIES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    const tokens = SPECIES.flatMap((s) => s.tokens.map((t) => t.toLowerCase()));
    expect(new Set(tokens).size).toBe(tokens.length);
  });

  it("each have a fact, a source and a short line", () => {
    for (const s of SPECIES) {
      expect(s.fact.length, s.id).toBeGreaterThan(40);
      expect(s.fact.length, s.id).toBeLessThanOrEqual(260);
      expect(s.source.url, s.id).toMatch(/^https:\/\//);
      expect(s.short.length, s.id).toBeGreaterThan(10);
    }
  });

  it("classical public-key algorithms are never called safe, symmetric ones never breakable", () => {
    for (const name of ["curve25519-sha256", "X25519", "ecdh-sha2-nistp256", "ssh-ed25519", "RSA", "ecdsa-with-SHA256", "prime256v1"]) {
      expect(speciesOf(SPECIES, name)?.status, name).toBe("classical");
    }
    for (const name of ["mlkem768x25519-sha256", "X25519MLKEM768", "sntrup761x25519-sha512@openssh.com", "SecP256r1MLKEM768"]) {
      expect(speciesOf(SPECIES, name)?.status, name).toBe("hybrid");
    }
    for (const name of ["TLS_AES_256_GCM_SHA384", "aes256-gcm@openssh.com", "chacha20-poly1305@openssh.com"]) {
      expect(speciesOf(SPECIES, name)?.status, name).toBe("symmetric");
    }
  });

  it("the renamed standards remember their old names", () => {
    expect(speciesOf(SPECIES, "ML-KEM-768")?.aka).toBe("CRYSTALS-Kyber");
    expect(speciesOf(SPECIES, "ML-DSA-65")?.aka).toBe("CRYSTALS-Dilithium");
    expect(speciesOf(SPECIES, "SLH-DSA-SHA2-128s")?.aka).toBe("SPHINCS+");
  });

  it("every species can be caught somewhere on the lake", () => {
    const seen = new Set<string>();
    for (const h of HOLES)
      for (const c of h.casts)
        for (const l of c.lines) for (const a of readLine(SPECIES, l).algorithms) seen.add(speciesOf(SPECIES, a)?.id ?? "");
    for (const s of SPECIES) expect(seen.has(s.id), s.id).toBe(true);
  });
});

describe("holes", () => {
  it("are numbered in order with unique ids", () => {
    HOLES.forEach((h, i) => expect(h.number).toBe(i + 1));
    expect(new Set(HOLES.map((h) => h.id)).size).toBe(HOLES.length);
  });

  it("each teach in a few lines and leave a field note", () => {
    for (const h of HOLES) {
      expect(h.intro.length, h.id).toBeGreaterThan(0);
      expect(h.intro.length, h.id).toBeLessThanOrEqual(5);
      for (const s of h.intro) expect(s.text.length, h.id).toBeLessThanOrEqual(220);
      expect(h.fieldNote.command.length, h.id).toBeGreaterThan(5);
      expect(h.casts.length, h.id).toBeGreaterThanOrEqual(4);
    }
  });

  for (const h of HOLES) {
    describe(h.title, () => {
      h.casts.forEach((cast, ci) => {
        const name = `${h.id} cast ${ci + 1}`;

        it(`${name} fits the lake`, () => {
          expect(cast.lines.length).toBeGreaterThanOrEqual(3);
          expect(cast.lines.length).toBeLessThanOrEqual(MAX_LINES);
          for (const l of cast.lines) expect(l.trim().length, l).toBeLessThanOrEqual(MAX_LINE);
        });

        it(`${name} has exactly one answer, or none where All clear is allowed`, () => {
          const a = answers(SPECIES, cast);
          if (h.allClear) expect(a.length).toBeLessThanOrEqual(1);
          else expect(a.length).toBe(1);
        });

        it(`${name} names only algorithms the Catch log knows, on lines that say what they are`, () => {
          for (const l of cast.lines) {
            const info = readLine(SPECIES, l);
            for (const alg of info.algorithms) {
              if (/^(auto|default)$/i.test(alg)) continue;
              expect(speciesOf(SPECIES, alg), `${alg} in "${l}"`).toBeDefined();
            }
            if (info.kind === "noise") {
              // A noise line must not carry a species name: a learner would rightly hook it.
              for (const s of SPECIES)
                for (const t of s.tokens) {
                  if (t.length < 4) continue;
                  expect(l.includes(t), `noise line names ${t}: "${l}"`).toBe(false);
                }
            }
            expect(info.note.length).toBeGreaterThan(10);
          }
        });

        if (cast.judge) {
          it(`${name} judge has a valid answer`, () => {
            const a = answers(SPECIES, cast);
            expect(a.length).toBe(1);
            const q = judgeQuestion(SPECIES, cast.judge!, cast.lines[a[0]!]!);
            expect(q.options.length).toBeGreaterThanOrEqual(2);
            expect(q.answer).toBeGreaterThanOrEqual(0);
            expect(q.answer).toBeLessThan(q.options.length);
            expect(q.why.length).toBe(q.options.length);
            if (cast.judge!.type === "quantum") {
              const info = readLine(SPECIES, cast.lines[a[0]!]!);
              const safe = isSafeStatus(speciesOf(SPECIES, kexOf(info) ?? info.algorithms[0])?.status);
              expect(q.answer).toBe(safe ? 0 : 1);
            }
          });
        }
      });

      it("mixes answers: not every judged cast has the same verdict", () => {
        const verdicts = h.casts
          .filter((c) => c.judge?.type === "quantum")
          .map((c) => judgeQuestion(SPECIES, c.judge!, c.lines[answers(SPECIES, c)[0]!]!).answer);
        if (verdicts.length >= 3) expect(new Set(verdicts).size).toBe(2);
      });

      if (h.allClear) {
        it("has at least one All clear and one catch", () => {
          const counts = h.casts.map((c) => answers(SPECIES, c).length);
          expect(counts).toContain(0);
          expect(counts).toContain(1);
        });
      }
    });
  }
});
