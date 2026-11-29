import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { USER_ROLE_LABEL, UserRole } from '../../../core/models/user.model';
import { Avatar } from '../avatar/avatar';
import { Icon } from '../icon/icon';

export interface NavItem {
  label: string;
  /** Rota do módulo. */
  link: string;
  /** Considera ativo só quando a URL for exatamente `link`. */
  exact?: boolean;
  /**
   * Perfis que enxergam o item. Sem a lista, aparece para todos.
   *
   * Use as mesmas regras dos `@PreAuthorize` da API — veja `PERMISSIONS`
   * em `shared/domain/permissions.ts`.
   */
  roles?: readonly UserRole[];
}

/**
 * Barra superior da aplicação: marca, módulos e conta do usuário.
 *
 * O conteúdo projetado fica à direita, antes do avatar — no protótipo,
 * o botão "Log de Auditoria".
 *
 * Uso:
 *   <app-topbar
 *     version="v2.4.1"
 *     [items]="modules"
 *     [role]="auth.user()?.role ?? null"
 *     [userName]="auth.user()?.email ?? ''"
 *     (logout)="logout()"
 *   >
 *     <button app-button variant="dark" size="sm" type="button">Log de Auditoria</button>
 *   </app-topbar>
 *
 * Esconder um módulo aqui é só conveniência de interface: quem garante
 * o acesso é o `roleGuard` da rota e, no fim, a própria API.
 */
@Component({
  selector: 'app-topbar',
  imports: [RouterLink, RouterLinkActive, Avatar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '(document:click)': 'closeOnOutsideClick($event)',
    '(document:keydown.escape)': 'closeAccountMenu()'
  },
  templateUrl: './topbar.html'
})
export class Topbar {
  readonly brand = input('Passage');
  readonly version = input('');

  readonly items = input<readonly NavItem[]>([]);

  /** Perfil do usuário logado, usado para filtrar os módulos. */
  readonly role = input<UserRole | null>(null);

  /** Nome exibido como iniciais no avatar. Vazio esconde o avatar. */
  readonly userName = input('');

  /** Clique no botão de menu, à esquerda da marca. */
  readonly menuClick = output<void>();

  /** "Sair" do menu da conta. Encerrar a sessão é de quem usa a barra. */
  readonly logout = output<void>();

  protected readonly visibleItems = computed(() => {
    const role = this.role();

    return this.items().filter(
      item => item.roles === undefined || (role !== null && item.roles.includes(role))
    );
  });

  /** Perfil por extenso, no menu da conta. */
  protected readonly roleLabel = computed(() => {
    const role = this.role();

    return role === null ? '' : USER_ROLE_LABEL[role];
  });

  protected readonly accountOpen = signal(false);

  private readonly account = viewChild<ElementRef<HTMLElement>>('account');

  protected toggleAccountMenu(): void {
    this.accountOpen.update(open => !open);
  }

  protected closeAccountMenu(): void {
    this.accountOpen.set(false);
  }

  protected signOut(): void {
    this.closeAccountMenu();
    this.logout.emit();
  }

  /**
   * Fecha o menu ao clicar fora dele. O clique no próprio avatar cai
   * dentro de `account` e é tratado pelo botão, que alterna.
   */
  protected closeOnOutsideClick(event: Event): void {
    if (!this.accountOpen()) {
      return;
    }

    const container = this.account()?.nativeElement;

    if (container && !container.contains(event.target as Node)) {
      this.closeAccountMenu();
    }
  }
}
