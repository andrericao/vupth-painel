import { readFileSync } from "fs";
import { join } from "path";

// ADM tema-claro-sem-piscar: o tema salvo vai ao <html> antes da primeira pintura.
const PUBLIC = join(__dirname, "..", "..", "public");
const html = readFileSync(join(PUBLIC, "index.html"), "utf8");
const temaJs = readFileSync(join(PUBLIC, "tema.js"), "utf8");
const headers = readFileSync(join(PUBLIC, "_headers"), "utf8");

function rodarTemaJs(guardado: string | null, falhar = false) {
  const atributos = new Map<string, string>();
  const documento = { documentElement: { setAttribute: (k: string, v: string) => atributos.set(k, v) } };
  const storage = {
    getItem: () => {
      if (falhar) throw new Error("sem storage");
      return guardado;
    },
  };
  new Function("localStorage", "document", temaJs)(storage, documento);
  return atributos.get("data-tema") ?? null;
}

describe("tema sem piscar", () => {
  it("a CSP bloqueia script inline, então o index.html não tem nenhum", () => {
    expect(headers).toMatch(/script-src 'self';/);
    const scripts = html.match(/<script\b[^>]*>/gi) ?? [];
    expect(scripts.length).toBeGreaterThan(0);
    scripts.forEach((s) => expect(s).toMatch(/\bsrc="/i));
  });

  it("o tema.js entra no <head>, sem async nem defer", () => {
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain('<script src="/tema.js"></script>');
  });

  it("aplica o claro e o escuro salvos e deixa o sistema sem atributo", () => {
    expect(rodarTemaJs("claro")).toBe("claro");
    expect(rodarTemaJs("escuro")).toBe("escuro");
    expect(rodarTemaJs(null)).toBeNull();
    expect(rodarTemaJs("qualquer")).toBeNull();
  });

  it("sem storage (janela privada) não quebra", () => {
    expect(rodarTemaJs(null, true)).toBeNull();
  });

  it("usa a mesma chave do escolhaDeTema", () => {
    expect(temaJs).toContain('"vupth-painel:tema"');
  });
});
