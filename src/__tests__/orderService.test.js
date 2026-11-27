import api from "../config/api";
import { allowedStatuses, cartToRequest, orderService } from "../services/order-service";

jest.mock("../config/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));

beforeEach(() => jest.clearAllMocks());

const pedidoDTO = {
  id: "p1",
  senha: "AB12CD",
  usuarioId: "u1",
  usuarioNome: "Ana",
  usuarioEmail: "ana@x.com",
  dataPedido: "2026-11-26T10:00:00",
  valorTotal: 25.5,
  status: "PENDENTE",
  itens: [{ produtoId: "x", nome: "Béquer", quantidade: 3, precoUnitario: 8.5 }],
};

test("cartToRequest soma itens do mesmo produto", () => {
  expect(
    cartToRequest([
      { productId: "x", quantity: 1 },
      { productId: "x", quantity: 2 },
      { productId: "y", quantity: 1 },
    ])
  ).toEqual({ itens: [{ produtoId: "x", quantidade: 3 }, { produtoId: "y", quantidade: 1 }] });
});

test("create envia POST /api/pedidos e usa a senha como código", async () => {
  api.post.mockResolvedValue({ data: pedidoDTO });
  const order = await orderService.create([{ productId: "x", quantity: 3 }]);
  expect(api.post).toHaveBeenCalledWith("/api/pedidos", {
    itens: [{ produtoId: "x", quantidade: 3 }],
  });
  expect(order).toMatchObject({ orderCode: "AB12CD", customerName: "Ana", total: 25.5 });
  expect(order.items[0]).toEqual({ productId: "x", name: "Béquer", quantity: 3, unitPrice: 8.5 });
});

test("findAll lê a página do Spring", async () => {
  api.get.mockResolvedValue({ data: { content: [pedidoDTO] } });
  const orders = await orderService.findAll();
  expect(api.get).toHaveBeenCalledWith("/api/pedidos", {
    params: { page: 0, size: 100, sort: "dataPedido,desc" },
  });
  expect(orders).toHaveLength(1);
});

test("cancelar usa a rota própria; outros status usam PATCH", async () => {
  api.post.mockResolvedValue({ data: { ...pedidoDTO, status: "CANCELADO" } });
  api.patch.mockResolvedValue({ data: { ...pedidoDTO, status: "PAGO" } });

  await orderService.updateStatus({ id: "p1" }, "CANCELADO");
  expect(api.post).toHaveBeenCalledWith("/api/pedidos/p1/cancelar");

  await orderService.updateStatus({ id: "p1" }, "PAGO");
  expect(api.patch).toHaveBeenCalledWith("/api/pedidos/p1/status", { status: "PAGO" });
});

test("allowedStatuses segue o fluxo do backend", () => {
  expect(allowedStatuses("PENDENTE")).toEqual(["PENDENTE", "PAGO", "CANCELADO"]);
  expect(allowedStatuses("ENTREGUE")).toEqual(["ENTREGUE"]);
});
