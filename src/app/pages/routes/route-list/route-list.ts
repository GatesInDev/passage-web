import { HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { FleetLookupService } from '../../../core/fleet/fleet-lookup.service';
import {
  Badge,
  Breadcrumb,
  Button,
  ConfirmDialog,
  DataTable,
  FilterPanel,
  HasRole,
  Icon,
  IconButton,
  PERMISSIONS,
  PageHeader,
  Pagination,
  ROUTE_SCOPE_LABEL,
  ROUTE_SCOPE_TONE,
  RouteScope,
  SelectField,
  SelectOption,
  StatusBadge,
  TableCell,
  TableColumn,
  TextField,
  ToastService,
  apiErrorMessage,
  formatDuration,
  matchesSearch,
  optionsOf,
  paginate,
} from '../../../shared';
import { Route, routeStretch } from '../route.model';
import { RouteService } from '../route.service';

const PAGE_SIZE = 10;

const DISTANCE = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/**
 * Listagem de rotas, com filtros, paginação e as ações de cada linha.
 *
 * A API devolve todas as rotas visíveis ao usuário de uma vez; os filtros
 * e a paginação são feitos no navegador.
 */
@Component({
  selector: 'app-route-list',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Badge,
    Breadcrumb,
    Button,
    ConfirmDialog,
    DataTable,
    FilterPanel,
    HasRole,
    Icon,
    IconButton,
    PageHeader,
    Pagination,
    SelectField,
    StatusBadge,
    TableCell,
    TextField,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A tabela ocupa a altura livre e a paginação fica no rodapé, como no protótipo.
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './route-list.html',
})
export class RouteList {
  private readonly routeService = inject(RouteService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly fleet = inject(FleetLookupService);
  private readonly document = inject(DOCUMENT);

  protected readonly can = PERMISSIONS;
  protected readonly scopeLabel = ROUTE_SCOPE_LABEL;
  protected readonly scopeTone = ROUTE_SCOPE_TONE;
  protected readonly stretch = routeStretch;
  protected readonly pageSize = PAGE_SIZE;

  protected readonly scopeOptions = optionsOf(ROUTE_SCOPE_LABEL);
  protected readonly statusOptions: SelectOption<boolean>[] = [
    { value: true, label: 'Ativa' },
    { value: false, label: 'Inativa' },
  ];

  protected readonly filters = inject(FormBuilder).group({
    search: [''],
    scope: [null as RouteScope | null],
    active: [null as boolean | null],
    companyUuid: [null as string | null],
  });

  /** Só o ADMIN vê rotas de várias empresas; o gestor vê apenas as da própria. */
  protected readonly filtersByCompany = this.auth.hasAnyRole('ADMIN');
  protected readonly companyOptions = signal<SelectOption[]>([]);

  private readonly filterValue = toSignal(this.filters.valueChanges, {
    initialValue: this.filters.getRawValue(),
  });

  protected readonly routes = signal<Route[]>([]);
  protected readonly loading = signal(true);
  protected readonly page = signal(1);

  protected readonly filtered = computed(() => {
    const { search, scope, active, companyUuid } = this.filterValue();

    return this.routes().filter(
      route =>
        matchesSearch(search, [route.code, route.name, route.originCity, route.destinationCity]) &&
        (scope == null || route.serviceScope === scope) &&
        (active == null || route.isActive === active) &&
        (companyUuid == null || route.companyUuid === companyUuid),
    );
  });

  protected readonly visible = computed(() => paginate(this.filtered(), this.page(), PAGE_SIZE));

  protected readonly columns: TableColumn<Route>[] = [
    { key: 'code', header: 'Código', style: 'code' },
    { key: 'description', header: 'Descrição / Trecho' },
    { key: 'serviceScope', header: 'Tipo' },
    {
      key: 'distanceKm',
      header: 'Distância',
      align: 'right',
      style: 'mono',
      value: route => `${DISTANCE.format(route.distanceKm)} km`,
    },
    {
      key: 'estimatedDurationMinutes',
      header: 'Duração',
      align: 'right',
      style: 'mono',
      value: route => formatDuration(route.estimatedDurationMinutes),
    },
    { key: 'regulatoryAgency', header: 'Órgão regulador', style: 'muted' },
    { key: 'status', header: 'Status' },
    { key: 'actions', header: 'Ações', align: 'right' },
  ];

  protected readonly removing = signal<Route | null>(null);
  protected readonly removeOpen = signal(false);
  protected readonly deleting = signal(false);

  constructor() {
    // Um filtro novo recomeça a listagem pela primeira página.
    this.filters.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.page.set(1));

    this.load();

    if (this.filtersByCompany) {
      this.loadCompanies();
    }
  }

  /** Empresas para o filtro do ADMIN; se a consulta falhar, o filtro só fica vazio. */
  private loadCompanies(): void {
    this.fleet
      .companies()
      .pipe(catchError(() => of([])))
      .subscribe(companies => {
        const names = new Map(
          companies.map(company => [company.id, company.tradeName || company.corporateName]),
        );

        this.companyOptions.set(
          [...names]
            .map(([value, label]) => ({ value, label }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        );
      });
  }

  protected load(): void {
    this.loading.set(true);

    this.routeService.list().subscribe({
      next: routes => {
        this.routes.set([...routes].sort((a, b) => a.code.localeCompare(b.code)));
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }

  protected clearFilters(): void {
    this.filters.reset({ search: '', scope: null, active: null, companyUuid: null });
  }

  /** Baixa as rotas filtradas em CSV, separado por ponto e vírgula (padrão do Excel em pt-BR). */
  protected exportCsv(): void {
    const header = [
      'Código',
      'Nome',
      'Origem',
      'UF origem',
      'Destino',
      'UF destino',
      'Tipo',
      'Distância (km)',
      'Duração (min)',
      'Órgão regulador',
      'Situação',
    ];
    const rows = this.filtered().map(route => [
      route.code,
      route.name,
      route.originCity,
      route.originState,
      route.destinationCity,
      route.destinationState,
      ROUTE_SCOPE_LABEL[route.serviceScope],
      String(route.distanceKm).replace('.', ','),
      String(route.estimatedDurationMinutes),
      route.regulatoryAgency,
      route.isActive ? 'Ativa' : 'Inativa',
    ]);

    const csv = [header, ...rows]
      .map(line => line.map(cell => `"${cell.replaceAll('"', '""')}"`).join(';'))
      .join('\r\n');

    // O BOM faz o Excel reconhecer os acentos.
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');

    link.href = url;
    link.download = 'rotas.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  protected askRemove(route: Route): void {
    this.removing.set(route);
    this.removeOpen.set(true);
  }

  protected remove(): void {
    const route = this.removing();

    if (route === null) {
      return;
    }

    this.deleting.set(true);

    this.routeService.delete(route.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.removeOpen.set(false);
        this.routes.update(routes => routes.filter(item => item.id !== route.id));
        this.toast.success(`Rota ${route.code} removida.`);
      },
      error: (error: HttpErrorResponse) => {
        this.deleting.set(false);
        this.toast.error(apiErrorMessage(error));
      },
    });
  }
}
