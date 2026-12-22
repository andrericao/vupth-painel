import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { Linking, Text } from "react-native";

import { LinksLegais, linkLegal } from "../LinksLegais";
import { Shell } from "../Shell";

let mockLargura = 1280;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockLargura, height: 800, scale: 1, fontScale: 1 }),
}));

describe("LinksLegais (ADM-3 termos-sempre-no-rodape)", () => {
  afterEach(() => jest.restoreAllMocks());

  it("aponta para as páginas do site do Suporte (fonte única, ADM-4)", () => {
    expect(linkLegal("termos")).toBe("https://suporte.vupth.com/termos");
    expect(linkLegal("privacidade")).toBe("https://suporte.vupth.com/privacidade");
  });

  it("abre cada página e não quebra sem navegador", async () => {
    const abrir = jest.spyOn(Linking, "openURL").mockResolvedValueOnce(true).mockRejectedValueOnce(new Error("sem"));
    render(<LinksLegais />);
    expect(screen.getByText("Termos de uso")).toBeTruthy();
    fireEvent.press(screen.getByTestId("link-termos"));
    fireEvent.press(screen.getByTestId("link-privacidade"));
    await Promise.resolve();
    expect(abrir).toHaveBeenNthCalledWith(1, "https://suporte.vupth.com/termos");
    expect(abrir).toHaveBeenNthCalledWith(2, "https://suporte.vupth.com/privacidade");
  });

  it("empilhado (lateral recolhida) usa os rótulos curtos", () => {
    render(<LinksLegais empilhado />);
    expect(screen.getByText("Termos")).toBeTruthy();
    expect(screen.getByText("Privacidade")).toBeTruthy();
  });

  it("no computador, é o último elemento da lateral, abaixo do Sair", () => {
    mockLargura = 1280;
    render(
      <Shell atual="/" nome="André" onIr={jest.fn()} onSair={jest.fn()}>
        <Text>conteúdo</Text>
      </Shell>,
    );
    const rodape = screen.getByTestId("rodape-lateral");
    const filhos = rodape.children as unknown as { type: unknown }[];
    expect(within(rodape).getByTestId("links-legais")).toBeTruthy();
    expect(filhos[filhos.length - 1].type).toBe(LinksLegais);
  });

  it("no celular, fecha a página, depois do conteúdo", () => {
    mockLargura = 400;
    render(
      <Shell atual="/" nome="André" onIr={jest.fn()} onSair={jest.fn()}>
        <Text>conteúdo</Text>
      </Shell>,
    );
    expect(screen.getByText("Política de privacidade")).toBeTruthy();
  });

  it("no celular, com pouco conteúdo, desce até o fim da janela (mt-auto, pedido de 15/11)", () => {
    mockLargura = 400;
    render(
      <Shell atual="/" nome="André" onIr={jest.fn()} onSair={jest.fn()}>
        <Text>conteúdo</Text>
      </Shell>,
    );
    const rodape = screen.getByTestId("rodape-celular");
    expect(within(rodape).getByTestId("links-legais")).toBeTruthy();
    expect(JSON.stringify([rodape.props.className, rodape.props.style])).toMatch(/mt-auto|marginTop":"auto/);
  });
});
