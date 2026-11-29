import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { FleetLookupService } from '../../core/fleet/fleet-lookup.service';
import { USER_ROLE_LABEL } from '../../core/models/user.model';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  FISCAL_STATUS_LABEL,
  FISCAL_STATUS_TONE,
  HasRole,
  Icon,
  IconButton,
  PERMISSIONS,
  PageHeader,
  TRIP_STATUS_LABEL,
  TRIP_STATUS_TONE,
  TableCell,
  TableColumn,
  ToastService,
  apiErrorMessage
} from '../../shared';
import { FiscalDocument, documentNumber } from '../fiscal-documents/fiscal-document.model';
import { FiscalDocumentService } from '../fiscal-documents/fiscal-document.service';
import { Route } from '../routes/route.model';
import { RouteService } from '../routes/route.service';
import { Ticket, formatPrice } from '../tickets/ticket.model';
import { TicketService } from '../tickets/ticket.service';
import { Trip } from '../trips/trip.model';
import { TripService } from '../trips/trip.service';
import {
  boardingOn,
  departuresOf,
  formatLongDate,
  formatTime,
  indexById,
  needingAttention,
  routeLabel,
  soldOn,
  sumPrices,
  ticketsByTrip
} from './painel.model';

/** Quantas vendas recentes cabem no quadro sem virar listagem. */
const RECENT_SALES = 5;

/**
 * Painel de entrada: o dia de hoje em números, as saídas programadas e
 * o que está parado esperando alguém.
 *
 * Cada quadro só é buscado e só aparece para quem a API atenderia —
 * ver `PERMISSIONS`. O fiscal, que não lista passagens, recebe a tela
 * com as saídas do dia e nada de vendas; é o que ele precisa para
 * conferir embarque.
 */
