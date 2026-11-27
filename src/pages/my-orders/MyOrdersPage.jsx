import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Package, RefreshCw } from "lucide-react";

import Logo from "../../components/Logo";
import ThemeToggle from "../../components/ThemeToggle";
import { authService } from "../../services/auth-service";
import {
  ORDER_STATUSES,
  orderErrorMessage,
  orderService,
} from "../../services/order-service";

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
  if (value === "CANCELADO") return "bg-danger/15 text-danger";
  if (value === "ENVIADO") return "bg-primary-light text-primary-dark";
  return "bg-warning/15 text-warning";
}

// Pedidos do usuário logado: GET /api/pedidos/meus
export function MyOrdersPage() {
  const navigate = useNavigate();
  const [session] = useState(() => authService.getSession());
  const [orders, setOrders] = useState([]);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  async function loadOrders() {
    setState("loading");
    setError("");
    try {
      setOrders(await orderService.findMine({ size: 100 }));
      setState("ready");
    } catch (err) {
      if (err.response && err.response.status === 401) {
        authService.logout();
        navigate("/login");
        return;
      }
      setError(orderErrorMessage(err));
      setState("error");
    }
  }

  useEffect(() => {
    if (!session) {
      navigate("/login", { replace: true });
      return;
    }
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
    } catch (err) {
      setError(orderErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  }

  if (!session) return null;

  return (
    <div className="min-h-screen bg-page">
      <div className="mx-auto max-w-3xl px-5 pb-20 pt-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate("/home")}
            className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 font-body text-sm font-semibold text-primary-dark hover:underline"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar ao catálogo
          </button>
          <Logo />
        </div>

        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="m-0 font-display text-2xl font-bold text-primary-dark sm:text-[32px]">
              Meus pedidos
            </h1>
            <p className="m-0 mt-1 text-sm text-muted">{session.name || session.email}</p>
          </div>
          <button
            type="button"
            onClick={loadOrders}
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary-light px-4 py-2.5 text-sm font-semibold text-primary-dark transition hover:bg-line"
          >
            <RefreshCw className="h-4 w-4" /> Atualizar
          </button>
        </div>

        {error && state === "ready" && (
          <p role="alert" className="m-0 mb-4 rounded-brand-sm bg-danger/10 px-4 py-3 text-sm font-semibold text-danger">
            {error}
          </p>
        )}

        {state === "loading" && (
          <p className="py-12 text-center text-sm text-muted">Carregando seus pedidos...</p>
        )}

        {state === "error" && (
          <div className="rounded-brand border border-danger/30 bg-danger/10 p-8 text-center">
            <p className="m-0 text-sm font-semibold text-danger">{error}</p>
            <button
              type="button"
              onClick={loadOrders}
              className="mt-4 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {state === "ready" && orders.length === 0 && (
          <div className="rounded-brand border border-line bg-surface p-10 text-center">
            <Package className="mx-auto mb-3 h-10 w-10 text-muted" />
            <p className="m-0 text-sm text-muted">Você ainda não fez nenhum pedido.</p>
            <button
              type="button"
              onClick={() => navigate("/home")}
              className="mt-5 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-white hover:bg-primary-dark"
            >
              Ver produtos
            </button>
          </div>
        )}

        {state === "ready" && orders.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-4 p-0">
            {orders.map((order) => (
              <li
                key={order.id}
                className="rounded-brand border border-line bg-surface p-5 shadow-brand-sm"
              >
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                      Código para retirada
                    </span>
                    <strong className="block font-display text-xl tracking-wide text-primary-dark">
                      {order.orderCode}
                    </strong>
                    <span className="text-xs text-muted">{formatDate(order.createdAt)}</span>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(order.status)}`}
                  >
                    {statusLabel(order.status)}
                  </span>
                </div>

                <ul className="m-0 flex list-none flex-col gap-1.5 border-t border-line p-0 pt-3 text-sm">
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

                <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                  {order.status === "PENDENTE" ? (
                    <button
                      type="button"
                      disabled={cancellingId === order.id}
                      onClick={() => handleCancel(order)}
                      className="rounded-full border border-danger bg-transparent px-4 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger hover:text-white disabled:opacity-60"
                    >
                      {cancellingId === order.id ? "Cancelando..." : "Cancelar pedido"}
                    </button>
                  ) : (
                    <span />
                  )}
                  <strong className="font-display text-lg text-primary-dark">
                    {formatPrice(order.total)}
                  </strong>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ThemeToggle />
    </div>
  );
}

export default MyOrdersPage;
