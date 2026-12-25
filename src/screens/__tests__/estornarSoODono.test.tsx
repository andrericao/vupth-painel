import { render, screen } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { guardarPermissoes, PERMISSAO_DO_DONO, salvarSessao } from "../../lib/session";
import { Asaas } from "../Asaas";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  lerConexaoAsaas: jest.fn(),
  lerRelatorioAsaas: jest.fn(),
}));
const m = A as jest.Mocked<typeof A>;

beforeEach(() => {
  sessionStorage.clear();
  salvarSessao({ accessToken: "P", refreshToken: "", nome: "Ana", email: "a@b.c" });
  m.lerConexaoAsaas.mockResolvedValue({ connected: true, mode: "SANDBOX", configured: true });
  m.lerRelatorioAsaas.mockResolvedValue({
    payments: [{ payment_id: "pay_1", attendance_id: "att-1", status: "RECEIVED", list_price: 30 }],
    totals: { client_paid: 30, asaas_fee_real: 1.99, professional_planned: 27, app_net: 1.01 },
  });
});
afterEach(() => sessionStorage.clear());

// DEC-422: o estorno é só do dono; o convidado com FINANCE vê a cobrança, sem o botão que daria 403.
describe("Asaas: quem vê Estornar", () => {
  it("o dono vê", async () => {
    guardarPermissoes(["FINANCE", PERMISSAO_DO_DONO]);
    render(<Asaas />);
    expect(await screen.findByTestId("estornar-pay_1")).toBeTruthy();
  });

  it("o convidado com FINANCE vê a cobrança, sem o botão", async () => {
    guardarPermissoes(["FINANCE"]);
    render(<Asaas />);
    expect(await screen.findByTestId("cobranca-pay_1")).toBeTruthy();
    expect(screen.queryByTestId("estornar-pay_1")).toBeNull();
  });
});
