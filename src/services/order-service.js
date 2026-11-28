import api from "../config/api";

// Pedidos ficam no MongoDB via backend (/api/pedidos). Nada é salvo no navegador.
const BASE_URL = "/api/pedidos";

// mesmos valores do enum StatusPedido do backend
export const ORDER_STATUSES = [
  { value: "PENDENTE", label: "Pendente" },
  { value: "PAGO", label: "Pago" },
  { value: "ENVIADO", label: "Enviado" },
  { value: "ENTREGUE", label: "Entregue" },
  { value: "CANCELADO", label: "Cancelado" },
];

// transições aceitas pelo backend (StatusPedido.podeIrPara)
const NEXT_STATUSES = {
  PENDENTE: ["PAGO", "CANCELADO"],
  PAGO: ["ENVIADO", "CANCELADO"],
  ENVIADO: ["ENTREGUE"],
  ENTREGUE: [],
  CANCELADO: [],
};

/** Status que o pedido pode assumir a partir do atual (inclui o próprio) */
export function allowedStatuses(current) {
  return [current, ...(NEXT_STATUSES[current] || [])];
}

// o Spring devolve uma página ({ content: [...] }); aceita lista simples também
export function extractList(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.content)) return data.content;
  return [];
}

// PedidoDTO do backend -> formato usado nas telas
export function normalizeOrder(pedido) {
  const itens = Array.isArray(pedido.itens) ? pedido.itens : [];
  return {
    id: pedido.id,
    orderCode: pedido.senha || pedido.id,
    customerId: pedido.usuarioId || "",
    customerName: pedido.usuarioNome || "Cliente não identificado",
    customerEmail: pedido.usuarioEmail || "",
    items: itens.map((item) => ({
      productId: item.produtoId,
      name: item.nome || "Produto",
      quantity: Number(item.quantidade || 0),
      unitPrice: Number(item.precoUnitario || 0),
    })),
    total: Number(pedido.valorTotal || 0),
    status: pedido.status || "PENDENTE",
    createdAt: pedido.dataPedido || null,
  };
}

/** Carrinho do site -> corpo do POST /api/pedidos (soma itens do mesmo produto) */
export function cartToRequest(cart) {
  const quantities = new Map();
  cart.forEach((item) => {
    quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
  });
  return {
    itens: [...quantities].map(([produtoId, quantidade]) => ({
      produtoId: String(produtoId),
      quantidade,
    })),
  };
}

/** Mensagem amigável para os erros do backend ao criar/alterar pedidos */
export function orderErrorMessage(error) {
  const res = error && error.response;
  if (!res) return "Sem conexão com o servidor. Tente novamente.";
  if (res.status === 401) return "Entre na sua conta para finalizar o pedido.";
  if (res.status === 403) return "Sua conta não tem permissão para esta ação.";
  const data = res.data;
  const detail = data && (data.message || data.detail || data.error);
  return detail || "Não foi possível concluir o pedido.";
}

export const orderService = {
  /** Cria o pedido no banco. O backend confere preço/estoque e dá baixa no estoque. */
  async create(cart) {
    const response = await api.post(BASE_URL, cartToRequest(cart));
    return normalizeOrder(response.data);
  },

  /** ADMIN: todos os pedidos, do mais recente para o mais antigo */
  async findAll({ page = 0, size = 100, status } = {}) {
    const params = { page, size, sort: "dataPedido,desc" };
    if (status) params.status = status;
    const response = await api.get(BASE_URL, { params });
    return extractList(response.data).map(normalizeOrder);
  },

  /** Pedidos do usuário logado */
  async findMine({ page = 0, size = 20 } = {}) {
    const response = await api.get(`${BASE_URL}/meus`, {
      params: { page, size, sort: "dataPedido,desc" },
    });
    return extractList(response.data).map(normalizeOrder);
  },

  /** ADMIN: muda o status. Cancelar usa a rota própria (devolve o estoque). */
  async updateStatus(order, nextStatus) {
    const response =
      nextStatus === "CANCELADO"
        ? await api.post(`${BASE_URL}/${order.id}/cancelar`)
        : await api.patch(`${BASE_URL}/${order.id}/status`, { status: nextStatus });
    return normalizeOrder(response.data);
  },
};
