import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOAuthRedirect } from './useOAuthRedirect';
import { authService } from './services/auth-service';

export function OAuthRedirectPage() {
  const navigate = useNavigate();
  const { token, error } = useOAuthRedirect();

  useEffect(() => {
    // Assim que o token for salvo: admin vai para o painel, cliente para a loja
    if (token) {
      navigate(authService.homePath(), { replace: true });
    }
  }, [token, navigate]);

  if (error) {
    return <div>Erro na autenticação: {error}</div>;
  }

  return <div>Processando autenticação... aguarde.</div>;
}