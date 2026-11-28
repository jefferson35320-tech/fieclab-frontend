import api from "../config/api";

const BASE_URL = "/api/products";

// a URL do S3 é temporária (30 min no backend); guardamos por 25 min
const IMAGE_URL_TTL_MS = 25 * 60 * 1000;
const imageUrlCache = new Map();

function forgetImageUrl(id) {
  imageUrlCache.delete(`${id}|false`);
  imageUrlCache.delete(`${id}|true`);
}

export const productService = {
  /**
   * Lista produtos com paginação
   * @param {Object} params - { page, size, sort }
   */
  async findAll(params = {}) {
    const response = await api.get(BASE_URL, { params });
    return response.data;
  },

  /**
   * Cria um novo produto
   * @param {Object} productData - Objeto contendo os dados do ProductDTO
   */
  async create(productData) {
    const response = await api.post(BASE_URL, productData);
    return response.data;
  },

  /**
   * Busca um produto pelo ID (UUID)
   * @param {string} id - UUID do produto
   */
  async findById(id) {
    const response = await api.get(`${BASE_URL}/${id}`);
    return response.data;
  },

  /**
   * Atualiza um produto existente
   * @param {string} id - UUID do produto
   * @param {Object} productData - Objeto contendo os novos dados do produto
   */
  async update(id, productData) {
    const response = await api.put(`${BASE_URL}/${id}`, productData);
    return response.data;
  },

  /**
   * Remove um produto pelo ID
   * @param {string} id - UUID do produto
   */
  async delete(id) {
    const response = await api.delete(`${BASE_URL}/${id}`);
    return response.data;
  },

  /**
   * Busca dinâmica de produtos com filtros e paginação
   * @param {Object} filters - { name, type, minPrice, maxPrice, expDateBefore, page, size, sort }
   */
  async searchDynamic(filters = {}) {
    const response = await api.get(`${BASE_URL}/search`, { params: filters });
    return response.data;
  },

  /**
   * Envia a foto do produto (multipart, campo "file")
   * @param {string} id - id do produto
   * @param {File} file - arquivo de imagem
   */
  async uploadImage(id, file) {
    const body = new FormData();
    body.append('file', file);
    const response = await api.post(`${BASE_URL}/${id}/image`, body, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    forgetImageUrl(id);
    return response.data;
  },

  /**
   * Pede ao backend a URL da imagem no S3: GET /api/products/{id}/image
   * O backend devolve { url } com um link temporário (vale 30 min).
   * @param {string} id - id do produto
   * @param {boolean} thumb - true para a miniatura (150x150)
   */
  async getImageUrl(id, thumb = false) {
    if (!id) return '';
    const key = `${id}|${thumb}`;
    const cached = imageUrlCache.get(key);
    if (cached && cached.expires > Date.now()) return cached.url;

    const response = await api.get(`${BASE_URL}/${id}/image`, { params: { thumb } });
    const url = (response.data && response.data.url) || '';
    imageUrlCache.set(key, { url, expires: Date.now() + IMAGE_URL_TTL_MS });
    return url;
  },

  /**
   * Preenche `image` de cada produto (já mapeado) com a URL do S3.
   * Produtos sem imagem, ou cuja imagem falhar, ficam com image = "".
   */
  async withImageUrls(products, thumb = false) {
    return Promise.all(
      products.map(async (product) => {
        if (!product.imagem) return { ...product, image: '' };
        try {
          return { ...product, image: await productService.getImageUrl(product.id, thumb) };
        } catch {
          return { ...product, image: '' };
        }
      })
    );
  },

  /**
   * Envia a foto e já devolve o produto atualizado com a nova URL do S3
   */
  async uploadImageAndGetUrl(id, file) {
    const updated = await productService.uploadImage(id, file);
    forgetImageUrl(id);
    const url = await productService.getImageUrl(id).catch(() => '');
    return { product: updated, url };
  },

  /**
   * Registra uma avaliação (0.5 a 5, em passos de 0.5): POST /api/products/{id}/avaliacoes
   * O backend soma no banco e devolve o produto com os novos totais.
   */
  async rate(id, estrelas) {
    const response = await api.post(`${BASE_URL}/${id}/avaliacoes`, { estrelas });
    return response.data;
  },

  /**
   * Situação do usuário logado: GET /api/products/{id}/avaliacoes/minha
   * -> { podeAvaliar, jaAvaliou, comprou, estrelas }
   */
  async myRating(id) {
    const response = await api.get(`${BASE_URL}/${id}/avaliacoes/minha`);
    return response.data;
  },

  // nomes usados pela ProductDetailPage
  getProductById(id) {
    return productService.findById(id);
  },
  updateProduct(id, productData) {
    return productService.update(id, productData);
  },
  deleteProduct(id) {
    return productService.delete(id);
  },
};