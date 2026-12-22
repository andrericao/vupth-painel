// O query-string 7 (dentro do expo-router) chama o require() do decode-uri-component como função.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- require como o expo-router faz
const queryString = require("query-string");

describe("alertas de segurança: decode-uri-component corrigido", () => {
  it("é a versão 0.5.1 que o query-string carrega", () => {
    expect(require("decode-uri-component/package.json").version).toBe("0.5.1");
  });

  it("decodifica os parâmetros da URL, inclusive os malformados", () => {
    expect(queryString.parse("nome=Jo%C3%A3o&x=%E0%A4%A&y=100%")).toEqual({
      nome: "João",
      x: "%E0%A4%A",
      y: "100%",
    });
  });
});
