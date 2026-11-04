import { api, lerCookie } from "../api";
import { confirmarConfiguracao, entrar, sair, verificarCodigo } from "../auth";
import { modoCookie } from "../config";
import { lerSessao, tokenEmMemoria } from "../session";

// Token da web em cookie HttpOnly (DEC-172/179): a chave local liga o modo; nada de token no sessionStorage.

function resposta(status: number, corpo?: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (corpo === undefined ? "" : JSON.stringify(corpo)),
  } as Response;
}

const fetchMock = jest.fn();
// O jest daqui não tem DOM: um document mínimo, só com a string de cookies.
const doc = { cookie: "" };
(globalThis as { document?: unknown }).document = doc;
const admin = { user: { first_name: "Ana", email: "a@b.c", user_roles: [{ role_type: "ADMIN", is_active: true }] }, tokens: null };

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock;
  sessionStorage.clear();
  doc.cookie = "";
});
afterEach(() => {
  delete process.env.EXPO_PUBLIC_WEB_COOKIE;
});

describe("chave do modo cookie", () => {
  it("só liga com 1; sem a chave fica desligada", () => {
    expect(modoCookie(undefined)).toBe(false);
    expect(modoCookie("0")).toBe(false);
    expect(modoCookie("1")).toBe(true);
    expect(modoCookie()).toBe(false);
  });

  it("lerCookie acha o cookie legível e devolve null quando não há", () => {
    doc.cookie = "outro=1; vupth_csrf=abc%3D1";
    expect(lerCookie("vupth_csrf")).toBe("abc=1");
    expect(lerCookie("nao-existe")).toBeNull();
  });
});

describe("desligado (padrão de hoje)", () => {
  it("sem credentials, sem X-Auth-Mode e sem CSRF", async () => {
    doc.cookie = "vupth_csrf=xyz";
    fetchMock.mockResolvedValue(resposta(200, { ...admin, tokens: { access_token: "A", refresh_token: "R" } }));
    await entrar("a@b.c", "x");
    const init = fetchMock.mock.calls[0][1];
    expect(init.credentials).toBeUndefined();
    expect(init.headers["X-Auth-Mode"]).toBeUndefined();
    expect(init.headers["X-CSRF-Token"]).toBeUndefined();
    expect(lerSessao()?.accessToken).toBe("A");
  });
});

describe("ligado", () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_WEB_COOKIE = "1";
  });

  it("login pede o modo cookie e não guarda token nenhum", async () => {
    fetchMock.mockResolvedValue(resposta(200, admin));
    const s = await entrar("a@b.c", "x");
    const init = fetchMock.mock.calls[0][1];
    expect(init.headers["X-Auth-Mode"]).toBe("cookie");
    expect(init.credentials).toBe("include");
    expect(s).toMatchObject({ accessToken: "", refreshToken: "", cookie: true, nome: "Ana", pendente: true });
    expect(sessionStorage.getItem("vupth-painel:sessao")).not.toContain("tokens");
    expect(lerSessao()).not.toBeNull();
  });

  it("conta que não é admin segue recusada", async () => {
    fetchMock.mockResolvedValue(resposta(200, { ...admin, user: { user_roles: [{ role_type: "CLIENT", is_active: true }] } }));
    await expect(entrar("a@b.c", "x")).rejects.toMatchObject({ code: "NOT_ADMIN" });
  });

  it("pedido sem Authorization; escrita leva o X-CSRF-Token; leitura não", async () => {
    fetchMock.mockResolvedValue(resposta(200, admin));
    await entrar("a@b.c", "x");
    doc.cookie = "vupth_csrf=tok";
    fetchMock.mockResolvedValue(resposta(200, {}));
    await api("/admin/campaigns");
    await api("/admin/x", { method: "PUT", body: {} });
    const [, leitura] = fetchMock.mock.calls[1];
    const [, escrita] = fetchMock.mock.calls[2];
    expect(leitura.headers.Authorization).toBeUndefined();
    expect(leitura.headers["X-CSRF-Token"]).toBeUndefined();
    expect(leitura.credentials).toBe("include");
    expect(escrita.headers["X-CSRF-Token"]).toBe("tok");
  });

  it("escrita sem o cookie vupth_csrf vai sem o cabeçalho (o Backend responde 403)", async () => {
    fetchMock.mockResolvedValue(resposta(200, {}));
    await api("/admin/x", { method: "POST", body: {} });
    expect(fetchMock.mock.calls[0][1].headers["X-CSRF-Token"]).toBeUndefined();
  });

  it("o token do 2º fator fica só na memória, nunca no sessionStorage", async () => {
    fetchMock.mockResolvedValue(resposta(200, admin));
    await entrar("a@b.c", "x");
    fetchMock.mockResolvedValue(resposta(200, { access_token: "PAINEL", expires_in: 900 }));
    await verificarCodigo("123456");
    expect(tokenEmMemoria()).toBe("PAINEL");
    expect(sessionStorage.getItem("vupth-painel:sessao")).not.toContain("PAINEL");
    expect(lerSessao()?.pendente).toBeUndefined();
    fetchMock.mockResolvedValue(resposta(200, {}));
    await api("/admin/campaigns");
    expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe("Bearer PAINEL");

    fetchMock.mockResolvedValue(resposta(200, { access_token: "NOVO", expires_in: 900, recovery_codes: ["A"] }));
    await expect(confirmarConfiguracao("1")).resolves.toEqual(["A"]);
    expect(tokenEmMemoria()).toBe("NOVO");
  });

  it("sair pede o logout ao Backend e limpa a memória; falha do logout não trava", async () => {
    fetchMock.mockResolvedValue(resposta(200, admin));
    await entrar("a@b.c", "x");
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    sair();
    await Promise.resolve();
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toMatch(/\/auth\/web\/logout$/);
    expect(init.method).toBe("POST");
    expect(lerSessao()).toBeNull();
    expect(tokenEmMemoria()).toBeNull();
  });
});
