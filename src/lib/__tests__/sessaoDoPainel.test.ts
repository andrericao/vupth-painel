import { api, renovarSessao } from "../api";
import { entrar, lerDuracaoDaSessao, mudarDuracaoDaSessao, rotuloDaDuracao, sair, verificarCodigo } from "../auth";
import { FOLGA_MS, lerSessao, limparSessao, precisaRenovar, tokenEmMemoria, type Sessao } from "../session";

// Sessão configurável do painel (BAK sessao-configuravel-do-painel, 7a05de0): o refresh renova o token de 15 min.

function resposta(status: number, corpo?: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => (corpo === undefined ? "" : JSON.stringify(corpo)),
  } as Response;
}

const fetchMock = jest.fn();
const doc = { cookie: "" };
(globalThis as { document?: unknown }).document = doc;
const admin = {
  user: { first_name: "Ana", email: "a@b.c", user_roles: [{ role_type: "ADMIN", is_active: true }] },
  tokens: { access_token: "A", refresh_token: "R" },
};
const comSessao = { access_token: "P1", expires_in: 900, refresh_token: "S1", session_expires_in: 28800 };

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock;
  sessionStorage.clear();
  limparSessao();
  doc.cookie = "";
});
afterEach(() => {
  delete process.env.EXPO_PUBLIC_WEB_COOKIE;
  jest.useRealTimers();
});

async function entrouComCodigo(token = comSessao) {
  fetchMock.mockResolvedValueOnce(resposta(200, admin));
  await entrar("a@b.c", "x");
  fetchMock.mockResolvedValueOnce(resposta(200, token));
  await verificarCodigo("123456");
}

const chamada = (i: number) => fetchMock.mock.calls[i] as [string, RequestInit & { headers: Record<string, string> }];

/** Avança o relógio para depois dos 15 min do token, sem passar do fim da sessão. */
function tokenVenceu() {
  jest.useFakeTimers({ now: Date.now() + 15 * 60 * 1000 });
}

describe("entrada com a sessão configurável", () => {
  it("guarda o refresh do painel e a sessão dura o tempo parado, não os 15 min do token", async () => {
    const antes = Date.now();
    await entrouComCodigo();
    const s = lerSessao() as Sessao;
    expect(s).toMatchObject({ accessToken: "P1", refreshDoPainel: "S1", renovavel: true });
    expect(s.pendente).toBeUndefined();
    expect(s.expiraEm).toBeGreaterThanOrEqual(antes + 28800 * 1000);
    expect(s.tokenExpiraEm).toBeLessThan(antes + 901 * 1000);
  });

  it("Backend sem o refresh (antes do 7a05de0): a sessão segue os 15 min e não tenta renovar", async () => {
    await entrouComCodigo({ access_token: "P1", expires_in: 900 } as typeof comSessao);
    expect(lerSessao()?.renovavel).toBeUndefined();
    tokenVenceu();
    expect(lerSessao()).toBeNull();
  });
});

