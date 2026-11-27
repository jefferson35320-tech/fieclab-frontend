import api from "../config/api";

const TOKEN_KEY = "token";

// papéis vindos do backend (claim "role" do JWT)
export const ROLES = {
  SUPER_ADMIN: "ROLE_SUPER_ADMIN",
  ADMIN: "ROLE_ADMIN",
  CLIENTE: "CLIENTE",
};

const ADMIN_ROLES = [ROLES.SUPER_ADMIN, ROLES.ADMIN];

function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

// lê o conteúdo (payload) do JWT; não valida a assinatura (quem valida é o backend)
export function decodeToken(token) {
  try {
    const payload = token.split(".")[1];
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join("")
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export const authService = {
  /**
   * Realiza o login do usuário
   * @param {Object} credentials - { email, password }
   */
  async login(credentials) {
    const response = await api.post("/api/v1/auth/login", credentials);
    if (response.data && response.data.token) {
      localStorage.setItem(TOKEN_KEY, response.data.token);
    }
    return response.data;
  },

  /**
   * Registra um novo usuário
   * @param {Object} userData - { name, email, password }
   */
  async register(userData) {
    const response = await api.post("/api/v1/auth/register", userData);
    return response.data;
  },

  /** Guarda o token recebido (ex.: retorno do login com Google) */
  saveToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
  },

  /** Encerra a sessão removendo o token local */
  logout() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // sem localStorage: nada a limpar
    }
  },

  /** Retorna o token armazenado */
  getToken() {
    return readToken();
  },

  /**
   * Dados do usuário logado tirados do token, ou null se não houver sessão
   * válida (token ausente, ilegível ou vencido).
   * @returns {{ email, name, role, picture, isAdmin } | null}
   */
  getSession() {
    const token = readToken();
    if (!token) return null;

    const claims = decodeToken(token);
    if (!claims || (claims.exp && claims.exp * 1000 <= Date.now())) {
      authService.logout();
      return null;
    }

    const role = claims.role || ROLES.CLIENTE;
    return {
      email: claims.sub || "",
      name: claims.name || "",
      picture: claims.pictureUrl || "",
      role,
      isAdmin: ADMIN_ROLES.includes(role),
    };
  },

  /** Verifica se o usuário possui sessão válida */
  isAuthenticated() {
    return authService.getSession() !== null;
  },

  /** true para ROLE_ADMIN e ROLE_SUPER_ADMIN */
  isAdmin() {
    const session = authService.getSession();
    return !!session && session.isAdmin;
  },

  /** Para onde mandar o usuário depois de entrar */
  homePath() {
    return authService.isAdmin() ? "/admin" : "/home";
  },
};
