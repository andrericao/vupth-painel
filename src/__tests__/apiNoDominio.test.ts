import { readFileSync } from "fs";
import { join } from "path";

import { API_URLS, apiBaseUrl } from "../lib/config";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { conferirAmbiente } = require("../../scripts/conferir-ambiente.js");

// ADM api-no-dominio-no-painel (DEC-180, 05/11): painel.vupth.com chamava o staging porque o build
// saiu sem EXPO_PUBLIC_API_ENV. Produção fala com https://api.vupth.com, e o CSP precisa deixar.
const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

describe("API de produção no domínio próprio", () => {
  it("o ambiente prod aponta para https://api.vupth.com; sem variável, staging", () => {
    expect(API_URLS.prod).toBe("https://api.vupth.com");
    expect(apiBaseUrl("prod")).toBe("https://api.vupth.com");
    expect(apiBaseUrl(undefined)).toBe(API_URLS.staging);
  });

  it("o connect-src do CSP libera api.vupth.com e o staging", () => {
    const csp = ler("public/_headers");
    expect(csp).toMatch(/connect-src [^;]*https:\/\/api\.vupth\.com/);
    expect(csp).toMatch(/connect-src [^;]*https:\/\/vupth-backend-ia\.onrender\.com/);
  });

  it("o build:web confere o ambiente antes", () => {
    expect(JSON.parse(ler("package.json")).scripts["prebuild:web"]).toBe("node scripts/conferir-ambiente.js");
  });
});

describe("conferirAmbiente", () => {
  it("na main sem prod, o build falha", () => {
    expect(conferirAmbiente({ CF_PAGES_BRANCH: "main" }).ok).toBe(false);
    expect(conferirAmbiente({ CF_PAGES_BRANCH: "main", EXPO_PUBLIC_API_ENV: "staging" }).ok).toBe(false);
  });

  it("na main com prod, passa", () => {
    expect(conferirAmbiente({ CF_PAGES_BRANCH: "main", EXPO_PUBLIC_API_ENV: "prod" })).toEqual({ ok: true, mensagem: "API do Painel: prod." });
  });

  it("fora da main sem a variável, só avisa (prévia no staging)", () => {
    const r = conferirAmbiente({ CF_PAGES_BRANCH: "dev" });
    expect(r.ok).toBe(true);
    expect(r.mensagem).toMatch(/staging/);
  });
});
