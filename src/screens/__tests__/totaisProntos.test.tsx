import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import * as C from "../../lib/campaigns";
import { APagarEPagos } from "../APagarEPagos";
import { BalancoDeCampanhas } from "../BalancoDeCampanhas";
import { Dividas } from "../Dividas";
import { Premios } from "../Premios";

// DEC-479: com a rota dos totais, a tela mostra o número do servidor, mesmo que as linhas somem outro.
jest.mock("../../lib/recursos", () => ({ ...jest.requireActual("../../lib/recursos"), listarRecursos: () => Promise.resolve([]) }));
jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarPagamentosFeitos: jest.fn(),
  resumirPagamentos: jest.fn(),
  totalDosPagamentos: jest.fn(),
  listarAPagar: jest.fn(),
  totaisAPagar: jest.fn(),
  listarDividas: jest.fn(),
  totalDasDividas: jest.fn(),
  lerDividaReal: jest.fn(),
  lerConexaoAsaas: jest.fn(),
  listarPremiosPendentes: jest.fn(),
  totalALiberar: jest.fn(),
  listarPremios: jest.fn(),
  totalDosPremios: jest.fn(),
}));
jest.mock("../../lib/campaigns", () => ({ ...jest.requireActual("../../lib/campaigns"), lerBalanco: jest.fn(), totaisDoBalanco: jest.fn() }));
const m = A as jest.Mocked<typeof A>;
const c = C as jest.Mocked<typeof C>;
const numero = (rotulo: string) => within(screen.getByTestId(`numero-${rotulo}`));

beforeEach(() => {
  jest.clearAllMocks();
  m.lerConexaoAsaas.mockResolvedValue({ connected: true, mode: "sandbox", configured: true });
  m.lerDividaReal.mockResolvedValue({ real: true });
  m.listarAPagar.mockResolvedValue([]);
  m.totaisAPagar.mockResolvedValue({ total: 0, beneficiaries: [] });
});

it("Pagos: o pago no período é o do servidor", async () => {
  m.listarPagamentosFeitos.mockResolvedValue([]);
  m.resumirPagamentos.mockResolvedValue([]);
  m.totalDosPagamentos.mockResolvedValue({ to_pay: 0, paid: 23.9 });
  render(<APagarEPagos />);
  fireEvent.press(screen.getByTestId("aba-pagos"));
  await waitFor(() => expect(numero("Pago no período").getByText("R$ 23,90")).toBeTruthy());
});

it("Dívidas: real e simulado são os do servidor", async () => {
  m.listarDividas.mockResolvedValue([]);
  m.totalDasDividas.mockResolvedValue({ real: 7.1, simulated: 0.01 });
  render(<Dividas />);
  await waitFor(() => expect(numero("Real em aberto").getByText("R$ 7,10")).toBeTruthy());
  expect(numero("Simulado").getByText("R$ 0,01")).toBeTruthy();
});

it("A liberar e Quem cortou usam o total do servidor", async () => {
  m.listarPremiosPendentes.mockResolvedValue([]);
  m.totalALiberar.mockResolvedValue({ total: 1280, credits: 3 });
  m.listarPremios.mockResolvedValue([]);
  m.totalDosPremios.mockResolvedValue({ total: 23.9, credits: 612 });
  render(<Premios />);
  await waitFor(() => expect(numero("A liberar").getByText("R$ 1.280,00")).toBeTruthy());
  fireEvent.press(screen.getByTestId("visao-cortes"));
  await waitFor(() => expect(numero("Valor real").getByText("R$ 23,90")).toBeTruthy());
  expect(numero("Prêmios reais").getByText("612")).toBeTruthy();
});

it("Balanço: os quatro números são os do servidor", async () => {
  c.lerBalanco.mockResolvedValue([]);
  c.totaisDoBalanco.mockResolvedValue({ credits: 2, generated: 31, locked: 7.1, to_pay: 0.01, paid: 23.9 });
  render(<BalancoDeCampanhas campanhas={[]} />);
  await waitFor(() => expect(numero("Gerado").getByText("R$ 31,00")).toBeTruthy());
  expect(numero("Travado").getByText("R$ 7,10")).toBeTruthy();
  expect(numero("A pagar").getByText("R$ 0,01")).toBeTruthy();
  expect(numero("Pago").getByText("R$ 23,90")).toBeTruthy();
});
