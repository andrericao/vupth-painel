import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { Dica, posicaoDaDica } from "../leitura";

// ADM tooltip-do-funil-cortado: o balão do ⓘ abria para a esquerda e ficava atrás do menu lateral.
describe("posicaoDaDica", () => {
  it("abre para a direita quando cabe (ⓘ ao lado do menu lateral)", () => {
    expect(posicaoDaDica(300, 1280)).toEqual({ left: 0, width: 256 });
  });

  it("perto da borda direita recua só o que falta", () => {
    // 1280 - 8 - 256 = 1016 é o começo máximo; o ⓘ em 1200 recua 184
    expect(posicaoDaDica(1200, 1280)).toEqual({ left: -184, width: 256 });
  });

  it("no celular estreito a largura cabe na janela e não sai pela esquerda", () => {
    expect(posicaoDaDica(100, 240)).toEqual({ left: -92, width: 224 });
    expect(posicaoDaDica(2, 360)).toEqual({ left: 6, width: 256 });
  });
});

describe("Dica", () => {
  it("abre o balão com largura que cabe na tela e fecha com outro toque", () => {
    render(<Dica rotulo="Funil da campanha" texto="Como conta" />);
    expect(screen.queryByTestId("dica-Funil da campanha")).toBeNull();
    fireEvent.press(screen.getByTestId("info-Funil da campanha"));
    const balao = screen.getByTestId("dica-Funil da campanha");
    expect(StyleSheet.flatten(balao.props.style)).toMatchObject({ left: 0, width: 256 });
    expect(screen.getByText("Como conta")).toBeTruthy();
    fireEvent.press(screen.getByTestId("info-Funil da campanha"));
    expect(screen.queryByTestId("dica-Funil da campanha")).toBeNull();
  });
});
