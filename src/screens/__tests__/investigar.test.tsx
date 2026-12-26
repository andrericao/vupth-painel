import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import { Investigar } from "../Investigar";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarInvestigar: jest.fn(),
  resolverInvestigar: jest.fn(),
}));
const m = A as jest.Mocked<typeof A>;
const periodo = { from: "2026-11-08T00:00:00-03:00", to: "2026-12-08T00:00:00-03:00" };
const aberta: A.OcorrenciaInvestigar = {
  type: "PAID_TWICE",
  date: "2026-12-05T12:00:00Z",
  reason: "O cliente pagou duas vezes.",
  amount: 32.9,
  professional_amount: 30,
  professional_id: "p1",
  professional_name: "Ana",
  attendance_id: "a1",
  payment_id: "pg1",
  status: "OPEN",
  resolved_at: null,
  resolved_by: null,
  note: null,
};
const resolvida: A.OcorrenciaInvestigar = {
  ...aberta,
  type: "CHARGEBACK",
  payment_id: "pg2",
  status: "RESOLVED",
  resolved_at: "2026-12-06T12:00:00Z",
  resolved_by: "André",
  note: "ok",
  professional_amount: null,
  professional_name: null,
  attendance_id: null,
};
const pagina = (items: A.OcorrenciaInvestigar[]) => ({ ...periodo, page: 0, size: 25, total: items.length, items });

beforeEach(() => jest.clearAllMocks());

