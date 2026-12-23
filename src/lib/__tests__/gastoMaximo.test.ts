import { formularioVazio, gastoMaximo } from "../campaigns";

describe("gasto máximo do cupom (DEC-312)", () => {
  it.each([
    ["valor × limite", { valor: "10,00", limite: "50" }, 0, 500],
    ["editando, só as vagas que restam", { valor: "10,00", limite: "50" }, 20, 300],
    ["o teto, se for menor", { valor: "10,00", limite: "50", teto: "200,00" }, 0, 200],
    ["só o teto, com desconto em %", { beneficio: "porcento", valor: "10", limite: "50", teto: "200,00" }, 0, 200],
    ["sem limite e sem teto, não dá para saber", { valor: "10,00" }, 0, null],
    ["em % sem teto, não dá para saber", { beneficio: "porcento", valor: "10", limite: "50" }, 0, null],
    ["bonificação não é cupom", { modo: "link", valor: "10,00", limite: "50" }, 0, null],
  ] as const)("%s", (_, x, jaAceitaram, esperado) => {
    expect(gastoMaximo({ ...formularioVazio("2026-10-16"), beneficio: "reais", ...x }, jaAceitaram)).toBe(esperado);
  });
});
