import { CATEGORIAS } from "../../../data/productMapper";

// mesmas categorias do enum Categoria do backend
export const PRODUCT_TYPES = CATEGORIAS;

// ProductDTO do backend -> valores dos campos do formulário (inputs trabalham com texto)
export function toForm(product) {
  return {
    name: product.name ?? "",
    price: product.price ?? "",
    description: product.description ?? "",
    categoria: product.categoria ?? "",
    ativo: product.ativo !== false,
    dataFabricacao: product.dataFabricacao ?? "",
    validade: product.validade ?? "",
    fispq: product.fispq ?? "",
    quantidade: String(product.estoque?.quantidade ?? 0),
    quantidadeMinima: String(product.estoque?.quantidadeMinima ?? 0),
  };
}

// valores do formulário -> corpo no formato do ProductDTO
// `original` preserva campos que o formulário não edita (ex.: imagem)
export function toPayload(form, original = {}) {
  return {
    name: form.name.trim(),
    price: Number(form.price),
    description: form.description.trim() || null,
    ativo: form.ativo,
    dataFabricacao: form.dataFabricacao || null, // "yyyy-MM-dd"
    validade: form.validade || null,
    fispq: form.fispq.trim() || null,
    imagem: original.imagem ?? null,
    categoria: form.categoria,
    estoque: {
      quantidade: Number(form.quantidade) || 0,
      quantidadeMinima: Number(form.quantidadeMinima) || 0,
    },
    // obrigatórios no ProductDTO (primitivos); mantém as avaliações existentes
    valorAvaliacaoTotal: Number(original.valorAvaliacaoTotal) || 0,
    avaliacaoTotais: Number(original.avaliacaoTotais) || 0,
  };
}

// devolve um objeto { campo: "mensagem" } com os erros (vazio = tudo certo)
export function validate(form) {
  const errors = {};

  if (!form.name.trim()) errors.name = "Informe o nome do produto.";
  if (form.price === "" || !(Number(form.price) >= 0)) {
    errors.price = "Informe um preço válido (0 ou mais).";
  }
  if (!form.categoria) errors.categoria = "Escolha a categoria do produto.";
  if (Number(form.quantidade) < 0) {
    errors.quantidade = "O estoque não pode ser negativo.";
  }
  if (Number(form.quantidadeMinima) < 0) {
    errors.quantidadeMinima = "O estoque mínimo não pode ser negativo.";
  }
  if (form.dataFabricacao && form.validade && form.validade < form.dataFabricacao) {
    errors.validade = "A validade não pode ser antes da fabricação.";
  }

  return errors;
}
