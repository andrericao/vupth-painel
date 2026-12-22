/* eslint-disable @typescript-eslint/no-require-imports */
const { lerEnv, base32, totp, senhaNova, criar } = require("../../../tools/conta-de-teste");

const env = { "e-mail": "a@b.c", test_admin_password: "senha-do-painel", test_admin_totp_secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" };

function resposta(status: number, corpo?: unknown) {
  return { ok: status < 400, status, text: async () => (corpo ? JSON.stringify(corpo) : "") };
}

describe("tools/conta-de-teste", () => {
  it("lê chave=valor e chave: valor, sem aspas", () => {
    expect(lerEnv('e-mail: a@b.c\nTEST_ADMIN_PASSWORD="x y"\n# nota\nTEST_ADMIN_TOTP_SECRET=ABC')).toEqual({
      "e-mail": "a@b.c",
      test_admin_password: "x y",
      test_admin_totp_secret: "ABC",
    });
  });

  it("gera o código do RFC 6238 (vetor de teste, SHA-1)", () => {
    // Segredo "12345678901234567890" em base32; T=59 s → 94287082 (8 dígitos), logo 287082 em 6.
    expect(totp("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 59000)).toBe("287082");
    expect(base32("ME======").toString()).toBe("a");
    expect(() => base32("1")).toThrow(/inválido/);
  });

  it("senha nova tem 16 caracteres e muda a cada vez", () => {
    expect(senhaNova()).toHaveLength(16);
    expect(senhaNova()).not.toBe(senhaNova());
  });

  it("faz login, 2º fator e cria a conta; a senha devolvida é a enviada", async () => {
    const f = jest
      .fn()
      .mockResolvedValueOnce(resposta(200, { tokens: { access_token: "t1" } }))
      .mockResolvedValueOnce(resposta(200, { access_token: "t2" }))
      .mockImplementationOnce(async (_u: string, o: { body: string }) => resposta(201, { email: "x@y.z", expected: { a: 1 }, sent: JSON.parse(o.body).password }));
    global.fetch = f as never;
    const r = await criar({ env, base: "https://dev", agora: () => 59000 });
    expect(f.mock.calls[1][1].body).toBe(JSON.stringify({ code: "287082" }));
    expect(f.mock.calls[2][1].headers.Authorization).toBe("Bearer t2");
    expect(r.conta.sent).toBe(r.senha);
  });

  it("tenta o código de novo uma vez se o primeiro vencer", async () => {
    const f = jest
      .fn()
      .mockResolvedValueOnce(resposta(200, { tokens: { access_token: "t1" } }))
      .mockResolvedValueOnce(resposta(401, { code: "ADMIN_TOTP_INVALID" }))
      .mockResolvedValueOnce(resposta(200, {}))
      .mockResolvedValueOnce(resposta(201, { email: "x@y.z", expected: {} }));
    global.fetch = f as never;
    const esperar = jest.fn().mockResolvedValue(undefined);
    await criar({ env, base: "https://dev", agora: () => 59000, esperar });
    expect(esperar).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledTimes(4);
  });

  it("recusa a produção, .env incompleto e erro que não é de código", async () => {
    await expect(criar({ env, base: "https://api.vupth.com" })).rejects.toThrow(/fora da produção/);
    await expect(criar({ env: {}, base: "https://dev" })).rejects.toThrow(/faltam/);
    global.fetch = jest.fn().mockResolvedValue(resposta(409, { code: "X" })) as never;
    await expect(criar({ env, base: "https://dev" })).rejects.toThrow(/409 X/);
    global.fetch = jest.fn().mockResolvedValue(resposta(200, {})) as never;
    await expect(criar({ env, base: "https://dev" })).rejects.toThrow(/não devolveu token/);
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(resposta(200, { tokens: { access_token: "t" } }))
      .mockResolvedValueOnce(resposta(500)) as never;
    await expect(criar({ env, base: "https://dev" })).rejects.toThrow(/500/);
  });
});
