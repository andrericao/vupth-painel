import {
  custoPorMes,
  custoTotalPorMes,
  descontoEmReais,
  ganhoPorServico,
  guardarCustos,
  lerCustos,
  numeroDoCampo,
  pontoDeEquilibrio,
  simularDesconto,
  simularFidelidade,
  type Custo,
} from "../calculadora";

const custo = (extra: Partial<Custo>): Custo => ({ nome: "x", valor: 120, periodicidade: "mensal", moeda: "BRL", ...extra });

describe("calculadora", () => {
  it("lê o campo em português", () => {
    expect(numeroDoCampo("1.234,56")).toBe(1234.56);
    expect(numeroDoCampo("2,5")).toBe(2.5);
    expect(numeroDoCampo("")).toBe(0);
    expect(numeroDoCampo("abc")).toBe(0);
  });

  it("converte cada periodicidade e moeda para reais por mês", () => {
    expect(custoPorMes(custo({}), 5, 12)).toBe(120);
    expect(custoPorMes(custo({ periodicidade: "anual" }), 5, 12)).toBe(10);
    expect(custoPorMes(custo({ periodicidade: "unica" }), 5, 24)).toBe(5);
    expect(custoPorMes(custo({ periodicidade: "unica" }), 5, 0)).toBe(0);
    expect(custoPorMes(custo({ moeda: "USD", valor: 10 }), 5, 12)).toBe(50);
    expect(custoTotalPorMes([custo({}), custo({ periodicidade: "anual" })], 5, 12)).toBe(130);
  });

  it("ganho por serviço e ponto de equilíbrio", () => {
    expect(ganhoPorServico(50, 2, 0.5, 0.5)).toBe(2);
    expect(pontoDeEquilibrio(100, 2)).toBe(50);
    expect(pontoDeEquilibrio(101, 2)).toBe(51);
    expect(pontoDeEquilibrio(100, 0)).toBeNull();
  });

  it("desconto em % é sobre o preço; a simulação diz quantos serviços a mais", () => {
    expect(descontoEmReais("porcento", 1, 50)).toBe(0.5);
    expect(descontoEmReais("reais", 1, 50)).toBe(1);
    expect(simularDesconto(100, 2, 1)).toEqual({ ganho: 1, servicos: 100, aMais: 50 });
    expect(simularDesconto(100, 2, 2)).toBeNull();
  });

  it("fidelidade: 10 cortes iguais pagam 20% de um corte", () => {
    const r = simularFidelidade({ cortes: 10, desconto: 10, preco: 50, percentual: 2, cortesPorMes: 2 });
    expect(r.receita).toBeCloseTo(10);
    expect(r.saldo).toBeCloseTo(0);
    expect(r.descontoPercentual).toBeCloseTo(20);
    expect(r.cortesMinimos).toBe(10);
    expect(r.mesesAteODesconto).toBe(5);
  });

  it("custos guardados: conteúdo estragado ou storage bloqueado começam do zero", () => {
    const zero = { linhas: [], cotacao: "", meses: "12" };
    const chave = "vupth-painel:calculadora-custos";
    localStorage.clear();
    expect(lerCustos()).toEqual(zero);
    localStorage.setItem(chave, "{estragado");
    expect(lerCustos()).toEqual(zero);
    localStorage.setItem(chave, JSON.stringify({ linhas: "x" }));
    expect(lerCustos()).toEqual(zero);
    const boa = { id: 1, nome: "a", valor: "1,00", periodicidade: "anual", moeda: "USD" };
    localStorage.setItem(chave, JSON.stringify({ linhas: [boa, { id: 2 }, null], cotacao: 5, meses: "6" }));
    expect(lerCustos()).toEqual({ linhas: [boa], cotacao: "", meses: "6" });
    const ler = jest.spyOn(localStorage, "getItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    const gravar = jest.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("bloqueado");
    });
    expect(lerCustos()).toEqual(zero);
    expect(() => guardarCustos(zero)).not.toThrow();
    ler.mockRestore();
    gravar.mockRestore();
    localStorage.clear();
  });

  it("fidelidade sem preço nem frequência não divide por zero", () => {
    const r = simularFidelidade({ cortes: 10, desconto: 10, preco: 0, percentual: 2, cortesPorMes: 0 });
    expect(r.descontoPercentual).toBe(0);
    expect(r.cortesMinimos).toBeNull();
    expect(r.mesesAteODesconto).toBeNull();
  });
});
