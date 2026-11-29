import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { CompanySummary, FleetLookupService } from '../../../core/fleet/fleet-lookup.service';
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
import { USER_ROLE_TONE, User } from '../user.model';
import { UserService } from '../user.service';

const PAGE_SIZE = 10;

/**
 * Listagem de usuários, com busca, filtros e as ações de cada linha.
 *
 * A tela inteira é de ADMIN — o `roleGuard` da rota e o próprio
 * controller da API garantem isso.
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
  private readonly fleet = inject(FleetLookupService);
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

  private readonly companies = signal<readonly CompanySummary[]>([]);

  protected readonly filters = inject(FormBuilder).group({
    search: [''],
    role: [null as UserRole | null],
    status: [null as 'active' | 'inactive' | null]
  });

  private readonly filterValues = toSignal(this.filters.valueChanges, {
    initialValue: this.filters.getRawValue()
  });

  protected readonly roleOptions = optionsOf(USER_ROLE_LABEL);

  protected readonly statusOptions: readonly SelectOption<'active' | 'inactive'>[] = [
    { value: 'active', label: 'Ativo' },
    { value: 'inactive', label: 'Inativo' }
  ];

  protected readonly columns: readonly TableColumn<User>[] = [
    { key: 'name', header: 'Nome', style: 'strong' },
    { key: 'email', header: 'E-mail' },
    { key: 'role', header: 'Perfil', width: '11rem' },
    { key: 'company', header: 'Empresa' },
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

      return matchesSearch(search, [user.name, user.email, this.companyOf(user)]);
    });
  });

  protected readonly visible = computed(() => paginate(this.filtered(), this.page(), PAGE_SIZE));

  constructor() {
    this.load();
    this.loadCompanies();

    // Qualquer mudança de filtro devolve a listagem à primeira página.
    this.filters.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.page.set(1));
  }

  /** Nome fantasia da empresa do usuário, ou um traço quando não há. */
  protected companyOf(user: User): string {
    if (user.companyUuid === null) {
      return '';
    }

    const company = this.companies().find(item => item.id === user.companyUuid);

    return company ? company.tradeName || company.corporateName : user.companyUuid;
  }

  /** A própria conta: remover a si mesmo derrubaria a sessão em uso. */
  protected isSelf(user: User): boolean {
    return this.auth.user()?.id === user.id;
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

  private loadCompanies(): void {
    // As empresas só dão nome à coluna: falhando, fica o identificador.
    this.fleet.companies().subscribe({
      next: companies => this.companies.set(companies),
      error: () => {}
    });
  }
}
