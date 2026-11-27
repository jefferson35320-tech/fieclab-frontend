import api from "../config/api";
import { productService } from "../services/productService";

jest.mock("../config/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), defaults: { baseURL: "http://x" } },
}));

beforeEach(() => jest.clearAllMocks());

test("withImageUrls usa GET /api/products/{id}/image e ignora produtos sem imagem", async () => {
  api.get.mockResolvedValue({ data: { url: "https://s3/presigned" } });

  const result = await productService.withImageUrls([
    { id: "a", imagem: "a.jpg" },
    { id: "b", imagem: "" },
  ]);

  expect(api.get).toHaveBeenCalledTimes(1);
  expect(api.get).toHaveBeenCalledWith("/api/products/a/image", { params: { thumb: false } });
  expect(result.map((p) => p.image)).toEqual(["https://s3/presigned", ""]);
});

test("falha ao buscar a URL deixa a imagem vazia", async () => {
  api.get.mockRejectedValue(new Error("404"));
  const [p] = await productService.withImageUrls([{ id: "z", imagem: "z.jpg" }]);
  expect(p.image).toBe("");
});

test("upload limpa o cache e busca a URL nova", async () => {
  api.get
    .mockResolvedValueOnce({ data: { url: "https://s3/velha" } })
    .mockResolvedValueOnce({ data: { url: "https://s3/nova" } });
  api.post.mockResolvedValue({ data: { id: "c", imagem: "novo.jpg" } });

  expect(await productService.getImageUrl("c")).toBe("https://s3/velha");
  const { product, url } = await productService.uploadImageAndGetUrl("c", new Blob(["x"]));
  expect(product.imagem).toBe("novo.jpg");
  expect(url).toBe("https://s3/nova");
});
