import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import { MultasContestadas } from "../MultasContestadas";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarMultasContestadas: jest.fn(),
  resolverMultaContestada: jest.fn(),
}));
const m = A as jest.Mocked<typeof A>;

const multa = (id: string, contested: string, extra: Partial<A.MultaContestada> = {}): A.MultaContestada => ({
  id,
  type: "NO_SHOW",
  client_id: "c1",
  client_name: "Ana",
  establishment_name: "Barbearia X",
  accused_by: "Profissional Zé",
  amount: 12.5,
  created_at: "2026-11-01T10:00:00-03:00",
  contested_at: contested,
  contest_reason: "Eu estava lá",
  test: false,
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  m.listarMultasContestadas.mockResolvedValue({
    items: [multa("a", "2026-11-02T10:00:00-03:00"), multa("b", "2026-11-03T10:00:00-03:00", { test: true })],
    page: 0,
    size: 20,
    total: 2,
  });
});

describe("Multas contestadas", () => {
  it("lista, mostra o motivo e só decide após confirmar", async () => {
    m.resolverMultaContestada.mockResolvedValue({ id: "a", resolution: "VOID", resolved_at: "x" });
    render(<MultasContestadas />);
    await waitFor(() => expect(screen.getByTestId("multa-a")).toBeTruthy());
    expect(screen.getAllByText(/Eu estava lá/).length).toBe(2);
    expect(screen.getByText("Teste")).toBeTruthy();
    fireEvent.press(screen.getByTestId("anular-a"));
    expect(m.resolverMultaContestada).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("confirmar-a"));
    await waitFor(() => expect(m.resolverMultaContestada).toHaveBeenCalledWith("a", "VOID"));
    await waitFor(() => expect(screen.getByText("Multa anulada.")).toBeTruthy());
    expect(m.listarMultasContestadas).toHaveBeenCalledTimes(2);
  });

  it("decidir a única multa da última página volta para a página que existe", async () => {
    let decidida = false;
    m.listarMultasContestadas.mockImplementation(async (page) => {
      const total = decidida ? 25 : 26;
      if (page === 0) return { items: [multa("a", "2026-11-02T10:00:00-03:00")], page, size: 25, total };
      return { items: decidida ? [] : [multa("z", "2026-11-01T10:00:00-03:00")], page, size: 25, total };
    });
    m.resolverMultaContestada.mockImplementation(async () => {
      decidida = true;
      return { id: "z", resolution: "VOID", resolved_at: "x" };
    });
    render(<MultasContestadas />);
    await screen.findByTestId("multa-a");
    fireEvent.press(screen.getByTestId("proxima"));
    fireEvent.press(await screen.findByTestId("anular-z"));
    fireEvent.press(screen.getByTestId("confirmar-z"));
    expect(await screen.findByTestId("multa-a")).toBeTruthy();
    expect(screen.getByText("Página 1 de 1 · 25 no total")).toBeTruthy();
    expect(screen.getByText("Multa anulada.")).toBeTruthy();
    expect(screen.queryByTestId("vazio")).toBeNull();
  });

  it("manter envia UPHOLD e cancelar volta aos botões", async () => {
    m.resolverMultaContestada.mockResolvedValue({ id: "a", resolution: "UPHOLD", resolved_at: "x" });
    render(<MultasContestadas />);
    await waitFor(() => expect(screen.getByTestId("manter-a")).toBeTruthy());
    fireEvent.press(screen.getByTestId("manter-a"));
    fireEvent.press(screen.getByTestId("cancelar-a"));
    expect(screen.getByTestId("manter-a")).toBeTruthy();
    fireEvent.press(screen.getByTestId("manter-a"));
    fireEvent.press(screen.getByTestId("confirmar-a"));
    await waitFor(() => expect(m.resolverMultaContestada).toHaveBeenCalledWith("a", "UPHOLD"));
    await waitFor(() => expect(screen.getByText("Multa mantida: volta a valer.")).toBeTruthy());
  });

  it.each([
    ["PENALTY_ALREADY_RESOLVED", /já foi decidida/],
    ["PENALTY_NOT_CONTESTED", /não está mais contestada/],
  ])("erro %s explica em português", async (code, texto) => {
    m.resolverMultaContestada.mockRejectedValue(new ApiError(409, code, "x"));
    render(<MultasContestadas />);
    await waitFor(() => expect(screen.getByTestId("anular-a")).toBeTruthy());
    fireEvent.press(screen.getByTestId("anular-a"));
    fireEvent.press(screen.getByTestId("confirmar-a"));
    await waitFor(() => expect(screen.getByText(texto)).toBeTruthy());
  });

  it("sem multas mostra o vazio", async () => {
    m.listarMultasContestadas.mockResolvedValue({ items: [], page: 0, size: 20, total: 0 });
    render(<MultasContestadas />);
    await waitFor(() => expect(screen.getByTestId("vazio")).toBeTruthy());
  });

  it("mostra da contestação mais nova à mais antiga, com o tipo em português", async () => {
    render(<MultasContestadas />);
    await waitFor(() => expect(screen.getByTestId("multa-a")).toBeTruthy());
    expect(screen.getAllByTestId(/^multa-/).map((n) => n.props.testID)).toEqual(["multa-b", "multa-a"]);
    expect(screen.queryByText(/NO_SHOW/)).toBeNull();
  });

  it("sem loja mostra só o cliente", async () => {
    m.listarMultasContestadas.mockResolvedValue({
      items: [multa("a", "2026-11-02T10:00:00-03:00", { establishment_name: undefined })],
      page: 0,
      size: 20,
      total: 1,
    });
    render(<MultasContestadas />);
    await waitFor(() => expect(screen.getByText("Ana")).toBeTruthy());
  });

  it("escolher outra multa troca a confirmação: só uma fica aberta", async () => {
    render(<MultasContestadas />);
    await waitFor(() => expect(screen.getByTestId("anular-a")).toBeTruthy());
    fireEvent.press(screen.getByTestId("anular-a"));
    fireEvent.press(screen.getByTestId("manter-b"));
    expect(screen.queryByTestId("confirmar-a")).toBeNull();
    expect(screen.getByText("Confirmar: manter multa")).toBeTruthy();
    expect(m.resolverMultaContestada).not.toHaveBeenCalled();
  });

  it("falha genérica mostra a mensagem, não diz que anulou e volta aos botões", async () => {
    m.resolverMultaContestada.mockRejectedValue(new Error("Falha no servidor"));
    render(<MultasContestadas />);
    await waitFor(() => expect(screen.getByTestId("anular-a")).toBeTruthy());
    fireEvent.press(screen.getByTestId("anular-a"));
    fireEvent.press(screen.getByTestId("confirmar-a"));
    await waitFor(() => expect(screen.getByText("Falha no servidor")).toBeTruthy());
    expect(screen.queryByText("Multa anulada.")).toBeNull();
    await waitFor(() => expect(screen.getByTestId("anular-a")).toBeTruthy());
  });

  it("a lista que falha oferece tentar de novo", async () => {
    m.listarMultasContestadas.mockRejectedValueOnce(new Error("Sem rede"));
    render(<MultasContestadas />);
    await waitFor(() => expect(screen.getByText("Sem rede")).toBeTruthy());
    fireEvent.press(screen.getByTestId("tentar"));
    await waitFor(() => expect(screen.getByTestId("multa-a")).toBeTruthy());
  });
});
