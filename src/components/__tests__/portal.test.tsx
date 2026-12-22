import { render, screen } from "@testing-library/react-native";
import { createPortal } from "react-dom";
import { Text } from "react-native";

import { NA_WEB, NoTopo } from "../portal.web";

// O arquivo nativo pelo caminho inteiro: o lint resolve "../portal" para a versão da web.
const { NoTopo: NoTopoNativo } = jest.requireActual<{ NoTopo: typeof NoTopo }>("../portal.tsx");

jest.mock("react-dom", () => ({ createPortal: jest.fn((filhos: unknown) => filhos) }));

const g = globalThis as unknown as { document?: unknown };
const antes = g.document;
afterEach(() => {
  g.document = antes;
  jest.clearAllMocks();
});

describe("NoTopo", () => {
  it("na web leva o conteúdo para o fim do <body>", () => {
    const body = { nome: "body" };
    g.document = { body };
    render(<NoTopo><Text>balão</Text></NoTopo>);
    expect(NA_WEB).toBe(true);
    expect(createPortal).toHaveBeenCalledWith(expect.anything(), body);
    expect(screen.getByText("balão")).toBeTruthy();
  });

  it("sem document (render no servidor) fica no lugar", () => {
    g.document = undefined;
    render(<NoTopo><Text>balão</Text></NoTopo>);
    expect(createPortal).not.toHaveBeenCalled();
    expect(screen.getByText("balão")).toBeTruthy();
  });

  it("fora da web o conteúdo fica onde nasceu", () => {
    render(<NoTopoNativo><Text>balão</Text></NoTopoNativo>);
    expect(screen.getByText("balão")).toBeTruthy();
  });
});
