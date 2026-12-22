import { irAoCampo, primeiroCampoComErro } from "../irAoCampo";

describe("primeiroCampoComErro", () => {
  it("devolve o primeiro na ordem da tela, não na do objeto", () => {
    expect(primeiroCampoComErro({ teto: "x", nome: "y" })).toBe("nome");
  });
  it("traduz a chave para o testID", () => {
    expect(primeiroCampoComErro({ pctDono: "x" })).toBe("pct-dono");
  });
  it("devolve null sem erro", () => {
    expect(primeiroCampoComErro({})).toBeNull();
  });
});

describe("irAoCampo", () => {
  it("não quebra sem alvo ou fora da web", () => {
    expect(() => irAoCampo(null)).not.toThrow();
    expect(() => irAoCampo("nome")).not.toThrow();
  });
});

describe("irAoCampo na web", () => {
  const { Platform } = jest.requireActual<typeof import("react-native")>("react-native");
  const osOriginal = Platform.OS;
  const g = globalThis as { document?: unknown };
  const docOriginal = g.document;

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { value: osOriginal, configurable: true });
    g.document = docOriginal;
  });

  function naWeb(el: unknown) {
    Object.defineProperty(Platform, "OS", { value: "web", configurable: true });
    const querySelector = jest.fn(() => el);
    g.document = { querySelector };
    return querySelector;
  }

  it("rola até o campo, centraliza e foca sem rolar de novo", () => {
    const el = { scrollIntoView: jest.fn(), focus: jest.fn() };
    const busca = naWeb(el);
    irAoCampo("pct-dono");
    expect(busca).toHaveBeenCalledWith('[data-testid="pct-dono"]');
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
    expect(el.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("campo que não aceita foco só rola", () => {
    const el = { scrollIntoView: jest.fn() };
    naWeb(el);
    expect(() => irAoCampo("nome")).not.toThrow();
    expect(el.scrollIntoView).toHaveBeenCalled();
  });

  it("campo que não está na tela: não faz nada", () => {
    const busca = naWeb(null);
    expect(() => irAoCampo("teto")).not.toThrow();
    expect(busca).toHaveBeenCalled();
  });

  it("sem alvo nem procura o campo", () => {
    const busca = naWeb(null);
    irAoCampo(null);
    expect(busca).not.toHaveBeenCalled();
  });
});
