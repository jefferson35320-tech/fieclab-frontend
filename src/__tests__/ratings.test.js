import api from "../config/api";
import { mapApiProduct, ratingFrom } from "../data/productMapper";
import { productService } from "../services/productService";
import { orderService } from "../services/order-service";

jest.mock("../config/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), defaults: { baseURL: "http://x" } },
}));

test("média vem dos totais gravados no banco", () => {
  expect(ratingFrom({ valorAvaliacaoTotal: 9, avaliacaoTotais: 2 })).toEqual({ rating: 4.5, ratingCount: 2 });
  expect(ratingFrom({})).toEqual({ rating: 0, ratingCount: 0 });
  expect(mapApiProduct({ id: "1", valorAvaliacaoTotal: 12, avaliacaoTotais: 3 }).rating).toBe(4);
});

test("rate envia POST /api/products/{id}/avaliacoes", async () => {
  api.post.mockResolvedValue({ data: { id: "1", valorAvaliacaoTotal: 5, avaliacaoTotais: 1 } });
  const updated = await productService.rate("1", 5);
  expect(api.post).toHaveBeenCalledWith("/api/products/1/avaliacoes", { estrelas: 5 });
  expect(ratingFrom(updated).rating).toBe(5);
});

test("myRating consulta se o usuário pode avaliar", async () => {
  api.get.mockResolvedValue({ data: { podeAvaliar: false, jaAvaliou: false, comprou: false } });
  const status = await productService.myRating("1");
  expect(api.get).toHaveBeenCalledWith("/api/products/1/avaliacoes/minha");
  expect(status.podeAvaliar).toBe(false);
});

test("findMine usa GET /api/pedidos/meus", async () => {
  api.get.mockResolvedValue({ data: { content: [{ id: "p", senha: "XY", itens: [] }] } });
  const orders = await orderService.findMine({ size: 100 });
  expect(api.get).toHaveBeenCalledWith("/api/pedidos/meus", {
    params: { page: 0, size: 100, sort: "dataPedido,desc" },
  });
  expect(orders[0].orderCode).toBe("XY");
});
