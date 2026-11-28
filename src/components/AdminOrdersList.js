import { useEffect, useMemo, useState } from "react";
import { ChevronDown, RefreshCw, Search } from "lucide-react";

import {
  ORDER_STATUSES,
  allowedStatuses,
  orderErrorMessage,
  orderService,
} from "../services/order-service";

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

const selectClass =
  "rounded-full border border-line bg-page px-3 py-2 font-body text-xs font-semibold text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25";

// Pedidos do banco (GET /api/pedidos) com troca de status.
// Cancelar devolve os itens ao estoque no backend; onStockChanged avisa a loja.
function AdminOrdersList({ onStockChanged }) {
  const [orders, setOrders] = useState([]);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("TODOS");
  const [expandedId, setExpandedId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  async function loadOrders() {
    setState("loading");
    setError("");
    try {
      setOrders(await orderService.findAll());
      setState("ready");
    } catch (err) {
      setError(orderErrorMessage(err));
      setState("error");
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function handleStatusChange(order, nextStatus) {
    if (nextStatus === order.status) return;
    if (
      nextStatus === "CANCELADO" &&
      !window.confirm(`Cancelar o pedido ${order.orderCode}? O estoque dos itens será devolvido.`)
    ) {
      return;
    }
    setError("");
    setUpdatingId(order.id);
    try {
      const updated = await orderService.updateStatus(order, nextStatus);
      setOrders((current) => current.map((item) => (item.id === order.id ? updated : item)));
      if (nextStatus === "CANCELADO" && onStockChanged) onStockChanged();
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  }

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return orders.filter(
      (order) =>
        (filterStatus === "TODOS" || order.status === filterStatus) &&
        (!term ||
          `${order.orderCode} ${order.customerName} ${order.customerEmail}`
            .toLowerCase()
            .includes(term))
    );
  }, [orders, query, filterStatus]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-4 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por código ou cliente"
            className="w-full rounded-full border border-line bg-page py-2.5 pl-10 pr-4 font-body text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={selectClass}
          aria-label="Filtrar por status"
        >
          <option value="TODOS">Todos</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={loadOrders}
          aria-label="Atualizar pedidos"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary-dark transition hover:bg-line"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <p role="alert" className="m-0 mb-3 text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}

      {state === "loading" && <p className="text-sm text-muted">Carregando pedidos...</p>}

      {state === "ready" && (
        <>
          <p className="m-0 mb-3 text-[13px] text-muted">
            {visible.length} {visible.length === 1 ? "pedido" : "pedidos"}
          </p>

          <ul className="m-0 flex flex-1 list-none flex-col gap-3 overflow-y-auto p-0 pb-4">
            {visible.length === 0 && (
              <li className="py-8 text-center text-sm text-muted">Nenhum pedido encontrado.</li>
            )}

            {visible.map((order) => {
              const isOpen = expandedId === order.id;
              const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
              const options = allowedStatuses(order.status);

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
                      <strong className="truncate font-display text-[15px] text-ink">
                        {order.orderCode} · {order.customerName}
                      </strong>
                      <span className="text-xs text-muted">
                        {formatDate(order.createdAt)} · {itemCount}{" "}
                        {itemCount === 1 ? "item" : "itens"} · {formatPrice(order.total)}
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
                      className={`h-5 w-5 shrink-0 text-muted transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="flex flex-col gap-3 border-t border-line bg-page/60 px-4 pb-4 pt-3">
                      {order.customerEmail && (
                        <p className="m-0 text-xs text-muted">{order.customerEmail}</p>
                      )}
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
                        <label className="flex items-center gap-2 text-xs font-semibold text-muted">
                          Status
                          <select
                            value={order.status}
                            disabled={updatingId === order.id || options.length === 1}
                            onChange={(e) => handleStatusChange(order, e.target.value)}
                            className={selectClass}
                          >
                            {ORDER_STATUSES.filter((s) => options.includes(s.value)).map((s) => (
                              <option key={s.value} value={s.value}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </label>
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
        </>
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

export default AdminOrdersList;
