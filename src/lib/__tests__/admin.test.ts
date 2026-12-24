import * as api from "../api";
import {
  lerAlertas,
  lerFinanceiro,
  lerOverview,
  lerSerie,
  listarAPagar,
  listarAuditoria,
  listarLojas,
  listarPremios,
  listarSuporte,
  listarUsuarios,
  marcarCampanhaPaga,
  marcarPessoaPaga,
  mascararEmail,
  podeVer,
  variacao,
} from "../admin";
import { guardarPermissoes, lerSessao, salvarSessao } from "../session";

jest.mock("../api");
const chamar = api.api as jest.Mock;

describe("admin", () => {
  beforeEach(() => chamar.mockResolvedValue({}));

  it("a pagar lista e paga só a semana fechada (DEC-404)", async () => {
    await listarAPagar();
    expect(chamar).toHaveBeenLastCalledWith("/admin/referrals/payouts?closed_week=true");
    await marcarPessoaPaga("p1", "", 15);
    expect(chamar).toHaveBeenLastCalledWith("/admin/referrals/payouts/p1/paid?closed_week=true", { method: "POST", body: { expected_amount: 15 } });
    await marcarCampanhaPaga("c1", "p1", "E1", 10);
    expect(chamar).toHaveBeenLastCalledWith("/admin/referrals/payouts/c1/p1/paid?closed_week=true", { method: "POST", body: { note: "E1", expected_amount: 10 } });
  });

  it("monta as consultas de leitura", async () => {
    await lerOverview();
    expect(chamar).toHaveBeenLastCalledWith("/admin/overview");
    await lerSerie("cuts", "hour");
    expect(chamar).toHaveBeenLastCalledWith("/admin/series?metric=cuts&granularity=hour");
    await lerFinanceiro();
    expect(chamar).toHaveBeenLastCalledWith("/admin/finance");
    await lerFinanceiro("a", "b");
    expect(chamar).toHaveBeenLastCalledWith("/admin/finance?from=a&to=b");
    await lerAlertas(72);
    expect(chamar).toHaveBeenLastCalledWith("/admin/alerts?hours=72");
    await listarUsuarios(" ana ", 2);
    expect(chamar).toHaveBeenLastCalledWith("/admin/users?q=ana&page=2&size=25");
    await listarLojas("", 0);
    expect(chamar).toHaveBeenLastCalledWith("/admin/establishments?page=0&size=25");
    await listarSuporte(3);
    expect(chamar).toHaveBeenLastCalledWith("/admin/support/messages?page=3&size=25");
    await listarAuditoria(1);
    expect(chamar).toHaveBeenLastCalledWith("/admin/audit?page=1&size=25");
  });

  it("listarPremios só manda include_test quando ligado: sem ele, o prêmio de teste fica fora", async () => {
    await listarPremios({ include_test: false });
    expect(chamar).toHaveBeenLastCalledWith("/admin/referrals/credits");
    await listarPremios({ from: "a", to: "b", status: "PAID", include_test: true });
    expect(chamar).toHaveBeenLastCalledWith("/admin/referrals/credits?from=a&to=b&status=PAID&include_test=true");
  });

  it("mascararEmail: primeira letra e o domínio; sem arroba, tudo escondido", () => {
    expect(mascararEmail("ana@gmail.com")).toBe("a***@gmail.com");
    expect(mascararEmail("sem-arroba")).toBe("***");
  });

  it("variacao: igual, mais e menos", () => {
    expect(variacao(3, 3)).toBe("igual");
    expect(variacao(5, 3)).toBe("+2");
    expect(variacao(1, 3)).toBe("−2");
    expect(variacao(10.5, 10)).toBe("+0,5");
  });

  it("podeVer: sem lista vê tudo; com lista, só a permissão da tela", () => {
    expect(podeVer("/usuarios")).toBe(true);
    expect(podeVer("/usuarios", ["OVERVIEW"])).toBe(false);
    expect(podeVer("/", ["OVERVIEW"])).toBe(true);
    expect(podeVer("/desconhecida", [])).toBe(true);
  });

  it("guarda as permissões na sessão", () => {
    guardarPermissoes(["X"]);
    expect(lerSessao()).toBeNull();
    salvarSessao({ accessToken: "t", refreshToken: "r", nome: "A", email: "a@x.com" });
    guardarPermissoes(["OVERVIEW", "USERS"]);
    expect(lerSessao()?.permissoes).toEqual(["OVERVIEW", "USERS"]);
  });
});
