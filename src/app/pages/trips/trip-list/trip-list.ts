import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, of } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import {
  BusSummary,
  DriverSummary,
  FleetLookupService
} from '../../../core/fleet/fleet-lookup.service';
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
  SelectField,
  SelectOption,
  TRIP_STATUS_LABEL,
  TRIP_STATUS_TONE,
  TableCell,
  TableColumn,
  TextField,
  ToastService,
  TripStatus,
  apiErrorMessage,
  isFinalTripStatus,
  matchesSearch,
  optionsOf,
  paginate
} from '../../../shared';
import { Route, routeStretch } from '../../routes/route.model';
import { RouteService } from '../../routes/route.service';
import { Trip, formatDateTime, localDay } from '../trip.model';
import { TripService } from '../trip.service';

const PAGE_SIZE = 10;

const CURRENCY = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Ação destrutiva aguardando confirmação. */
type PendingAction = { kind: 'cancel' | 'delete'; trip: Trip };

/**
 * Listagem de viagens, com filtros, paginação e as ações de cada linha.
 *
 * As viagens trazem só os identificadores da rota, do ônibus e do
 * motorista; os nomes vêm das listagens desses recursos. Ônibus e
 * motoristas só são consultados por quem gerencia a frota.
 */
@Component({
  selector: 'app-trip-list',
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
    TableCell,
    TextField
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A tabela ocupa a altura livre e a paginação fica no rodapé, como no protótipo.
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './trip-list.html'
})
export class TripList {
  private readonly tripService = inject(TripService);
  private readonly routeService = inject(RouteService);
  private readonly fleet = inject(FleetLookupService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly can = PERMISSIONS;
  protected readonly statusLabel = TRIP_STATUS_LABEL;
  protected readonly statusTone = TRIP_STATUS_TONE;
  protected readonly isFinal = isFinalTripStatus;
  protected readonly pageSize = PAGE_SIZE;
  protected readonly stretch = routeStretch;

  private readonly canManage = this.auth.hasAnyRole(...PERMISSIONS.tripManage);
  private readonly seesFleet = this.auth.hasAnyRole(...PERMISSIONS.fleetView);

  protected readonly statusOptions = optionsOf(TRIP_STATUS_LABEL);

  protected readonly filters = inject(FormBuilder).group({
    search: [''],
    // Vindo de "Ver viagens" na listagem de rotas, já abre filtrada pela rota.
    routeId: [inject(ActivatedRoute).snapshot.queryParamMap.get('rota')],
    status: [null as TripStatus | null],
    day: ['']
  });

  private readonly filterValue = toSignal(this.filters.valueChanges, {
    initialValue: this.filters.getRawValue()
  });

  protected readonly trips = signal<Trip[]>([]);
  private readonly routes = signal(new Map<string, Route>());
  private readonly buses = signal(new Map<string, BusSummary>());
  private readonly drivers = signal(new Map<string, DriverSummary>());

  protected readonly loading = signal(true);

  /** Rota de uma viagem, se o usuário puder vê-la. */
  protected routeOf(trip: Trip): Route | undefined {
    return this.routes().get(trip.routeId);
  }

  protected readonly page = signal(1);

  protected readonly routeOptions = computed<SelectOption[]>(() =>
    [...this.routes().values()]
      .map(route => ({ value: route.id, label: `${route.code} · ${routeStretch(route)}` }))
      .sort((a, b) => a.label.localeCompare(b.label))
  );

  protected readonly filtered = computed(() => {
    const { search, routeId, status, day } = this.filterValue();

    return this.trips().filter(trip => {
      const route = this.routes().get(trip.routeId);

      return (
        matchesSearch(search, [
          trip.code,
          route?.code ?? '',
          route?.originCity ?? '',
          route?.destinationCity ?? ''
        ]) &&
        (routeId == null || trip.routeId === routeId) &&
        (status == null || trip.status === status) &&
        (!day || localDay(trip.departureTime) === day)
      );
    });
  });

  protected readonly visible = computed(() => paginate(this.filtered(), this.page(), PAGE_SIZE));

  protected readonly columns = computed<TableColumn<Trip>[]>(() => {
    const buses = this.buses();
    const drivers = this.drivers();

    const columns: TableColumn<Trip>[] = [
      { key: 'code', header: 'Código', style: 'code' },
      { key: 'route', header: 'Rota / Trecho' },
      { key: 'departureTime', header: 'Partida', style: 'mono', value: trip => formatDateTime(trip.departureTime) },
      { key: 'arrivalTime', header: 'Chegada', style: 'mono', value: trip => formatDateTime(trip.arrivalTime) }
    ];

    if (this.seesFleet) {
      columns.push(
        {
          key: 'bus',
          header: 'Ônibus',
          style: 'mono',
          value: trip => {
            const bus = buses.get(trip.busId);
            return bus ? `${bus.code} · ${bus.licensePlate}` : null;
          }
        },
        { key: 'driver', header: 'Motorista', value: trip => drivers.get(trip.driverId)?.name }
      );
    }

    columns.push(
      { key: 'price', header: 'Preço', align: 'right', style: 'mono', value: trip => CURRENCY.format(trip.price) },
      { key: 'status', header: 'Situação' }
    );

    return this.canManage ? [...columns, { key: 'actions', header: 'Ações', align: 'right' }] : columns;
  });

  protected readonly pending = signal<PendingAction | null>(null);
  protected readonly confirmOpen = signal(false);
  protected readonly busy = signal(false);

  protected readonly confirmTitle = computed(() =>
    this.pending()?.kind === 'cancel' ? 'Cancelar viagem' : 'Remover viagem'
  );

  protected readonly confirmMessage = computed(() => {
    const pending = this.pending();

    if (pending === null) {
      return '';
    }

    return pending.kind === 'cancel'
      ? `A viagem ${pending.trip.code} passará para a situação Cancelada e não poderá mais ser alterada.`
      : `A viagem ${pending.trip.code} deixará de aparecer nas listagens e liberará a agenda do ônibus e do motorista. O registro continua guardado no sistema.`;
  });

  constructor() {
    // Um filtro novo recomeça a listagem pela primeira página.
    this.filters.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.page.set(1));

    this.load();
  }

