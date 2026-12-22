import { fireEvent, render, screen } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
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
  it("um início só fica no singular, e cada loja do mesmo profissional tem o seu cartão", async () => {
    m.listarIniciosSemCodigo.mockResolvedValue({
      ...periodo,
      items: [
        { professional_id: "p1", professional_name: "Ana", establishment_name: "Loja A", started: 1, without_code: 1, contested: 0, without_code_percent: 100 },
        { professional_id: "p1", professional_name: "Ana", establishment_name: "Loja B", started: 2, without_code: 1, contested: 0, without_code_percent: 50 },
      ],
    });
    render(<IniciosSemCodigo hoje="2026-12-07" />);
    expect(await screen.findByText(/sem código: 1 de 1 início$/)).toBeTruthy();
    expect(screen.getByText(/sem código: 1 de 2 inícios$/)).toBeTruthy();
    expect(screen.getAllByText("Ana")).toHaveLength(2);
    expect(screen.queryByTestId("vazio")).toBeNull();
  });

  it("sem a permissão avisa em português; tentar de novo busca outra vez", async () => {
    m.listarIniciosSemCodigo.mockRejectedValueOnce(new ApiError(403, "ADMIN_PERMISSION_DENIED", "x"));
    m.listarIniciosSemCodigo.mockResolvedValueOnce({ ...periodo, items: [] });
    render(<IniciosSemCodigo hoje="2026-12-07" />);
    expect(await screen.findByText("Esta conta não tem a permissão para ver esta tela.")).toBeTruthy();
    fireEvent.press(screen.getByTestId("tentar"));
    await screen.findByTestId("vazio");
    expect(m.listarIniciosSemCodigo).toHaveBeenCalledTimes(2);
  });
});
