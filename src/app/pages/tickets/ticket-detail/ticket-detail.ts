import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';

import {
  Badge,
  Breadcrumb,
  Button,
  ConfirmDialog,
  FISCAL_STATUS_LABEL,
  FISCAL_STATUS_TONE,
  HasRole,
  Icon,
  PERMISSIONS,
  PageHeader,
  SEAT_POSITION_LABEL,
  Spinner,
  StatusBadge,
  ToastService,
  apiErrorMessage
} from '../../../shared';
import { AuthService } from '../../../core/auth/auth.service';
import { FleetLookupService, SeatSummary } from '../../../core/fleet/fleet-lookup.service';
import { FiscalDocument } from '../../fiscal-documents/fiscal-document.model';
import { FiscalDocumentService } from '../../fiscal-documents/fiscal-document.service';
import { Trip } from '../../trips/trip.model';
import { TripService } from '../../trips/trip.service';
import { Ticket, formatDateTime, formatPrice } from '../ticket.model';
import { TicketService } from '../ticket.service';

/**
 * Detalhe de uma passagem, com a viagem de origem e o documento fiscal
 * que ela gerou.
 *
 * O documento é emitido fora da venda, então pode ainda não existir
 * quando a tela abre logo após a emissão.
 */
@Component({
  selector: 'app-ticket-detail',
  imports: [
    RouterLink,
    Badge,
    Breadcrumb,
    Button,
    ConfirmDialog,
    HasRole,
    Icon,
    PageHeader,
    Spinner,
    StatusBadge
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './ticket-detail.html'
})
export class TicketDetail {
  private readonly ticketService = inject(TicketService);
  private readonly tripService = inject(TripService);
  private readonly fiscalService = inject(FiscalDocumentService);
  private readonly fleet = inject(FleetLookupService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly can = PERMISSIONS;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatPrice = formatPrice;
  protected readonly fiscalLabel = FISCAL_STATUS_LABEL;
  protected readonly fiscalTone = FISCAL_STATUS_TONE;
  protected readonly seatPositionLabel = SEAT_POSITION_LABEL;

  protected readonly ticketId = inject(ActivatedRoute).snapshot.paramMap.get('id')!;

  protected readonly loading = signal(true);
  protected readonly ticket = signal<Ticket | null>(null);
  protected readonly document = signal<FiscalDocument | null>(null);

  protected readonly confirmOpen = signal(false);
  protected readonly busy = signal(false);

  private readonly trips = toSignal(
    this.tripService.list().pipe(catchError(() => of([] as Trip[]))),
    { initialValue: [] as Trip[] }
  );

  protected readonly trip = computed<Trip | undefined>(() => {
    const current = this.ticket();
    return current ? this.trips().find(trip => trip.id === current.tripId) : undefined;
  });

  /**
   * A passagem guarda só o identificador do assento. O número da
   * poltrona está na frota, que a API abre a ADMIN e FLEET_MANAGER —
   * para os demais a tela segue mostrando o identificador.
   */
  protected readonly seat = signal<SeatSummary | null>(null);

  constructor() {
    this.load();

    effect(() => {
      const trip = this.trip();
      const ticket = this.ticket();

      if (!trip || !ticket || !this.auth.hasAnyRole(...PERMISSIONS.fleetView)) {
        return;
      }

      this.fleet.seats(trip.busId).subscribe({
        next: seats => this.seat.set(seats.find(item => item.id === ticket.seatId) ?? null),
        error: () => this.seat.set(null)
      });
    });
  }

  protected ask(): void {
    this.confirmOpen.set(true);
  }

  protected cancel(): void {
    const ticket = this.ticket();

    if (!ticket) {
      return;
    }

    this.busy.set(true);

    this.ticketService.cancel(ticket.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.confirmOpen.set(false);
        this.toast.success(`Passagem ${ticket.code} cancelada.`);
        this.router.navigate(['/passagens']);
      },
      error: (error: HttpErrorResponse) => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });
  }

  private load(): void {
    this.ticketService.find(this.ticketId).subscribe({
      next: ticket => {
        this.ticket.set(ticket);
        this.loading.set(false);
        this.loadDocument(ticket.id);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(error));
        this.router.navigate(['/passagens']);
      }
    });
  }

  /**
   * O documento fiscal é procurado na listagem, porque a API o expõe
   * pelo próprio identificador e não pelo da passagem.
   */
  private loadDocument(ticketId: string): void {
    this.fiscalService
      .list()
      .pipe(catchError(() => of([] as FiscalDocument[])))
      .subscribe(documents => {
        this.document.set(documents.find(item => item.ticketId === ticketId) ?? null);
      });
  }
}
