import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { Premios } from "../Premios";
import { QuemCortou } from "../QuemCortou";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarPremios: jest.fn(),
  listarPremiosPendentes: jest.fn(),
  totalALiberar: () => Promise.resolve(null),
  totalDosPremios: () => Promise.resolve(null),
}));
jest.mock("../../lib/format", () => ({ ...jest.requireActual("../../lib/format"), hojeSP: () => "2026-11-13" }));
const m = A as jest.Mocked<typeof A>;

const linha = (id: string, extra: Partial<A.PremioLinha> = {}): A.PremioLinha => ({
  credit_id: id,
  campaign_id: "c1",
  campaign_name: "Indique",
  professional_id: "p1",
  professional_name: "Fabiano Lima",
  beneficiary_id: "b1234567890",
  beneficiary_name: "Rita Souza",
  client_name: "Caio",
  attendance_id: "a1",
  share: "REFERRER",
  amount: 5,
  status: "TO_PAY",
  created_at: "2026-11-05T15:00:00Z",
  test: false,
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  m.listarPremios.mockResolvedValue([linha("1"), linha("2", { status: "PAID", amount: 10 })]);
  m.listarPremiosPendentes.mockResolvedValue([]);
});

describe("Quem cortou", () => {
  it("mostra quem cortou, quem recebe e o indicado, sem pedir os de teste", async () => {
    render(<QuemCortou />);
    await screen.findByTestId("corte-1");
    expect(screen.getAllByText("Cortou: Fabiano Lima")).toHaveLength(2);
    expect(screen.getAllByText("Recebe: Rita Souza · indicado: Caio")).toHaveLength(2);
    expect(screen.getByText("R$ 5,00 · A pagar")).toBeTruthy();
    expect(screen.getByText("R$ 10,00 · Pago")).toBeTruthy();
    expect(screen.getByText("R$ 15,00")).toBeTruthy();
    expect(m.listarPremios).toHaveBeenCalledWith({ from: "2026-10-15T00:00:00-03:00", to: "2026-11-14T00:00:00-03:00", status: undefined, include_test: false });
    expect(screen.queryByText("Teste")).toBeNull();
  });

  it("Mostrar testes pede os de teste, marca a linha e não soma no valor real", async () => {
    m.listarPremios.mockImplementation(async (f) => (f.include_test ? [linha("1"), linha("t", { test: true, amount: 100 })] : [linha("1")]));
    render(<QuemCortou />);
    await screen.findByTestId("corte-1");
    fireEvent.press(screen.getByTestId("testes-com"));
    await screen.findByTestId("corte-t");
    expect(m.listarPremios).toHaveBeenLastCalledWith({ from: "2026-10-15T00:00:00-03:00", to: "2026-11-14T00:00:00-03:00", status: undefined, include_test: true });
    expect(screen.getByText("Teste")).toBeTruthy();
    expect(screen.getByText("R$ 5,00")).toBeTruthy();
    expect(screen.queryByText("R$ 105,00")).toBeNull();
  });

  it("filtra por estado e por período", async () => {
    render(<QuemCortou />);
    await screen.findByTestId("corte-1");
    fireEvent.press(screen.getByTestId("estado-LOCKED"));
    await waitFor(() => expect(m.listarPremios).toHaveBeenLastCalledWith({ from: "2026-10-15T00:00:00-03:00", to: "2026-11-14T00:00:00-03:00", status: "LOCKED", include_test: false }));
    fireEvent.changeText(screen.getByTestId("de"), "01112026");
    fireEvent.changeText(screen.getByTestId("ate"), "05112026");
    await waitFor(() =>
      expect(m.listarPremios).toHaveBeenLastCalledWith({
        from: "2026-11-01T00:00:00-03:00",
        to: "2026-11-06T00:00:00-03:00",
        status: "LOCKED",
        include_test: false,
      }),
    );
  });

  it("nome que falta não quebra a linha", async () => {
    m.listarPremios.mockResolvedValue([
      linha("1", { professional_name: "", beneficiary_name: undefined, client_name: "", campaign_name: undefined, status: "LOCKED" }),
    ]);
    render(<QuemCortou />);
    await screen.findByTestId("corte-1");
    expect(screen.getByText("Cortou: não informado")).toBeTruthy();
    expect(screen.getByText("Recebe: Pessoa #b1234567 · indicado: não informado")).toBeTruthy();
    expect(screen.getByText(/Campanha sem nome/)).toBeTruthy();
  });

  it("avisa quando bate no limite e quando não há prêmio", async () => {
    m.listarPremios.mockResolvedValueOnce(Array.from({ length: A.LIMITE_DE_PREMIOS }, (_, i) => linha(String(i))));
    const { unmount } = render(<QuemCortou />);
    // 500 linhas demoram a desenhar na máquina de 2 núcleos (falhou por tempo no pre-push de 22/12).
    await screen.findByText(/Mostrando só os 500 mais novos/, {}, { timeout: 20000 });
    unmount();
    m.listarPremios.mockResolvedValue([]);
    render(<QuemCortou />);
    await screen.findByTestId("vazio-cortes");
    expect(screen.queryByText(/Mostrando só/)).toBeNull();
  }, 30000);

  it("a tela Prêmios abre em A liberar e troca para Quem cortou", async () => {
    render(<Premios />);
    await screen.findByTestId("vazio");
    expect(m.listarPremios).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("visao-cortes"));
    await screen.findByTestId("corte-1");
    expect(screen.queryByTestId("vazio")).toBeNull();
  });
});
