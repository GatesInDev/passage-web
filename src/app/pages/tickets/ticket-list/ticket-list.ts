import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';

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
  StatusBadge,
  TRIP_STATUS_LABEL,
  TRIP_STATUS_TONE,
  TableCell,
  TableColumn,
  TextField,
  ToastService,
  apiErrorMessage,
  matchesSearch,
  paginate
} from '../../../shared';
import { Trip } from '../../trips/trip.model';
import { TripService } from '../../trips/trip.service';
import { Ticket, formatDateTime, formatPrice } from '../ticket.model';
import { TicketService } from '../ticket.service';

const PAGE_SIZE = 10;

/**
 * Listagem de passagens vendidas, com busca, filtros e as ações de cada
 * linha.
 *
 * A passagem traz apenas o identificador da viagem; o código e o trecho
 * vêm da listagem de viagens, que qualquer usuário autenticado consulta.
 */
@Component({
  selector: 'app-ticket-list',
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
    TextField
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A tabela ocupa a altura livre e a paginação fica no rodapé.
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './ticket-list.html'
})
export class TicketList {
  private readonly ticketService = inject(TicketService);
  private readonly tripService = inject(TripService);
  private readonly toast = inject(ToastService);

  protected readonly can = PERMISSIONS;
  protected readonly pageSize = PAGE_SIZE;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatPrice = formatPrice;
  protected readonly tripStatusLabel = TRIP_STATUS_LABEL;
  protected readonly tripStatusTone = TRIP_STATUS_TONE;

  protected readonly loading = signal(true);
  protected readonly tickets = signal<readonly Ticket[]>([]);
  protected readonly page = signal(1);

  /** Passagem aguardando confirmação do cancelamento. */
  protected readonly removing = signal<Ticket | null>(null);
  protected readonly confirmOpen = signal(false);
  protected readonly busy = signal(false);

  private readonly trips = toSignal(
    this.tripService.list().pipe(catchError(() => of([] as Trip[]))),
    { initialValue: [] as Trip[] }
  );

  protected readonly filters = inject(FormBuilder).group({
    search: [''],
    tripId: [null as string | null],
    status: [null as 'active' | 'inactive' | null]
  });

  private readonly filterValues = toSignal(this.filters.valueChanges, {
    initialValue: this.filters.getRawValue()
  });

  protected readonly statusOptions: readonly SelectOption<'active' | 'inactive'>[] = [
    { value: 'active', label: 'Ativa' },
    { value: 'inactive', label: 'Inativa' }
  ];

  protected readonly tripOptions = computed<readonly SelectOption<string>[]>(() =>
    this.trips().map(trip => ({ value: trip.id, label: trip.code }))
  );

  protected readonly columns: readonly TableColumn<Ticket>[] = [
    { key: 'code', header: 'Código', style: 'code' },
    { key: 'passengerName', header: 'Passageiro', style: 'strong' },
    { key: 'trip', header: 'Viagem' },
    // Duas situações convivem na linha, então nenhuma se chama só
    // "Situação": a da viagem muda sozinha, a da passagem é da venda.
    { key: 'tripStatus', header: 'Situação da viagem', width: '9.5rem' },
    { key: 'seat', header: 'Poltrona', align: 'center', width: '7rem' },
    { key: 'price', header: 'Valor', align: 'right', width: '8rem' },
    { key: 'status', header: 'Situação da passagem', width: '10.5rem' },
    { key: 'actions', header: 'Ações', align: 'right', width: '8rem' }
  ];

  protected readonly filtered = computed<readonly Ticket[]>(() => {
    const { search, tripId, status } = this.filterValues();

    return this.tickets().filter(ticket => {
      const trip = this.tripOf(ticket);

      if (tripId && ticket.tripId !== tripId) {
        return false;
      }

      if (status === 'active' && !ticket.isActive) {
        return false;
      }

      if (status === 'inactive' && ticket.isActive) {
        return false;
      }

      return matchesSearch(search, [
        ticket.code,
        ticket.passengerName,
        ticket.passengerDocument,
        trip?.code ?? ''
      ]);
    });
  });

  protected readonly visible = computed(() => paginate(this.filtered(), this.page(), PAGE_SIZE));

  constructor() {
    this.load();

    // Qualquer mudança de filtro devolve a listagem à primeira página.
    this.filters.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.page.set(1));
  }

  protected tripOf(ticket: Ticket): Trip | undefined {
    return this.trips().find(trip => trip.id === ticket.tripId);
  }

  protected clearFilters(): void {
    this.filters.reset({ search: '', tripId: null, status: null });
  }

  protected ask(ticket: Ticket): void {
    this.removing.set(ticket);
    this.confirmOpen.set(true);
  }

  protected confirm(): void {
    const ticket = this.removing();

    if (!ticket) {
      return;
    }

    this.busy.set(true);

    this.ticketService.cancel(ticket.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.confirmOpen.set(false);
        this.toast.success(`Passagem ${ticket.code} cancelada.`);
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

    this.ticketService.list().subscribe({
      next: tickets => {
        this.tickets.set(tickets);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });
  }
}
