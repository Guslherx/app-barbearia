import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Só deixa entrar quem está logado. */
export const logadoGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.pronto()) ? true : router.parseUrl('/login');
};

/** Só deixa entrar o barbeiro (usuarios/{uid}.admin == true). */
export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const perfil = await auth.pronto();
  if (!perfil) return router.parseUrl('/login');
  return perfil.admin ? true : router.parseUrl('/servicos');
};

/** Login e cadastro: quem já está logado vai direto para a tela inicial. */
export const visitanteGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return (await auth.pronto()) ? router.parseUrl(auth.rotaInicial) : true;
};
