import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { authService } from "./services/auth-service";
import { userService } from "./services/user-service";
import { useUserStore } from "./shared/store/useUserStore";

// Rota /oauth2/redirect: o backend volta do login com Google com ?token=<JWT>.
// Salva o token, confirma no backend com GET /users/me e vai para a loja.
// Sem token, ou com token recusado, volta para o login.
export function OAuthRedirectPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setAuth = useUserStore((state) => state.setAuth);
  const clearUser = useUserStore((state) => state.clearUser);
  const started = useRef(false); // evita rodar duas vezes no StrictMode

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const token = searchParams.get("token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    authService.saveToken(token);

    userService
      .getMe()
      .then((me) => {
        setAuth(token, me);
        navigate("/home", { replace: true });
      })
      .catch(() => {
        // token inválido ou vencido: não deixa a sessão pela metade
        authService.logout();
        clearUser();
        navigate("/login", { replace: true });
      });
  }, [searchParams, navigate, setAuth, clearUser]);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-page">
      <p className="font-body text-sm text-muted">Entrando...</p>
    </div>
  );
}

export default OAuthRedirectPage;
