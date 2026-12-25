import { fireEvent, render, screen } from "@testing-library/react-native";

import { Calculadora } from "../Calculadora";

beforeEach(() => localStorage.clear());

describe("Calculadora", () => {
  it("guarda os custos no navegador e volta com eles", () => {
    const { unmount } = render(<Calculadora />);
    fireEvent.press(screen.getByTestId("custo-adicionar"));
    fireEvent.changeText(screen.getByTestId("custo-nome-1"), "Railway");
    fireEvent.changeText(screen.getByTestId("cotacao"), "500");
    unmount();
    render(<Calculadora />);
    expect(screen.getByTestId("custo-nome-1").props.value).toBe("Railway");
    expect(screen.getByTestId("cotacao").props.value).toBe("5,00");
    fireEvent.press(screen.getByTestId("custo-adicionar"));
    expect(screen.getByTestId("custo-2")).toBeTruthy();
  });

  it("soma os custos e calcula o equilíbrio e o desconto", () => {
    render(<Calculadora />);
    fireEvent.press(screen.getByTestId("custo-adicionar"));
    fireEvent.changeText(screen.getByTestId("custo-valor-1"), "10000");
    expect(screen.queryByText(/o equilíbrio não fecha/)).toBeNull();
    fireEvent.changeText(screen.getByTestId("preco"), "5000");
    expect(screen.getAllByText("100 serviços")).toHaveLength(2);
    fireEvent.changeText(screen.getByTestId("arredondamento"), "100");
    expect(screen.getAllByText("50 serviços")).toHaveLength(2);
    fireEvent.press(screen.getByTestId("desconto-tipo-reais"));
    fireEvent.changeText(screen.getByTestId("desconto"), "100");
    expect(screen.getByText("100 serviços")).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("desconto"), "200");
    expect(screen.getByText(/o equilíbrio não fecha/)).toBeTruthy();
  });

  it("custo em dólar pede a cotação, e tirar some com a linha", () => {
    render(<Calculadora />);
    fireEvent.press(screen.getByTestId("custo-adicionar"));
    fireEvent.press(screen.getByTestId("custo-moeda-1-USD"));
    expect(screen.getByText(/Digite a cotação/)).toBeTruthy();
    fireEvent.changeText(screen.getByTestId("cotacao"), "500");
    expect(screen.queryByText(/Digite a cotação/)).toBeNull();
    fireEvent.press(screen.getByTestId("custo-tirar-1"));
    expect(screen.queryByTestId("custo-1")).toBeNull();
  });

  it.each([
    ["desconto", "desconto-tipo"],
    ["fid-y", "fid-tipo"],
  ])("trocar entre % e R$ limpa o valor (%s); tocar na mesma medida não", (campo, tipo) => {
    render(<Calculadora />);
    fireEvent.press(screen.getByTestId(`${tipo}-reais`));
    fireEvent.changeText(screen.getByTestId(campo), "5000");
    fireEvent.press(screen.getByTestId(`${tipo}-reais`));
    expect(screen.getByTestId(campo).props.value).toBe("50,00");
    fireEvent.press(screen.getByTestId(`${tipo}-porcento`));
    expect(screen.getByTestId(campo).props.value).toBe("");
    fireEvent.changeText(screen.getByTestId(campo), "10");
    fireEvent.press(screen.getByTestId(`${tipo}-reais`));
    expect(screen.getByTestId(campo).props.value).toBe("");
  });

  it("fidelidade mostra o saldo e o X mínimo", () => {
    render(<Calculadora />);
    fireEvent.changeText(screen.getByTestId("fid-v"), "5000");
    fireEvent.changeText(screen.getByTestId("fid-y"), "1000");
    fireEvent.changeText(screen.getByTestId("fid-por-mes"), "2");
    expect(screen.getByText("10 cortes")).toBeTruthy();
    expect(screen.getByText("5,0 meses")).toBeTruthy();
    expect(screen.getByText(/20,0% de um corte/)).toBeTruthy();
  });
});
