import { useEffect, useState } from "react";
import { ChevronDown, Package, RefreshCw } from "lucide-react";

import { ORDER_STATUSES, orderErrorMessage, orderService } from "../services/order-service";

function formatPrice(value) {
  return `R$ ${Number(value || 0).toFixed(2).replace(".", ",")}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

function statusLabel(value) {
  return ORDER_STATUSES.find((status) => status.value === value)?.label || value;
}

function statusClass(value) {
  if (value === "ENTREGUE" || value === "PAGO") return "bg-success/15 text-success";
  if (value === "CANCELADO") return "bg-danger text-white";
  if (value === "ENVIADO") return "bg-primary-light text-primary-dark";
  return "bg-star/20 text-star";
}

// Pedidos do usuário logado (GET /api/pedidos/meus).
// Pedido pendente pode ser cancelado pelo próprio cliente (o estoque volta).
function MyOrdersList({ onStockChanged, onSessionExpired }) {
  const [orders, setOrders] = useState([]);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  async function loadOrders() {
    setState("loading");
    setError("");
    try {
      setOrders(await orderService.findMine({ size: 100 }));
      setState("ready");
    } catch (err) {
      if (err.response && err.response.status === 401 && onSessionExpired) {
        onSessionExpired();
        return;
      }
      setError(orderErrorMessage(err));
      setState("error");
    }
  }

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCancel(order) {
    if (!window.confirm(`Cancelar o pedido ${order.orderCode}?`)) return;
    setCancellingId(order.id);
    setError("");
    try {
      const updated = await orderService.updateStatus(order, "CANCELADO");
      setOrders((current) => current.map((item) => (item.id === order.id ? updated : item)));
      if (onStockChanged) onStockChanged();
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="m-0 text-[13px] text-muted">
          {state === "ready"
            ? `${orders.length} ${orders.length === 1 ? "pedido" : "pedidos"}`
            : " "}
        </p>
        <button
          type="button"
          onClick={loadOrders}
          className="flex items-center gap-1.5 rounded-full bg-primary-light px-3.5 py-2 font-body text-[13px] font-semibold text-primary-dark transition hover:bg-line"
        >
          <RefreshCw className="h-4 w-4" /> Atualizar
        </button>
      </div>

      {error && (
        <p role="alert" className="m-0 mb-3 text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}

      {state === "loading" && <p className="text-sm text-muted">Carregando seus pedidos...</p>}

      {state === "ready" && orders.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <Package className="h-9 w-9 text-muted" />
          <p className="m-0 text-sm text-muted">Você ainda não fez nenhum pedido.</p>
        </div>
      )}

      {state === "ready" && orders.length > 0 && (
        <ul className="m-0 flex flex-1 list-none flex-col gap-3 overflow-y-auto p-0 pb-4">
          {orders.map((order) => {
            const isOpen = expandedId === order.id;
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

            return (
              <li
                key={order.id}
                className="shrink-0 overflow-hidden rounded-brand border border-line bg-surface"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setExpandedId(isOpen ? null : order.id)}
                  className="flex w-full cursor-pointer items-center gap-3.5 border-none bg-transparent p-3 text-left font-[inherit] transition hover:bg-primary-light/50"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Código para retirada
                    </span>
                    <strong className="font-display text-[17px] tracking-wide text-primary-dark">
                      {order.orderCode}
                    </strong>
                    <span className="text-xs text-muted">
                      {formatDate(order.createdAt)} · {itemCount} {itemCount === 1 ? "item" : "itens"} ·{" "}
                      {formatPrice(order.total)}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${statusClass(
                      order.status
                    )}`}
                  >
                    {statusLabel(order.status)}
                  </span>

                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {isOpen && (
                  <div className="flex flex-col gap-3 border-t border-line bg-page/60 px-4 pb-4 pt-3">
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
                      {order.items.map((item, index) => (
                        <li key={`${item.productId}-${index}`} className="flex justify-between gap-3">
                          <span className="text-ink">
                            {item.quantity} × {item.name}
                          </span>
                          <span className="shrink-0 text-muted">
                            {formatPrice(item.unitPrice * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex items-center justify-between border-t border-line pt-3">
                      {order.status === "PENDENTE" ? (
                        <button
                          type="button"
                          disabled={cancellingId === order.id}
                          onClick={() => handleCancel(order)}
                          className="rounded-full border border-danger bg-transparent px-4 py-1.5 font-body text-xs font-semibold text-danger transition hover:bg-danger hover:text-white disabled:opacity-60"
                        >
                          {cancellingId === order.id ? "Cancelando..." : "Cancelar pedido"}
                        </button>
                      ) : (
                        <span />
                      )}
                      <strong className="font-display text-base text-primary-dark">
                        {formatPrice(order.total)}
                      </strong>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {state === "error" && (
        <button
          type="button"
          onClick={loadOrders}
          className="w-fit rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}

export default MyOrdersList;
