import { readFileSync } from "node:fs";
import { join } from "node:path";

const ler = (nome: string) => readFileSync(join(__dirname, "../../public", nome), "utf8");

/** Os cabeçalhos de um bloco do _headers, sem os comentários. */
function bloco(rota: string): Record<string, string> {
  const linhas = ler("_headers").split("\n");
  const resto = linhas.slice(linhas.indexOf(rota) + 1);
  const fim = resto.findIndex((l) => l !== "" && !l.startsWith(" "));
  return Object.fromEntries(
    resto
      .slice(0, fim < 0 ? undefined : fim)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"))
      .map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1).trim()]),
  );
}

describe("cabeçalhos de segurança do Painel (S12, DEC-81)", () => {
  const todas = bloco("/*");
  const csp = Object.fromEntries(
    (todas["Content-Security-Policy"] ?? "").split(";").map((d) => {
      const [nome, ...valores] = d.trim().split(/\s+/);
      return [nome, valores.join(" ")];
    }),
  );

  it.each([
    ["X-Frame-Options", "DENY"],
    ["X-Content-Type-Options", "nosniff"],
    ["Referrer-Policy", "strict-origin-when-cross-origin"],
    ["Permissions-Policy", "geolocation=(), camera=(), microphone=()"],
    ["X-Robots-Tag", "noindex, nofollow"],
  ])("toda página manda %s", (nome, valor) => expect(todas[nome]).toBe(valor));

  it("HTTPS obrigatório por pelo menos um ano", () => {
    expect(Number(/max-age=(\d+)/.exec(todas["Strict-Transport-Security"])?.[1])).toBeGreaterThanOrEqual(31536000);
  });

  it.each([
    ["frame-ancestors", "'none'"],
    ["default-src", "'self'"],
    ["script-src", "'self'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
  ])("a política de conteúdo limita %s", (diretiva, valor) => expect(csp[diretiva]).toBe(valor));

  it("o index nunca fica em cache, para a correção chegar na hora", () => {
    expect(bloco("/")["Cache-Control"]).toBe("no-cache");
    expect(bloco("/index.html")["Cache-Control"]).toBe("no-cache");
  });

  it("toda rota cai no index, sem mandar para outro endereço", () => {
    const regras = ler("_redirects").split("\n").filter((l) => l.trim() && !l.startsWith("#"));
    expect(regras.map((l) => l.trim().split(/\s+/))).toEqual([["/*", "/index.html", "200"]]);
  });
});
