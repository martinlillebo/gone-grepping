import { describe, expect, it } from "vitest";
import { SPECIES } from "../content/species.ts";
import { lineStatus, readLine } from "./lines.ts";

const read = (l: string) => readLine(SPECIES, l);

describe("readLine", () => {
  it("reads ssh -v", () => {
    expect(read("debug1: kex: algorithm: mlkem768x25519-sha256")).toMatchObject({ kind: "kex", algorithms: ["mlkem768x25519-sha256"] });
    expect(read("debug1: kex: host key algorithm: ssh-ed25519").kind).toBe("sig");
    expect(read("debug1: kex: server->client cipher: aes256-gcm@openssh.com").kind).toBe("cipher");
    expect(read("debug1: SSH2_MSG_KEX_ECDH_REPLY received").kind).toBe("noise");
    expect(read("debug1: Server host key: ssh-ed25519 SHA256:abc").kind).toBe("sig");
  });

  it("reads openssl s_client", () => {
    expect(read("Negotiated TLS1.3 group: X25519MLKEM768")).toMatchObject({ kind: "kex", algorithms: ["X25519MLKEM768"] });
    expect(read("Peer Temp Key: X25519, 253 bits")).toMatchObject({ kind: "kex", algorithms: ["X25519"] });
    expect(read("Peer Temp Key: ECDH, prime256v1, 256 bits")).toMatchObject({ kind: "kex", algorithms: ["prime256v1"] });
    expect(read("Server Temp Key: X25519, 253 bits").kind).toBe("kex");
    expect(read("New, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384").kind).toBe("cipher");
    expect(read("Peer signature type: ecdsa_secp256r1_sha256").kind).toBe("sig");
    expect(read("Peer signing digest: SHA256").kind).toBe("hash");
  });

  it("reads curl's summary line", () => {
    const info = read("* SSL connection using TLSv1.3 / TLS_AES_256_GCM_SHA384 / X25519MLKEM768 / id-ecPublicKey");
    expect(info.kind).toBe("summary");
    expect(info.kex).toBe("X25519MLKEM768");
    expect(lineStatus(SPECIES, info)).toBe("hybrid");
  });

  it("reads pins and decides whether they let a hybrid through", () => {
    const pin = (l: string) => lineStatus(SPECIES, read(l));
    expect(pin("KexAlgorithms curve25519-sha256,ecdh-sha2-nistp256")).toBe("classical");
    expect(pin("kexalgorithms mlkem768x25519-sha256,curve25519-sha256")).toBe("hybrid");
    expect(pin("7:    ssl_ecdh_curve      X25519:prime256v1;")).toBe("classical");
    expect(pin('ssl_ecdh_curve "X25519MLKEM768 / X25519:prime256v1";')).toBe("hybrid");
    expect(pin("shop.conf:7:    ssl_ecdh_curve auto;")).toBe("hybrid");
    expect(pin("SSLOpenSSLConfCmd Curves X25519:secp384r1")).toBe("classical");
    expect(pin("ExecStart=/usr/bin/java -Djdk.tls.namedGroups=x25519,secp256r1 -jar app.jar")).toBe("classical");
    expect(pin("    ssl-default-bind-curves X25519MLKEM768:X25519:P-256")).toBe("hybrid");
  });

  it("reads certificates, packages, KEM lists and key fingerprints", () => {
    expect(read("        Signature Algorithm: ML-DSA-65").algorithms).toEqual(["ML-DSA-65"]);
    expect(read("    Header V6 ML-DSA-87+Ed448/SHA512 Signature, key ID 05707a62: OK").algorithms).toEqual(["ML-DSA-87+Ed448"]);
    expect(read("  { 2.16.840.1.101.3.4.4.1, id-alg-ml-kem-512, ML-KEM-512, MLKEM512 } @ default")).toMatchObject({
      kind: "kem",
      algorithms: ["ML-KEM-512"],
    });
    expect(read("  { 1.2.840.113549.1.1.1, 2.5.8.1.1, RSA, rsaEncryption } @ default").algorithms).toEqual(["RSA"]);
    expect(read("512 SHA256:Wc6tJ1xM9bQe4nPz8kYr2fUa7sGd0hLv5oRi3TqXyAm root@igloo (MLDSA44-ED25519)").algorithms).toEqual(["MLDSA44-ED25519"]);
  });

  it("calls anything else chatter", () => {
    expect(read("---").kind).toBe("noise");
    expect(read("debug1: Connection established.").kind).toBe("noise");
  });
});
