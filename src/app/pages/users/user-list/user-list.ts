import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { USER_ROLE_LABEL, UserRole } from '../../../core/models/user.model';
import {
  Badge,
  Breadcrumb,
  Button,
  ConfirmDialog,
  DataTable,
  FilterPanel,
  Icon,
  IconButton,
  PageHeader,
  Pagination,
  SelectField,
  SelectOption,
  StatusBadge,
  TableCell,
  TableColumn,
  TextField,
  ToastService,
  apiErrorMessage,
  matchesSearch,
  optionsOf,
  paginate
} from '../../../shared';
import { USER_ROLE_TONE, User, assignableRoles } from '../user.model';
import { UserService } from '../user.service';

const PAGE_SIZE = 10;

/**
 * Listagem de usuários, com busca, filtros e as ações de cada linha.
 *
 * Mostra os usuários da empresa de quem está operando — a API já
 * devolve a lista recortada. Por isso não há coluna de empresa: seria a
 * mesma em todas as linhas.
 */
@Component({
  selector: 'app-user-list',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Badge,
    Breadcrumb,
    Button,
    ConfirmDialog,
    DataTable,
    FilterPanel,
    Icon,
    IconButton,
    PageHeader,
    Pagination,
    SelectField,
    StatusBadge,
    TableCell,
    TextField
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A tabela ocupa a altura livre e a paginação fica no rodapé.
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './user-list.html'
})
export class UserList {
  private readonly service = inject(UserService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly roleLabel = USER_ROLE_LABEL;
  protected readonly roleTone = USER_ROLE_TONE;

  protected readonly loading = signal(true);
  protected readonly users = signal<readonly User[]>([]);
  protected readonly page = signal(1);

  /** Usuário aguardando confirmação da remoção. */
  protected readonly removing = signal<User | null>(null);
  protected readonly confirmOpen = signal(false);
  protected readonly busy = signal(false);

  protected readonly filters = inject(FormBuilder).group({
    search: [''],
    role: [null as UserRole | null],
    status: [null as 'active' | 'inactive' | null]
  });

  private readonly filterValues = toSignal(this.filters.valueChanges, {
    initialValue: this.filters.getRawValue()
  });

  protected readonly roleOptions = optionsOf(USER_ROLE_LABEL).filter(option =>
    assignableRoles(this.auth.hasAnyRole('ADMIN')).includes(option.value)
  );

  protected readonly statusOptions: readonly SelectOption<'active' | 'inactive'>[] = [
    { value: 'active', label: 'Ativo' },
    { value: 'inactive', label: 'Inativo' }
  ];

  protected readonly columns: readonly TableColumn<User>[] = [
    { key: 'name', header: 'Nome', style: 'strong' },
    { key: 'email', header: 'E-mail' },
    { key: 'role', header: 'Perfil', width: '11rem' },
    { key: 'status', header: 'Situação', width: '8rem' },
    { key: 'actions', header: 'Ações', align: 'right', width: '7rem' }
  ];

  protected readonly filtered = computed<readonly User[]>(() => {
    const { search, role, status } = this.filterValues();

    return this.users().filter(user => {
      if (role && user.role !== role) {
        return false;
      }

      if (status === 'active' && !user.isActive) {
        return false;
      }

      if (status === 'inactive' && user.isActive) {
        return false;
      }

      return matchesSearch(search, [user.name, user.email]);
    });
  });

  protected readonly visible = computed(() => paginate(this.filtered(), this.page(), PAGE_SIZE));

  constructor() {
    this.load();

    // Qualquer mudança de filtro devolve a listagem à primeira página.
    this.filters.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.page.set(1));
  }

  /** A própria conta: remover a si mesmo derrubaria a sessão em uso. */
  protected isSelf(user: User): boolean {
    return this.auth.user()?.id === user.id;
  }

  /**
   * Só o administrador mexe na conta de outro administrador — a API
   * recusa com 403, e aqui as ações nem aparecem.
   */
  protected canManage(user: User): boolean {
    return user.role !== 'ADMIN' || this.auth.hasAnyRole('ADMIN');
  }

  protected clearFilters(): void {
    this.filters.reset({ search: '', role: null, status: null });
  }

  protected ask(user: User): void {
    this.removing.set(user);
    this.confirmOpen.set(true);
  }

  protected confirm(): void {
    const user = this.removing();

    if (!user) {
      return;
    }

    this.busy.set(true);

    this.service.delete(user.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.confirmOpen.set(false);
        this.toast.success(`Usuário ${user.name} removido.`);
        this.load();
      },
      error: (error: HttpErrorResponse) => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });
  }

  private load(): void {
    this.loading.set(true);

    this.service.list().subscribe({
      next: users => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });
  }
}
