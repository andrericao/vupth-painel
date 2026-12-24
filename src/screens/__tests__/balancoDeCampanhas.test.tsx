import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";

import * as C from "../../lib/campaigns";
import { BalancoDeCampanhas } from "../BalancoDeCampanhas";

jest.mock("../../lib/campaigns", () => ({
  ...jest.requireActual("../../lib/campaigns"),
  lerBalanco: jest.fn(),
  totaisDoBalanco: () => Promise.resolve(null),
}));
const m = C as jest.Mocked<typeof C>;

const campanhas = [{ id: "c1", name: "Lançamento" }, { id: "c2", name: "Indique" }] as C.Campaign[];
const linha = (id: string, extra: Partial<C.BalancoLinha> = {}): C.BalancoLinha => ({
  campaign_id: id,
  name: `Linha ${id}`,
  type: "REFERRAL_BONUS",
  credits: 2,
  generated: 30,
  locked: 10,
  to_pay: 15,
  paid: 5,
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  m.lerBalanco.mockResolvedValue([linha("c1"), linha("c2", { credits: 1 })]);
});

describe("Balanço das campanhas", () => {
  it("soma as campanhas e mostra cada uma", async () => {
    render(<BalancoDeCampanhas campanhas={campanhas} />);
    await waitFor(() => expect(screen.getByTestId("balanco-c1")).toBeTruthy());
    expect(screen.getByTestId("balanco-c2")).toBeTruthy();
    expect(screen.getByText("R$ 60,00")).toBeTruthy();
    expect(screen.getByText("R$ 30,00")).toBeTruthy();
    expect(m.lerBalanco).toHaveBeenCalledWith({ campaign_id: undefined, from: undefined, to: undefined });
  });

  it("filtra por campanha e por período", async () => {
    render(<BalancoDeCampanhas campanhas={campanhas} />);
    await waitFor(() => expect(screen.getByTestId("balanco-c1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("balanco-campanha-c2"));
    await waitFor(() => expect(m.lerBalanco).toHaveBeenLastCalledWith({ campaign_id: "c2", from: undefined, to: undefined }));
    fireEvent.changeText(screen.getByTestId("ate"), "30112026");
    await waitFor(() => expect(m.lerBalanco).toHaveBeenLastCalledWith({ campaign_id: "c2", from: undefined, to: "2026-12-01T00:00:00-03:00" }));
  });

  it("sem linhas mostra o vazio", async () => {
    m.lerBalanco.mockResolvedValue([]);
    render(<BalancoDeCampanhas campanhas={campanhas} />);
    await waitFor(() => expect(screen.getByTestId("vazio-balanco")).toBeTruthy());
  });

  it("separa travado, a pagar e pago na soma, e diz prêmio no singular", async () => {
    render(<BalancoDeCampanhas campanhas={campanhas} />);
    await waitFor(() => expect(screen.getByTestId("balanco-c1")).toBeTruthy());
    expect(within(screen.getByTestId("numero-Gerado")).getByText("R$ 60,00")).toBeTruthy();
    expect(within(screen.getByTestId("numero-Travado")).getByText("R$ 20,00")).toBeTruthy();
    expect(within(screen.getByTestId("numero-A pagar")).getByText("R$ 30,00")).toBeTruthy();
    expect(within(screen.getByTestId("numero-Pago")).getByText("R$ 10,00")).toBeTruthy();
    expect(within(screen.getByTestId("balanco-c1")).getByText(/^2 prêmios · /)).toBeTruthy();
    expect(within(screen.getByTestId("balanco-c2")).getByText(/^1 prêmio · /)).toBeTruthy();
  });

  it("voltar para Todas tira o filtro da campanha", async () => {
    render(<BalancoDeCampanhas campanhas={campanhas} />);
    fireEvent.press(screen.getByTestId("balanco-campanha-c1"));
    await waitFor(() => expect(m.lerBalanco).toHaveBeenLastCalledWith(expect.objectContaining({ campaign_id: "c1" })));
    fireEvent.press(screen.getByTestId("balanco-campanha-TODAS"));
    await waitFor(() => expect(m.lerBalanco).toHaveBeenLastCalledWith(expect.objectContaining({ campaign_id: undefined })));
    await waitFor(() => expect(screen.getByTestId("balanco-c1")).toBeTruthy());
  });

  it("falha não mostra soma zerada e oferece tentar de novo", async () => {
    m.lerBalanco.mockRejectedValueOnce(new Error("Sem rede"));
    render(<BalancoDeCampanhas campanhas={campanhas} />);
    await waitFor(() => expect(screen.getByText("Sem rede")).toBeTruthy());
    expect(screen.queryByTestId("numero-Gerado")).toBeNull();
    fireEvent.press(screen.getByTestId("tentar"));
    await waitFor(() => expect(screen.getByTestId("balanco-c1")).toBeTruthy());
  });
});
