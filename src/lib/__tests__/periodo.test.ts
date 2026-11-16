import { inicioMaisAntigo, intervaloDoAtalho, periodoNoTeto, somarDias, somarMeses } from "../periodo";

describe("teto de busca de 12 meses (ADM-3)", () => {
  it("soma dias e meses como o Backend (fim de mês cai no último dia)", () => {
    expect(somarDias("2026-11-13", -29)).toBe("2026-10-15");
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(somarMeses("2026-11-14", -12)).toBe("2025-11-14");
    expect(somarMeses("2027-03-31", -1)).toBe("2027-02-28");
    expect(somarMeses("2026-01-15", -1)).toBe("2025-12-15");
  });

  it("o começo mais antigo é 12 meses antes do dia seguinte ao fim", () => {
    expect(inicioMaisAntigo("2026-11-13")).toBe("2025-11-14");
    // 29/02 não existe em 2027: 28/02 + 12 meses daria 28/02/2028, antes do fim; sobe um dia.
    expect(inicioMaisAntigo("2028-02-28")).toBe("2027-03-01");
  });

  it("atalhos de dia, semana e mês terminam hoje", () => {
    expect(intervaloDoAtalho("hoje", "2026-11-13")).toEqual({ de: "2026-11-13", ate: "2026-11-13" });
    expect(intervaloDoAtalho("7dias", "2026-11-13")).toEqual({ de: "2026-11-07", ate: "2026-11-13" });
    expect(intervaloDoAtalho("30dias", "2026-11-13")).toEqual({ de: "2026-10-15", ate: "2026-11-13" });
  });

  it("sem datas vale o padrão de 30 dias até hoje", () => {
    expect(periodoNoTeto(null, null, "2026-11-13")).toEqual({ de: "2026-10-15", ate: "2026-11-13", limitado: false });
    expect(periodoNoTeto(null, "2026-06-30", "2026-11-13")).toEqual({ de: "2026-06-01", ate: "2026-06-30", limitado: false });
  });

  it("dentro do teto passa como veio; acima, o começo sobe e avisa", () => {
    expect(periodoNoTeto("2025-11-14", "2026-11-13", "2026-11-13")).toEqual({ de: "2025-11-14", ate: "2026-11-13", limitado: false });
    expect(periodoNoTeto("2020-01-01", "2026-11-13", "2026-11-13")).toEqual({ de: "2025-11-14", ate: "2026-11-13", limitado: true });
    expect(periodoNoTeto("2020-01-01", null, "2026-11-13")).toEqual({ de: "2025-11-14", ate: "2026-11-13", limitado: true });
  });
});
