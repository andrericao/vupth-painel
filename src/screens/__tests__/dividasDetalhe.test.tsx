import { fireEvent, render, screen } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { Dividas } from "../Dividas";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  lerDividaReal: jest.fn(),
  listarDividas: jest.fn(),
  lerDetalheDaDivida: jest.fn(),
  lerConexaoAsaas: jest.fn(),
  totalDasDividas: () => Promise.resolve(null),
}));
const m = A as jest.Mocked<typeof A>;

const zero = { total: 0, penalty_amount: 0, app_amount: 0, abated_amount: 0, items: [] };
const item: A.ItemDaDivida = {
  appointment_id: "att-1",
  attendance_at: "2026-12-10T15:00:00Z",
  service_names: ["Corte", "Barba"],
  paid_amount: 32.9,
  payment_method: "PIX",
  penalty_amount: 5,
  app_amount: 2.9,
  abated_amount: 5,
  created_at: "2026-12-10T16:00:00Z",
};

beforeEach(() => {
  jest.clearAllMocks();
  m.lerConexaoAsaas.mockResolvedValue({ connected: true, mode: "sandbox", configured: true });
  m.lerDividaReal.mockResolvedValue({ real: true });
  m.listarDividas.mockResolvedValue([
    { professional_id: "p1", amount: 2.9, simulated: false },
    { professional_id: "p1", amount: 10, simulated: true },
  ]);
});

describe("Dívidas: detalhe por profissional (DEC-420)", () => {
  it("abre o detalhe real com multa, valor do app, abatimento com sinal de menos e o id do atendimento, sem nome", async () => {
    m.lerDetalheDaDivida.mockResolvedValue({
      professional_id: "p1",
      real: { total: 2.9, penalty_amount: 5, app_amount: 2.9, abated_amount: 5, items: [item] },
      simulated: zero,
    });
    render(<Dividas />);
    fireEvent.press(await screen.findByTestId("detalhe-p1-real"));
    expect(await screen.findByTestId("item-att-1")).toBeTruthy();
    expect(screen.getByText("Atendimento att-1")).toBeTruthy();
    expect(screen.getByText(/Corte, Barba/)).toBeTruthy();
    expect(screen.getAllByText(/abatido −R\$\s5,00/)).toHaveLength(2);
    expect(m.lerDetalheDaDivida).toHaveBeenCalledWith("p1");
    fireEvent.press(screen.getByTestId("detalhe-p1-real"));
    expect(screen.queryByTestId("detalhe")).toBeNull();
  });

  it("na simulada mostra a parte simulada e avisa quando não há atendimento", async () => {
    m.lerDetalheDaDivida.mockResolvedValue({
      professional_id: "p1",
      real: zero,
      simulated: { ...zero, total: 10, items: [] },
    });
    render(<Dividas />);
    fireEvent.press(await screen.findByTestId("detalhe-p1-simulada"));
    expect(await screen.findByTestId("detalhe-vazio")).toBeTruthy();
    expect(screen.getByTestId("detalhe").props.children[0].props.children).toBeTruthy();
  });

  it("linha sem serviço, data nem forma de pagamento ainda aparece", async () => {
    m.lerDetalheDaDivida.mockResolvedValue({
      professional_id: "p1",
      real: { ...zero, total: 1, items: [{ ...item, service_names: [], attendance_at: null, payment_method: null, abated_amount: 0 }] },
      simulated: zero,
    });
    render(<Dividas />);
    fireEvent.press(await screen.findByTestId("detalhe-p1-real"));
    expect(await screen.findByText("Atendimento")).toBeTruthy();
    expect(screen.queryByText(/abatido −/)).toBe(null);
  });
});
