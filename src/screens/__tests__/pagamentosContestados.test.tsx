import { fireEvent, render, screen } from "@testing-library/react-native";

import * as A from "../../lib/admin";
import { ApiError } from "../../lib/api";
import { PagamentosContestados } from "../PagamentosContestados";

jest.mock("../../lib/admin", () => ({
  ...jest.requireActual("../../lib/admin"),
  listarPagamentosContestados: jest.fn(),
}));
const m = A as jest.Mocked<typeof A>;

const linha = (id: string, extra: Partial<A.PagamentoContestado> = {}): A.PagamentoContestado => ({
  attendance_id: id,
  client_name: "Ana",
  establishment_name: "Loja Sol",
  amount: 40,
  marked_by: "Profissional",
  marked_at: "2026-11-01T10:00:00Z",
  test: false,
  ...extra,
});

beforeEach(() => jest.clearAllMocks());

describe("PagamentosContestados", () => {
  it("lista do mais novo ao mais antigo, mostra aparelho, motivo e teste, e filtra por loja", async () => {
    m.listarPagamentosContestados.mockResolvedValue({
      items: [
        linha("velho"),
        linha("novo", { establishment_name: "Loja Lua", marked_at: "2026-11-02T10:00:00Z", marked_device: "Pixel", reason: "Não paguei", test: true }),
      ],
      page: 0,
      size: 20,
      total: 2,
    });
    render(<PagamentosContestados />);
    expect(await screen.findByTestId("contestado-novo")).toBeTruthy();
    expect(screen.getAllByTestId(/^contestado-/).map((n) => n.props.testID)).toEqual(["contestado-novo", "contestado-velho"]);
    expect(screen.getByText(/Pixel/)).toBeTruthy();
    expect(screen.getByText("Motivo: Não paguei")).toBeTruthy();
    expect(screen.getAllByText("Teste")).toHaveLength(1);
    fireEvent.changeText(screen.getByTestId("loja"), "lua");
    expect(screen.queryByTestId("contestado-velho")).toBeNull();
    fireEvent.changeText(screen.getByTestId("loja"), "xyz");
    expect(screen.getByTestId("vazio")).toBeTruthy();
  });

  it("com mais de uma página, avisa que o filtro olha só a que está aberta", async () => {
    m.listarPagamentosContestados.mockResolvedValue({ items: [linha("a")], page: 0, size: 25, total: 26 });
    render(<PagamentosContestados />);
    await screen.findByTestId("contestado-a");
    expect(screen.queryByTestId("filtro-so-desta-pagina")).toBeNull();
    fireEvent.changeText(screen.getByTestId("loja"), "lua");
    expect(screen.getByTestId("filtro-so-desta-pagina")).toBeTruthy();
    expect(screen.getByText("Nenhum pagamento desta loja nesta página.")).toBeTruthy();
  });

  it("com uma página só, o filtro não avisa", async () => {
    m.listarPagamentosContestados.mockResolvedValue({ items: [linha("a")], page: 0, size: 25, total: 25 });
    render(<PagamentosContestados />);
    await screen.findByTestId("contestado-a");
    fireEvent.changeText(screen.getByTestId("loja"), "lua");
    expect(screen.queryByTestId("filtro-so-desta-pagina")).toBeNull();
  });

  it("lista vazia", async () => {
    m.listarPagamentosContestados.mockResolvedValue({ items: [], page: 0, size: 20, total: 0 });
    render(<PagamentosContestados />);
    expect(await screen.findByTestId("vazio")).toBeTruthy();
  });

  it("sem aparelho nem motivo, não sobra parêntese vazio nem a linha do motivo", async () => {
    m.listarPagamentosContestados.mockResolvedValue({ items: [linha("a")], page: 0, size: 20, total: 1 });
    render(<PagamentosContestados />);
    expect(await screen.findByText(/^Marcado por Profissional · /)).toBeTruthy();
    expect(screen.queryByText(/Motivo:/)).toBeNull();
    expect(screen.queryByText("Teste")).toBeNull();
  });

  it("o filtro ignora maiúsculas e espaços, e limpar traz tudo de volta sem nova busca", async () => {
    m.listarPagamentosContestados.mockResolvedValue({
      items: [linha("sol"), linha("lua", { establishment_name: "Loja Lua" })],
      page: 0,
      size: 20,
      total: 2,
    });
    render(<PagamentosContestados />);
    await screen.findByTestId("contestado-sol");
    fireEvent.changeText(screen.getByTestId("loja"), "  LUA ");
    expect(screen.getByTestId("contestado-lua")).toBeTruthy();
    expect(screen.queryByTestId("contestado-sol")).toBeNull();
    fireEvent.changeText(screen.getByTestId("loja"), "");
    expect(screen.getAllByTestId(/^contestado-/)).toHaveLength(2);
    expect(m.listarPagamentosContestados).toHaveBeenCalledTimes(1);
  });

  it("Próxima busca a página seguinte", async () => {
    m.listarPagamentosContestados.mockImplementation(async (pagina) => ({
      items: [linha(`p${pagina}`)],
      page: pagina ?? 0,
      size: A.TAMANHO_PAGINA,
      total: A.TAMANHO_PAGINA + 1,
    }));
    render(<PagamentosContestados />);
    await screen.findByTestId("contestado-p0");
    fireEvent.press(screen.getByTestId("proxima"));
    expect(await screen.findByTestId("contestado-p1")).toBeTruthy();
    expect(screen.queryByTestId("contestado-p0")).toBeNull();
    expect(m.listarPagamentosContestados).toHaveBeenLastCalledWith(1);
  });

  it("sem permissão explica, não diz que está vazio e oferece tentar de novo", async () => {
    m.listarPagamentosContestados
      .mockRejectedValueOnce(new ApiError(403, "ADMIN_PERMISSION_DENIED", "x"))
      .mockResolvedValueOnce({ items: [linha("a")], page: 0, size: 20, total: 1 });
    render(<PagamentosContestados />);
    expect(await screen.findByText(/não tem a permissão/)).toBeTruthy();
    expect(screen.queryByTestId("vazio")).toBeNull();
    fireEvent.press(screen.getByTestId("tentar"));
    expect(await screen.findByTestId("contestado-a")).toBeTruthy();
  });
});
