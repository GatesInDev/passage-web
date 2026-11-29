import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';

import { NavItem, PERMISSIONS, Topbar } from '../../shared';
import { AuthService } from '../auth/auth.service';

/**
 * Estrutura das telas autenticadas: barra superior com os módulos e,
 * abaixo, a página da rota filha.
 *
 * Cada módulo novo entra em `modules`, com os perfis de `PERMISSIONS`
 * que podem vê-lo.
 */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, Topbar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-screen flex-col bg-canvas' },
  template: `
    <app-topbar
      [items]="modules"
      [role]="auth.user()?.role ?? null"
      [userName]="auth.user()?.email ?? ''"
      (userClick)="logout()"
    />

    <main class="flex flex-1 flex-col">
      <router-outlet />
    </main>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly modules: readonly NavItem[] = [
    { label: 'Painel', link: '/painel', exact: true },
    { label: 'Frotas & Empresas', link: '/frotas', roles: PERMISSIONS.fleetView },
    { label: 'Motoristas', link: '/motoristas', roles: PERMISSIONS.fleetView },
    { label: 'Rotas', link: '/rotas', roles: PERMISSIONS.routeView },
    { label: 'Viagens', link: '/viagens', roles: PERMISSIONS.tripView },
    { label: 'Passagens', link: '/passagens', roles: PERMISSIONS.ticketList },
    { label: 'Fiscal', link: '/documentos-fiscais', roles: PERMISSIONS.fiscalList },
    { label: 'Usuários', link: '/usuarios', roles: PERMISSIONS.userManage }
  ];

  protected logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