describe("Investigar", () => {
  it("lista as abertas por padrão, com motivo, valores e profissional", async () => {
    m.listarInvestigar.mockResolvedValue(pagina([aberta]));
    render(<Investigar hoje="2026-12-07" />);
    // Pelo cartão, não pelo nome do tipo: o filtro tem o mesmo texto e aparece antes de a lista carregar.
    const cartao = await screen.findByTestId("ocorrencia-PAID_TWICE:pg1");
    expect(within(cartao).getByText("Pago duas vezes")).toBeTruthy();
    expect(screen.getByText("O cliente pagou duas vezes.")).toBeTruthy();
    expect(screen.getByText("Profissional: Ana")).toBeTruthy();
    expect(m.listarInvestigar).toHaveBeenCalledWith({ ...periodo, type: undefined, status: "OPEN", page: 0 });
  });

  it("filtra por tipo e por resolvidas e mostra quem resolveu", async () => {
    m.listarInvestigar.mockResolvedValue(pagina([resolvida]));
    render(<Investigar hoje="2026-12-07" />);
    await screen.findByTestId("ocorrencia-CHARGEBACK:pg2");
    fireEvent.press(screen.getByTestId("status-RESOLVED"));
    fireEvent.press(screen.getByTestId("tipo-CHARGEBACK"));
    await waitFor(() =>
      expect(m.listarInvestigar).toHaveBeenLastCalledWith({ ...periodo, type: "CHARGEBACK", status: "RESOLVED", page: 0 }),
    );
    expect(await screen.findByText(/por André: ok/)).toBeTruthy();
    expect(screen.queryByTestId("resolver-CHARGEBACK:pg2")).toBeNull();
    fireEvent.press(screen.getByTestId("status-TODAS"));
    fireEvent.press(screen.getByTestId("tipo-TODOS"));
    await waitFor(() => expect(m.listarInvestigar).toHaveBeenLastCalledWith({ ...periodo, type: undefined, status: undefined, page: 0 }));
  });

  it("marca como resolvido só depois de confirmar, com a nota", async () => {
    m.listarInvestigar.mockResolvedValue(pagina([aberta]));
    m.resolverInvestigar.mockResolvedValue({ ...aberta, status: "RESOLVED" });
    render(<Investigar hoje="2026-12-07" />);
    fireEvent.press(await screen.findByTestId("resolver-PAID_TWICE:pg1"));
    expect(m.resolverInvestigar).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId("nota-PAID_TWICE:pg1"), "falei com o banco");
    fireEvent.press(screen.getByTestId("confirmar-PAID_TWICE:pg1"));
    await waitFor(() => expect(m.resolverInvestigar).toHaveBeenCalledWith("PAID_TWICE", "pg1", "falei com o banco"));
    await waitFor(() => expect(m.listarInvestigar).toHaveBeenCalledTimes(2));
  });

  it("a nota de uma ocorrência não vai junto com outra", async () => {
    m.listarInvestigar.mockResolvedValue(pagina([aberta, { ...aberta, payment_id: "pg9" }]));
    m.resolverInvestigar.mockResolvedValue({ ...aberta, status: "RESOLVED" });
    render(<Investigar hoje="2026-12-07" />);
    fireEvent.press(await screen.findByTestId("resolver-PAID_TWICE:pg1"));
    fireEvent.changeText(screen.getByTestId("nota-PAID_TWICE:pg1"), "falei com a Ana");
    fireEvent.press(screen.getByTestId("resolver-PAID_TWICE:pg9"));
    expect(screen.getByTestId("nota-PAID_TWICE:pg9").props.value).toBe("");
    fireEvent.press(screen.getByTestId("confirmar-PAID_TWICE:pg9"));
    await waitFor(() => expect(m.resolverInvestigar).toHaveBeenCalledWith("PAID_TWICE", "pg9", ""));
  });

  it("cancela a marcação e avisa quando a ocorrência não existe mais", async () => {
    m.listarInvestigar.mockResolvedValue(pagina([aberta]));
    m.resolverInvestigar.mockRejectedValue(new ApiError(404, "INVESTIGATION_NOT_FOUND", "x"));
    render(<Investigar hoje="2026-12-07" />);
    fireEvent.press(await screen.findByTestId("resolver-PAID_TWICE:pg1"));
    fireEvent.press(screen.getByTestId("cancelar-PAID_TWICE:pg1"));
    expect(screen.getByTestId("resolver-PAID_TWICE:pg1")).toBeTruthy();
    fireEvent.press(screen.getByTestId("resolver-PAID_TWICE:pg1"));
    fireEvent.press(screen.getByTestId("confirmar-PAID_TWICE:pg1"));
    expect(await screen.findByText("Esta ocorrência não existe mais.")).toBeTruthy();
  });

  it("resolver a única da última página volta para a página que existe", async () => {
    let feita = false;
    m.listarInvestigar.mockImplementation(async ({ page }) => {
      const items = page === 0 ? [aberta] : feita ? [] : [{ ...aberta, payment_id: "pg9" }];
      return { ...periodo, page: page ?? 0, size: 25, total: feita ? 25 : 26, items };
    });
    m.resolverInvestigar.mockImplementation(async () => {
      feita = true;
      return { ...aberta, status: "RESOLVED" };
    });
    render(<Investigar hoje="2026-12-07" />);
    await screen.findByTestId("ocorrencia-PAID_TWICE:pg1");
    fireEvent.press(screen.getByTestId("proxima"));
    fireEvent.press(await screen.findByTestId("resolver-PAID_TWICE:pg9"));
    fireEvent.press(screen.getByTestId("confirmar-PAID_TWICE:pg9"));
    expect(await screen.findByTestId("ocorrencia-PAID_TWICE:pg1")).toBeTruthy();
    expect(screen.getByText("Página 1 de 1 · 25 no total")).toBeTruthy();
  });

  it("avisa quando não há nada", async () => {
    m.listarInvestigar.mockResolvedValue(pagina([]));
    render(<Investigar hoje="2026-12-07" />);
    expect(await screen.findByTestId("vazio")).toBeTruthy();
  });

  it("outra falha ao marcar mostra o aviso e a ocorrência continua aberta", async () => {
    m.listarInvestigar.mockResolvedValue(pagina([aberta]));
    m.resolverInvestigar.mockRejectedValue(new ApiError(500, "INTERNAL_ERROR", "Não deu para gravar."));
    render(<Investigar hoje="2026-12-07" />);
    fireEvent.press(await screen.findByTestId("resolver-PAID_TWICE:pg1"));
    fireEvent.press(screen.getByTestId("confirmar-PAID_TWICE:pg1"));
    expect(await screen.findByText("Não deu para gravar.")).toBeTruthy();
    expect(screen.getByTestId("ocorrencia-PAID_TWICE:pg1")).toBeTruthy();
  });
});
