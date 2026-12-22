import { fireEvent, render, screen } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { IniciosSemCodigo } from "../IniciosSemCodigo";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarIniciosSemCodigo: jest.fn(),
}));
const m = A as jest.Mocked<typeof A>;
const periodo = { from: "2026-11-08T00:00:00-03:00", to: "2026-12-08T00:00:00-03:00" };

beforeEach(() => jest.clearAllMocks());

describe("Inícios sem código", () => {
  it("mostra o percentual, as contagens e as contestações de cada profissional", async () => {
    m.listarIniciosSemCodigo.mockResolvedValue({
      ...periodo,
      items: [
        { professional_id: "p1", professional_name: "Ana", establishment_name: "Loja A", started: 4, without_code: 3, contested: 1, without_code_percent: 75 },
      ],
    });
    render(<IniciosSemCodigo hoje="2026-12-07" />);
    expect(await screen.findByText("Ana")).toBeTruthy();
    expect(screen.getByText("75%")).toBeTruthy();
    expect(screen.getByText("Contestados pelo cliente: 1")).toBeTruthy();
    expect(m.listarIniciosSemCodigo).toHaveBeenCalledWith(periodo);
  });

  it("avisa quando não há nenhum e busca de novo no atalho de 7 dias", async () => {
    m.listarIniciosSemCodigo.mockResolvedValue({ ...periodo, items: [] });
    render(<IniciosSemCodigo hoje="2026-12-07" />);
    await screen.findByTestId("vazio");
    fireEvent.press(screen.getByText("7 dias"));
    await screen.findByTestId("vazio");
    expect(m.listarIniciosSemCodigo).toHaveBeenLastCalledWith({ from: "2026-12-01T00:00:00-03:00", to: periodo.to });
  });
});
