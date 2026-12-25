import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Text, View } from "react-native";

import { Dica } from "../leitura";

// Achado do Selenium (tooltip-do-funil-cortado): na web o balão ficava por baixo dos cartões do funil.
// Na web ele vai para o fim do <body> (NoTopo) e fecha ao rolar ou mudar o tamanho da janela.
jest.mock("../portal", () => {
  const { View: V } = jest.requireActual("react-native");
  return { NA_WEB: true, NoTopo: ({ children }: { children: React.ReactNode }) => <V testID="no-topo">{children}</V> };
});

type Ouvinte = (e: { key?: string }) => void;
const ouvintes: Record<string, Set<Ouvinte>> = {};
const g = globalThis as unknown as Record<string, unknown>;
const antes = { document: g.document, addEventListener: g.addEventListener, removeEventListener: g.removeEventListener };
const alvo = {
  addEventListener: (tipo: string, f: Ouvinte) => (ouvintes[tipo] ??= new Set()).add(f),
  removeEventListener: (tipo: string, f: Ouvinte) => ouvintes[tipo]?.delete(f),
};
const disparar = (tipo: string, e: { key?: string } = {}) => act(() => ouvintes[tipo]?.forEach((f) => f(e)));

beforeEach(() => {
  for (const k of Object.keys(ouvintes)) delete ouvintes[k];
  g.document = alvo;
  g.addEventListener = alvo.addEventListener;
  g.removeEventListener = alvo.removeEventListener;
});
afterAll(() => Object.assign(g, antes));

function abrir() {
  render(
    <View>
      <Dica rotulo="Funil da campanha" texto="Como conta" />
      <Text>cartão vizinho</Text>
    </View>,
  );
  fireEvent.press(screen.getByTestId("info-Funil da campanha"));
}

describe("Dica na web", () => {
  it("o balão vai para o topo da página, invisível até medir onde está o ⓘ", () => {
    abrir();
    const topo = screen.getByTestId("no-topo");
    expect(topo.findByProps({ testID: "dica-Funil da campanha" })).toBeTruthy();
    expect(screen.getByTestId("dica-Funil da campanha").props.style).toMatchObject({ opacity: 0, width: 256 });
  });

  it.each([
    ["rolar a página", "scroll", {}],
    ["mudar o tamanho da janela", "resize", {}],
    ["apertar Esc", "keydown", { key: "Escape" }],
  ])("fecha ao %s e larga os ouvintes", (_, tipo, e) => {
    abrir();
    disparar(tipo, e);
    expect(screen.queryByTestId("dica-Funil da campanha")).toBeNull();
    expect(ouvintes.scroll?.size ?? 0).toBe(0);
    expect(ouvintes.resize?.size ?? 0).toBe(0);
  });

  it("outra tecla não fecha", () => {
    abrir();
    disparar("keydown", { key: "a" });
    expect(screen.getByTestId("dica-Funil da campanha")).toBeTruthy();
  });
});