  protected load(): void {
    this.loading.set(true);

    forkJoin({
      trips: this.tripService.list(),
      routes: this.optional(this.routeService.list()),
      buses: this.seesFleet ? this.optional(this.fleet.buses()) : of([]),
      drivers: this.seesFleet ? this.optional(this.fleet.drivers()) : of([])
    }).subscribe({
      next: ({ trips, routes, buses, drivers }) => {
        this.routes.set(new Map(routes.map(route => [route.id, route])));
        this.buses.set(new Map(buses.map(bus => [bus.id, bus])));
        this.drivers.set(new Map(drivers.map(driver => [driver.id, driver])));
        this.trips.set(
          [...trips].sort((a, b) => a.departureTime.localeCompare(b.departureTime))
        );
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });
  }

  /** Uma consulta auxiliar que falha não impede a listagem: a coluna fica vazia. */
  private optional<T>(request: Observable<T[]>): Observable<T[]> {
    return request.pipe(catchError(() => of([] as T[])));
  }

  protected clearFilters(): void {
    this.filters.reset({ search: '', routeId: null, status: null, day: '' });
  }

  protected ask(kind: PendingAction['kind'], trip: Trip): void {
    this.pending.set({ kind, trip });
    this.confirmOpen.set(true);
  }

  protected confirm(): void {
    const pending = this.pending();

    if (pending === null) {
      return;
    }

    this.busy.set(true);

    if (pending.kind === 'cancel') {
      this.tripService.cancel(pending.trip).subscribe({
        next: updated => {
          this.trips.update(trips => trips.map(trip => (trip.id === updated.id ? updated : trip)));
          this.finish(`Viagem ${updated.code} cancelada.`);
        },
        error: (error: HttpErrorResponse) => this.fail(error)
      });
    } else {
      this.tripService.delete(pending.trip.id).subscribe({
        next: () => {
          this.trips.update(trips => trips.filter(trip => trip.id !== pending.trip.id));
          this.finish(`Viagem ${pending.trip.code} removida.`);
        },
        error: (error: HttpErrorResponse) => this.fail(error)
      });
    }
  }

  private finish(message: string): void {
    this.busy.set(false);
    this.confirmOpen.set(false);
    this.toast.success(message);
  }

  private fail(error: HttpErrorResponse): void {
    this.busy.set(false);
    this.toast.error(apiErrorMessage(error));
  }
}
