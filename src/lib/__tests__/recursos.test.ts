import * as api from "../api";
import { lerHistoricoDoRecurso, listaDeTexto, listarRecursos, mesmaRegra, resumoDaRegra, salvarRecurso, validarRegra, type Regra } from "../recursos";

jest.mock("../api");
const chamar = api.api as jest.Mock;

const regra: Regra = { enabled: false, percent: 0, profiles: [], regions: [], accounts: [] };
const UM_ID = "11111111-2222-3333-4444-555555555555";

describe("recursos", () => {
  beforeEach(() => chamar.mockResolvedValue([]));

  it("monta as rotas; o PUT leva a regra inteira, o motivo e o código", async () => {
    await listarRecursos();
    expect(chamar).toHaveBeenLastCalledWith("/admin/app-features");
    await lerHistoricoDoRecurso("recurso_base");
    expect(chamar).toHaveBeenLastCalledWith("/admin/app-features/recurso_base/history");
    await salvarRecurso("recurso_base", { ...regra, enabled: true }, " teste ", " 123456 ");
    expect(chamar).toHaveBeenLastCalledWith("/admin/app-features/recurso_base", {
      method: "PUT",
      body: { enabled: true, percent: 0, profiles: [], regions: [], accounts: [], reason: "teste", totp: "123456" },
    });
  });

  it("listaDeTexto separa por vírgula ou linha, sem vazio nem repetido", () => {
    expect(listaDeTexto(" SP, Campinas\nSP,, ")).toEqual(["SP", "Campinas"]);
    expect(listaDeTexto("")).toEqual([]);
  });

  it("validarRegra aponta cada campo", () => {
    expect(validarRegra({ percent: "100", regions: "SP", accounts: UM_ID, reason: "ok" })).toEqual({});
    const erros = validarRegra({ percent: "101", regions: "x".repeat(61), accounts: "abc", reason: "  " });
    expect(Object.keys(erros).sort()).toEqual(["accounts", "percent", "reason", "regions"]);
    expect(validarRegra({ percent: "1.5", regions: "", accounts: "", reason: "ok" }).percent).toBeTruthy();
  });

  it("mesmaRegra não liga para a ordem das listas", () => {
    expect(mesmaRegra({ ...regra, regions: ["SP", "RJ"] }, { ...regra, regions: ["RJ", "SP"] })).toBe(true);
    expect(mesmaRegra(regra, { ...regra, percent: 1 })).toBe(false);
  });

  it("resumoDaRegra diz a regra em uma linha", () => {
    expect(resumoDaRegra(regra)).toBe("Desligada · 0% · todos os perfis · todas as regiões · 0 contas");
    expect(resumoDaRegra({ enabled: true, percent: 50, profiles: ["CLIENT", "PROFESSIONAL"], regions: ["SP"], accounts: [UM_ID] })).toBe(
      "Ligada · 50% · Cliente, Profissional · SP · 1 conta",
    );
  });
});