describe("renovação", () => {
  it("token perto de vencer: renova antes do pedido e guarda o refresh novo", async () => {
    await entrouComCodigo();
    tokenVenceu();
    fetchMock.mockResolvedValueOnce(resposta(200, { ...comSessao, access_token: "P2", refresh_token: "S2" }));
    fetchMock.mockResolvedValueOnce(resposta(200, { ok: true }));
    await api("/admin/campaigns");
    const [url, init] = chamada(2);
    expect(url).toMatch(/\/admin\/auth\/refresh$/);
    expect(JSON.parse(init.body as string)).toEqual({ refresh_token: "S1" });
    expect(init.headers.Authorization).toBeUndefined();
    expect(chamada(3)[1].headers.Authorization).toBe("Bearer P2");
    expect(lerSessao()).toMatchObject({ accessToken: "P2", refreshDoPainel: "S2" });
  });

  it("duas abas: resposta sem refresh_token mantém o que já havia", async () => {
    await entrouComCodigo();
    fetchMock.mockResolvedValueOnce(resposta(200, { access_token: "P2", expires_in: 900, session_expires_in: 28800 }));
    await renovarSessao();
    expect(lerSessao()).toMatchObject({ accessToken: "P2", refreshDoPainel: "S1" });
  });

  it("pedidos ao mesmo tempo fazem uma renovação só", async () => {
    await entrouComCodigo();
    tokenVenceu();
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/admin/auth/refresh") ? resposta(200, { ...comSessao, access_token: "P2" }) : resposta(200, {}),
    );
    await Promise.all([api("/admin/a"), api("/admin/b"), api("/admin/c")]);
    const renovacoes = fetchMock.mock.calls.filter(([u]) => String(u).endsWith("/admin/auth/refresh"));
    expect(renovacoes).toHaveLength(1);
  });

  it("sessão terminada (ADMIN_SESSION_EXPIRED) limpa e pede para entrar de novo", async () => {
    await entrouComCodigo();
    tokenVenceu();
    fetchMock.mockResolvedValueOnce(resposta(401, { code: "ADMIN_SESSION_EXPIRED", message: "x" }));
    await expect(api("/admin/campaigns")).rejects.toMatchObject({
      status: 401,
      code: "ADMIN_SESSION_EXPIRED",
      message: "Sua sessão acabou. Entre de novo.",
    });
    expect(lerSessao()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("sem conexão na renovação: o erro sobe e a sessão fica", async () => {
    await entrouComCodigo();
    fetchMock.mockRejectedValueOnce(new Error("rede"));
    await expect(renovarSessao()).rejects.toMatchObject({ status: 0 });
    expect(lerSessao()).not.toBeNull();
  });

  it("sem sessão, renovar não pede nada", async () => {
    await renovarSessao();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("401 no meio da sessão: renova uma vez e repete o pedido", async () => {
    await entrouComCodigo();
    fetchMock
      .mockResolvedValueOnce(resposta(401, { code: "TOKEN_EXPIRED" }))
      .mockResolvedValueOnce(resposta(200, { ...comSessao, access_token: "P2" }))
      .mockResolvedValueOnce(resposta(200, { lista: [] }));
    await expect(api("/admin/campaigns")).resolves.toEqual({ lista: [] });
    expect(chamada(4)[1].headers.Authorization).toBe("Bearer P2");
  });

  it("401 de novo depois de renovar: limpa a sessão", async () => {
    await entrouComCodigo();
    fetchMock
      .mockResolvedValueOnce(resposta(401, {}))
      .mockResolvedValueOnce(resposta(200, { ...comSessao, access_token: "P2" }))
      .mockResolvedValueOnce(resposta(401, {}));
    await expect(api("/admin/campaigns")).rejects.toMatchObject({ status: 401 });
    expect(lerSessao()).toBeNull();
  });

  it("outro erro depois de renovar sobe sem limpar", async () => {
    await entrouComCodigo();
    fetchMock
      .mockResolvedValueOnce(resposta(401, {}))
      .mockResolvedValueOnce(resposta(200, { ...comSessao, access_token: "P2" }))
      .mockResolvedValueOnce(resposta(500, {}));
    await expect(api("/admin/campaigns")).rejects.toMatchObject({ status: 500 });
    expect(lerSessao()).not.toBeNull();
  });

  it("401 de sessão encerrada numa rota comum não tenta renovar", async () => {
    await entrouComCodigo();
    fetchMock.mockResolvedValueOnce(resposta(401, { code: "ADMIN_SESSION_INVALID" }));
    await expect(api("/admin/campaigns")).rejects.toMatchObject({ code: "ADMIN_SESSION_INVALID" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(lerSessao()).toBeNull();
  });

  it("código errado do 2º fator não derruba nem renova", async () => {
    await entrouComCodigo();
    fetchMock.mockResolvedValueOnce(resposta(401, { code: "ADMIN_TOTP_INVALID" }));
    await expect(api("/admin/resources", { method: "PUT", body: {} })).rejects.toMatchObject({ code: "ADMIN_TOTP_INVALID" });
    expect(lerSessao()).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

describe("precisaRenovar", () => {
  const base: Sessao = { accessToken: "P", nome: "", email: "", expiraEm: 0, renovavel: true };
  it("só com sessão renovável, liberada e com refresh", () => {
    expect(precisaRenovar(null)).toBe(false);
    expect(precisaRenovar({ ...base, pendente: true, refreshDoPainel: "S" }, 0)).toBe(false);
    expect(precisaRenovar({ ...base, renovavel: undefined, refreshDoPainel: "S" }, 0)).toBe(false);
    expect(precisaRenovar(base, 0)).toBe(false);
    expect(precisaRenovar({ ...base, refreshDoPainel: "S", tokenExpiraEm: 10 * FOLGA_MS }, 0)).toBe(false);
    expect(precisaRenovar({ ...base, refreshDoPainel: "S", tokenExpiraEm: FOLGA_MS }, 0)).toBe(true);
    expect(precisaRenovar({ ...base, refreshDoPainel: "S" }, 0)).toBe(true);
  });

  it("modo cookie sem o token na memória (aba recarregada) renova", () => {
    expect(precisaRenovar({ ...base, cookie: true, tokenExpiraEm: 10 * FOLGA_MS }, 0)).toBe(true);
  });
});

describe("modo cookie", () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_WEB_COOKIE = "1";
  });

  it("o refresh fica no cookie: nada no corpo, X-Auth-Mode e CSRF no pedido, token só na memória", async () => {
    fetchMock.mockResolvedValueOnce(resposta(200, { user: admin.user }));
    await entrar("a@b.c", "x");
    fetchMock.mockResolvedValueOnce(resposta(200, { access_token: "P1", expires_in: 900, session_expires_in: 28800 }));
    await verificarCodigo("123456");
    expect(chamada(1)[1].headers["X-Auth-Mode"]).toBe("cookie");
    expect(lerSessao()).toMatchObject({ renovavel: true, accessToken: "" });
    expect(lerSessao()?.refreshDoPainel).toBeUndefined();

    doc.cookie = "vupth_csrf=tok";
    fetchMock.mockResolvedValueOnce(resposta(200, { access_token: "P2", expires_in: 900, session_expires_in: 28800 }));
    await renovarSessao();
    const [url, init] = chamada(2);
    expect(url).toMatch(/\/admin\/auth\/refresh$/);
    expect(init.body).toBeUndefined();
    expect(init.headers["X-Auth-Mode"]).toBe("cookie");
    expect(init.headers["X-CSRF-Token"]).toBe("tok");
    expect(tokenEmMemoria()).toBe("P2");
    expect(sessionStorage.getItem("vupth-painel:sessao")).not.toContain("P2");
  });
});

describe("sair", () => {
  it("o refresh do login nunca fica no navegador, nem antes nem depois do código", async () => {
    fetchMock.mockResolvedValueOnce(resposta(200, { ...admin, tokens: { access_token: "A", refresh_token: "refresh-do-login" } }));
    await entrar("a@b.c", "x");
    const guardado = () => JSON.stringify(Object.entries(sessionStorage)) + sessionStorage.getItem("vupth-painel:sessao");
    expect(guardado()).toContain("a@b.c");
    expect(guardado()).not.toContain("refresh-do-login");
    fetchMock.mockResolvedValueOnce(resposta(200, comSessao));
    await verificarCodigo("123456");
    expect(guardado()).not.toContain("refresh-do-login");
  });

  it("encerra a sessão do painel no Backend com o refresh e limpa", async () => {
    await entrouComCodigo();
    fetchMock.mockResolvedValueOnce(resposta(204));
    sair();
    const [url, init] = chamada(2);
    expect(url).toMatch(/\/admin\/auth\/logout$/);
    expect(JSON.parse(init.body as string)).toEqual({ refresh_token: "S1" });
    expect(lerSessao()).toBeNull();
  });

  it("modo cookie: logout do painel sem corpo e logout da web", async () => {
    process.env.EXPO_PUBLIC_WEB_COOKIE = "1";
    fetchMock.mockResolvedValueOnce(resposta(200, { user: admin.user }));
    await entrar("a@b.c", "x");
    fetchMock.mockResolvedValueOnce(resposta(200, { access_token: "P1", expires_in: 900, session_expires_in: 60 }));
    await verificarCodigo("1");
    fetchMock.mockResolvedValue(resposta(204));
    sair();
    expect(chamada(2)[0]).toMatch(/\/admin\/auth\/logout$/);
    expect(chamada(2)[1].body).toBeUndefined();
    expect(chamada(3)[0]).toMatch(/\/auth\/web\/logout$/);
  });

  it("sessão sem refresh não chama o logout do painel", async () => {
    await entrouComCodigo({ access_token: "P1", expires_in: 900 } as typeof comSessao);
    sair();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("falha do logout não trava a saída", async () => {
    await entrouComCodigo();
    fetchMock.mockRejectedValueOnce(new Error("rede"));
    sair();
    await Promise.resolve();
    expect(lerSessao()).toBeNull();
  });
});

describe("duração da sessão", () => {
  it("lê e muda pela rota do dono", async () => {
    await entrouComCodigo();
    const dado = { idle_minutes: 480, options: [60, 480, 1440, 10080, 43200], max_days: 30 };
    fetchMock.mockResolvedValueOnce(resposta(200, dado));
    await expect(lerDuracaoDaSessao()).resolves.toEqual(dado);
    expect(chamada(2)[0]).toMatch(/\/admin\/session-settings$/);
    fetchMock.mockResolvedValueOnce(resposta(200, { ...dado, idle_minutes: 60 }));
    await mudarDuracaoDaSessao(60);
    expect(chamada(3)[1].method).toBe("PUT");
    expect(JSON.parse(chamada(3)[1].body as string)).toEqual({ idle_minutes: 60 });
  });

  it("rótulo na maior unidade inteira; 24 horas fica em horas", () => {
    expect(rotuloDaDuracao(60)).toBe("1 hora");
    expect(rotuloDaDuracao(480)).toBe("8 horas");
    expect(rotuloDaDuracao(1440)).toBe("24 horas");
    expect(rotuloDaDuracao(10080)).toBe("7 dias");
    expect(rotuloDaDuracao(43200)).toBe("30 dias");
    expect(rotuloDaDuracao(2880)).toBe("2 dias");
    expect(rotuloDaDuracao(1)).toBe("1 minuto");
    expect(rotuloDaDuracao(90)).toBe("90 minutos");
  });
});
