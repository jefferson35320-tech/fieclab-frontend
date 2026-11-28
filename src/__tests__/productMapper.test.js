import { imageSrc, mapApiProduct } from "../data/productMapper";
import {
  toForm,
  toPayload,
  validate,
} from "../pages/product-datail/components/productFormUtils";

describe("imageSrc", () => {
  test("chave do S3 sozinha não vira URL (vem de GET /api/products/{id}/image)", () => {
    expect(imageSrc("abc.jpg")).toBe("");
  });

  test("mantém URLs completas e vazias", () => {
    expect(imageSrc("https://cdn.x/a.png")).toBe("https://cdn.x/a.png");
    expect(imageSrc("")).toBe("");
  });
});

test("mapApiProduct converte o ProductDTO", () => {
  const product = mapApiProduct({
    id: "1",
    name: "Béquer",
    price: "12.5",
    categoria: "LIMPEZA",
    imagem: "b.png",
    estoque: { quantidade: 3, quantidadeMinima: 1 },
  });
  expect(product.category).toBe("Limpeza");
  expect(product.imagem).toBe("b.png");
  expect(product.stock).toBe(3);
  expect(product.sizes[0].price).toBe(12.5);
});

describe("formulário de produto", () => {
  const dto = {
    id: "1",
    name: "Ácido",
    price: 10,
    categoria: "HIGIENE",
    imagem: "a.png",
    ativo: true,
    estoque: { quantidade: 5, quantidadeMinima: 2 },
  };

  test("ida e volta preserva a imagem e o estoque", () => {
    const payload = toPayload(toForm(dto), dto);
    expect(payload.imagem).toBe("a.png");
    expect(payload.categoria).toBe("HIGIENE");
    expect(payload.estoque).toEqual({ quantidade: 5, quantidadeMinima: 2 });
    expect(payload.valorAvaliacaoTotal).toBe(0);
    expect(payload.avaliacaoTotais).toBe(0);
  });

  test("validate aponta campos inválidos", () => {
    const form = { ...toForm(dto), name: " ", price: "-1", validade: "2020-01-01", dataFabricacao: "2021-01-01" };
    expect(Object.keys(validate(form)).sort()).toEqual(["name", "price", "validade"]);
  });
});

describe("categorias", () => {
  test("a loja só oferece Higiene, Limpeza e Cama, Mesa e Banho", () => {
    const { CATEGORIAS } = require("../data/productMapper");
    expect(CATEGORIAS.map((c) => c.label)).toEqual(["Higiene", "Limpeza", "Cama, Mesa e Banho"]);
  });

  test("produto com categoria antiga ainda é exibido", () => {
    const { isCategoriaAtual, typeLabel } = require("../data/productMapper");
    expect(typeLabel("REAGENTE")).toBe("Reagente");
    expect(isCategoriaAtual("REAGENTE")).toBe(false);
    expect(isCategoriaAtual("CAMA_MESA_E_BANHO")).toBe(true);
  });
});
