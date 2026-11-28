import { useEffect, useState } from "react";
import { Loader2, LogOut, Package, ShieldCheck } from "lucide-react";

import api from "../config/api";
import { authService } from "../services/auth-service";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.9-6.1C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

// Interface de login do site (clientes e administradores), sempre pelo Google.
// Sem sessão: botão "Continuar com o Google".
// Com sessão: "Você está logado", e-mail, Meus pedidos e Sair.
function LoginModal({ session, onClose, onLogout, onViewOrders }) {
  const [redirecting, setRedirecting] = useState(false);

  // fecha com a tecla Esc
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // o backend cuida do fluxo do Google e volta para /oauth2/redirect com o token
  function handleGoogleLogin() {
    setRedirecting(true);
    const base = String(api.defaults.baseURL || "").replace(/\/$/, "");
    window.location.href = `${base}/oauth2/authorization/google`;
  }

  function handleLogout() {
    authService.logout();
    onLogout();
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-40 flex animate-fadeIn items-center justify-center bg-[#0b2822]/45 p-6 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-[400px] animate-slideUp flex-col rounded-brand bg-surface px-7 pb-7 pt-9 shadow-brand-md"
        role="dialog"
        aria-modal="true"
        aria-label={session ? "Sua conta" : "Entrar"}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full border-none bg-white/85 text-[15px] text-primary-dark transition hover:bg-primary-light"
          onClick={onClose}
          aria-label="Fechar"
        >
          ✕
        </button>

        <div className="mb-4 flex flex-col items-center text-center">
          <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary-light text-primary-dark">
            <ShieldCheck className="h-6 w-6" strokeWidth={2} />
          </span>
          <h2 className="m-0 font-display text-xl text-primary-dark">
            {session ? "Você está logado" : "Entrar"}
          </h2>
          {session ? (
            <p className="mb-0 mt-2 break-all text-sm text-muted">
              {session.email}
              {session.isAdmin && (
                <span className="mt-1 block text-xs font-semibold text-primary-dark">
                  {session.role === "ROLE_SUPER_ADMIN" ? "Super administrador" : "Administrador"}
                </span>
              )}
            </p>
          ) : (
            <p className="mb-0 mt-2 text-sm text-muted">
              Use a sua conta Google para comprar, acompanhar pedidos e avaliar produtos.
            </p>
          )}
        </div>

        {session ? (
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewOrders();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-transparent px-4 py-[11px] font-body text-sm font-semibold text-primary-dark transition hover:bg-primary-light"
            >
              <Package className="h-4 w-4" strokeWidth={2} />
              Meus pedidos
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-full border-none bg-primary px-4 py-[11px] font-body text-sm font-semibold text-white transition hover:-translate-y-px hover:bg-primary-dark"
            >
              <LogOut className="h-4 w-4" strokeWidth={2} />
              Sair
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={redirecting}
            className="mt-2 flex w-full items-center justify-center gap-2.5 rounded-full border border-[#dadce0] bg-white px-4 py-[11px] font-body text-sm font-semibold text-[#3c4043] shadow-[0_1px_3px_rgba(60,64,67,0.15)] transition hover:-translate-y-px hover:shadow-[0_6px_16px_rgba(60,64,67,0.2)] disabled:cursor-wait disabled:opacity-80"
          >
            {redirecting ? <Loader2 className="h-[18px] w-[18px] animate-spin text-[#4285F4]" /> : <GoogleIcon />}
            {redirecting ? "Abrindo o Google..." : "Continuar com o Google"}
          </button>
        )}
      </div>
    </div>
  );
}

export default LoginModal;