@Component({
  selector: 'app-painel',
  imports: [
    RouterLink,
    Avatar,
    Badge,
    Button,
    DataTable,
    HasRole,
    Icon,
    IconButton,
    PageHeader,
    TableCell
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './painel.html'
})
export class Painel {
  private readonly auth = inject(AuthService);
  private readonly tickets = inject(TicketService);
  private readonly trips = inject(TripService);
  private readonly routes = inject(RouteService);
  private readonly fiscal = inject(FiscalDocumentService);
  private readonly fleet = inject(FleetLookupService);
  private readonly toast = inject(ToastService);

  protected readonly can = PERMISSIONS;
  protected readonly tripStatusLabel = TRIP_STATUS_LABEL;
  protected readonly tripStatusTone = TRIP_STATUS_TONE;
  protected readonly fiscalStatusLabel = FISCAL_STATUS_LABEL;
  protected readonly fiscalStatusTone = FISCAL_STATUS_TONE;
  protected readonly documentNumber = documentNumber;
  protected readonly formatPrice = formatPrice;
  protected readonly formatTime = formatTime;

  protected readonly user = this.auth.user;

  protected readonly roleLabel = computed(() => {
    const current = this.user();

    return current === null ? '' : USER_ROLE_LABEL[current.role];
  });

  /**
   * Instante em que a tela abriu, usado como "hoje" por todas as contas.
   *
   * Fixo de propósito: se cada conta chamasse `new Date()`, uma aberta
   * às 23h59 poderia classificar metade dos quadros em dias diferentes.
   */
  private readonly now = new Date();

  protected readonly today = formatLongDate(this.now);

  protected readonly seesTickets = this.auth.hasAnyRole(...PERMISSIONS.ticketList);
  protected readonly seesFiscal = this.auth.hasAnyRole(...PERMISSIONS.fiscalList);

  /**
   * A lotação do ônibus vem de `GET /buses`, que a API só abre a ADMIN
   * e FLEET_MANAGER. Sem ela a coluna mostra o número vendido e nada
   * mais — é a mesma limitação que impede o bilheteiro de ver o mapa de
   * poltronas na venda.
   */
  protected readonly seesCapacity = this.auth.hasAnyRole(...PERMISSIONS.fleetView);

  protected readonly loadingTrips = signal(true);
  protected readonly loadingTickets = signal(this.seesTickets);
  protected readonly loadingFiscal = signal(this.seesFiscal);

  private readonly allTrips = signal<readonly Trip[]>([]);
  private readonly allTickets = signal<readonly Ticket[]>([]);
  private readonly allRoutes = signal<readonly Route[]>([]);
  private readonly allDocuments = signal<readonly FiscalDocument[]>([]);
  private readonly capacityByBus = signal<ReadonlyMap<string, number>>(new Map());

  private readonly routeIndex = computed(() => indexById(this.allRoutes()));
  private readonly soldByTrip = computed(() => ticketsByTrip(this.allTickets()));

  /** Saídas de hoje, já ordenadas pela hora de partida. */
  protected readonly departures = computed(() => departuresOf(this.allTrips(), this.now));

  /** A próxima partida ainda por sair, para o rodapé do quadro de saídas. */
  protected readonly nextDeparture = computed(() =>
    this.departures().find(trip => new Date(trip.departureTime) > this.now)
  );

  protected readonly nextDepartureId = computed(() => this.nextDeparture()?.id ?? null);

  protected readonly soldToday = computed(() => soldOn(this.allTickets(), this.now));
  protected readonly revenueToday = computed(() => sumPrices(this.soldToday()));
  protected readonly boardingToday = computed(() => boardingOn(this.allTickets(), this.now));

  protected readonly recentSales = computed(() => this.soldToday().slice(0, RECENT_SALES));

  protected readonly attention = computed(() => needingAttention(this.allDocuments()));

  protected readonly rejected = computed(
    () => this.attention().filter(document => document.status === 'REJECTED').length
  );

  /**
   * A coluna de vendidas só existe para quem lista passagens: ao fiscal
   * ela não traria número nenhum, e uma coluna de traços é pior que
   * nenhuma coluna.
   */
  protected readonly departureColumns: readonly TableColumn<Trip>[] = [
    { key: 'departureTime', header: 'Partida', width: '84px' },
    { key: 'code', header: 'Código', width: '140px', style: 'mono' },
    { key: 'routeId', header: 'Rota' },
    { key: 'status', header: 'Situação', width: '132px' },
    ...(this.seesTickets
      ? [{ key: 'sold', header: 'Ocupação', width: '150px', align: 'right' } as TableColumn<Trip>]
      : [])
  ];

  protected readonly attentionColumns: readonly TableColumn<FiscalDocument>[] = [
    { key: 'number', header: 'Documento', width: '110px', style: 'mono' },
    { key: 'passengerName', header: 'Passageiro' },
    { key: 'status', header: 'Situação', width: '120px' },
    // Largura fixa para o motivo quebrar numa medida legível em vez de
    // virar uma coluna de uma palavra por linha no celular.
    { key: 'rejectionReason', header: 'Motivo', width: '320px', wrap: true },
    { key: 'actions', header: '', width: '56px', align: 'right' }
  ];

  /**
   * O quadro de vendas é estreito, então o código da passagem fica de
   * fora: quem precisa dele abre a passagem pelo botão ao lado.
   */
  protected readonly saleColumns: readonly TableColumn<Ticket>[] = [
    { key: 'passengerName', header: 'Passageiro' },
    { key: 'createdAt', header: 'Hora', width: '68px' },
    { key: 'price', header: 'Valor', width: '104px', align: 'right' },
    { key: 'actions', header: '', width: '52px', align: 'right' }
  ];

  constructor() {
    this.loadTrips();

    if (this.seesTickets) {
      this.loadTickets();
    }

    if (this.seesFiscal) {
      this.loadFiscal();
    }
  }

  /** Quantas passagens ativas a viagem já vendeu. */
  protected soldFor(tripId: string): number {
    return this.soldByTrip().get(tripId) ?? 0;
  }

  /** Poltronas do ônibus da viagem, ou `null` quando o perfil não as vê. */
  protected capacityFor(trip: Trip): number | null {
    return this.capacityByBus().get(trip.busId) ?? null;
  }

  /** Ocupação em porcentagem, para a barra ao lado do número. */
  protected occupancyFor(trip: Trip): number {
    const capacity = this.capacityFor(trip);

    if (capacity === null || capacity === 0) {
      return 0;
    }

    return Math.min(100, Math.round((this.soldFor(trip.id) / capacity) * 100));
  }

  protected routeOf(trip: Trip): string {
    return routeLabel(this.routeIndex(), trip.routeId);
  }

  private loadTrips(): void {
    this.trips.list().subscribe({
      next: trips => {
        this.allTrips.set(trips);
        this.loadingTrips.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loadingTrips.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });

    // As rotas só dão nome às saídas: se falharem, a tabela segue com
    // os demais campos em vez de ficar vazia.
    this.routes.list().subscribe({ next: routes => this.allRoutes.set(routes), error: () => {} });

    // A lotação é um enfeite útil, não um dado da tela: falhando, a
    // coluna mostra só o número vendido.
    if (this.seesCapacity) {
      this.fleet.buses().subscribe({
        next: buses => this.capacityByBus.set(new Map(buses.map(bus => [bus.id, bus.capacity]))),
        error: () => {}
      });
    }
  }

  private loadTickets(): void {
    this.tickets.list().subscribe({
      next: tickets => {
        this.allTickets.set(tickets);
        this.loadingTickets.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loadingTickets.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });
  }

  private loadFiscal(): void {
    this.fiscal.list().subscribe({
      next: documents => {
        this.allDocuments.set(documents);
        this.loadingFiscal.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loadingFiscal.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });
  }
}
