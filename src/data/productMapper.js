// Converte o produto que vem do backend (ProductDTO) para o formato que as
// telas (card, modal, carrinho, painel admin) já usam.
//
// ProductDTO: { id, name, price, description, ativo, dataFabricacao, validade,
//               fispq, imagem, categoria, estoque: { quantidade, quantidadeMinima } }
//
// O banco ainda NÃO tem: tamanhos, aromas e modo de uso. Para esses
// campos usamos valores padrão, assim a tela não quebra.

// categorias da loja (enum Categoria do backend) -> texto mostrado nas abas
export const CATEGORIAS = [
  { value: "HIGIENE", label: "Higiene", icon: "🧴" },
  { value: "LIMPEZA", label: "Limpeza", icon: "🧽" },
  { value: "CAMA_MESA_E_BANHO", label: "Cama, Mesa e Banho", icon: "🛏️" },
];

// categorias antigas: só para exibir produtos que ainda não foram reclassificados
const CATEGORIAS_ANTIGAS = [
  { value: "REAGENTE", label: "Reagente", icon: "🧪" },
  { value: "VIDRARIA", label: "Vidraria", icon: "⚗️" },
  { value: "EQUIPAMENTO", label: "Equipamento", icon: "🔬" },
  { value: "EPI", label: "EPI", icon: "🥽" },
  { value: "OUTROS", label: "Outros", icon: "📦" },
];

function findCategoria(categoria) {
  return [...CATEGORIAS, ...CATEGORIAS_ANTIGAS].find((c) => c.value === categoria);
}

export function typeLabel(categoria) {
  const found = findCategoria(categoria);
  return found ? found.label : categoria || "Sem categoria";
}

/** true se a categoria é uma das três atuais da loja */
export function isCategoriaAtual(categoria) {
  return CATEGORIAS.some((c) => c.value === categoria);
}

// O backend guarda em "imagem" a chave do arquivo no S3 (ex.: "abc123.jpg") ou
// uma URL completa (produtos importados por CSV). A chave sozinha não abre no
// navegador: a URL real vem de GET /api/products/{id}/image
// (productService.getImageUrl / withImageUrls). Aqui só aproveitamos o que já
// for URL completa.
export function imageSrc(imagem) {
  if (!imagem) return "";
  if (/^(https?:)?\/\//.test(imagem) || imagem.startsWith("data:")) return imagem;
  return "";
}

// média de estrelas a partir dos totais gravados no banco
export function ratingFrom(p) {
  const total = Number(p.valorAvaliacaoTotal) || 0;
  const count = Number(p.avaliacaoTotais) || 0;
  return { rating: count > 0 ? total / count : 0, ratingCount: count };
}

export function mapApiProduct(p) {
  const price = Number(p.price) || 0;
  const hasStock = !!p.estoque && Number.isFinite(p.estoque.quantidade);
  const categoria = findCategoria(p.categoria);

  return {
    // --- vindos do banco ---
    id: p.id,
    name: p.name,
    description: p.description || "",
    ativo: p.ativo !== false,
    categoria: p.categoria,
    category: typeLabel(p.categoria),
    image: imageSrc(p.imagem),
    imagem: p.imagem || "",
    dataFabricacao: p.dataFabricacao,
    validade: p.validade,
    fispq: p.fispq || "",
    stock: hasStock ? p.estoque.quantidade : 0,
    stockMin: hasStock ? p.estoque.quantidadeMinima : 0,
    stockKnown: hasStock,
    valorAvaliacaoTotal: Number(p.valorAvaliacaoTotal) || 0,
    avaliacaoTotais: Number(p.avaliacaoTotais) || 0,

    // --- o produto vendável (preço único do banco) ---
    sizes: [{ id: "unidade", label: "Unidade", price }],

    // --- ainda não existem no banco: valores padrão ---
    icon: categoria ? categoria.icon : "📦",
    ...ratingFrom(p),
    aromas: [],
    variantImages: {},
    howToUse: "",
    storage: "",
    precautions: "",
    ingredients: "",
  };
}

// o Spring devolve uma página ({ content: [...] }); aceita lista simples também
export function extractList(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.content)) return data.content;
  return [];
}