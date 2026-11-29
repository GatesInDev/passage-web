import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';

import { SeatSummary, FleetLookupService } from '../../../core/fleet/fleet-lookup.service';
import {
  Badge,
  Breadcrumb,
  Button,
  FormSection,
  PERMISSIONS,
  PageHeader,
  PassageValidators,
  SEAT_POSITION_LABEL,
  SEAT_QUALITY_LABEL,
  SelectField,
  SelectOption,
  Spinner,
  TRIP_STATUS_LABEL,
  TRIP_STATUS_TONE,
  TextField,
  ToastService,
  apiErrorMessage,
  applyApiFieldErrors
} from '../../../shared';
import { Trip, formatDateTime as formatTripDateTime } from '../../trips/trip.model';
import { TripService } from '../../trips/trip.service';
import { Ticket, formatPrice, suggestTicketCode } from '../ticket.model';
import { TicketService } from '../ticket.service';

/** Situações da viagem em que a API ainda aceita venda. */
const OPEN_FOR_SALE: readonly string[] = ['SCHEDULED', 'BOARDING'];

/**
 * Venda e alteração de passagem.
 *
 * Preço e horário não são campos: vêm da viagem escolhida, como a API
 * exige. A tela mostra os dois assim que a viagem é selecionada, para
 * que o bilheteiro confira o que está vendendo.
 *
 * As poltronas vêm de `GET /buses/{busId}/seats`, que a API restringe a
 * ADMIN e FLEET_MANAGER. Quando a consulta é recusada, o campo troca
 * para a digitação do identificador do assento.
 */
@Component({
  selector: 'app-ticket-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Badge,
    Breadcrumb,
    Button,
    FormSection,
    PageHeader,
    SelectField,
    Spinner,
    TextField
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './ticket-form.html'
})
export class TicketForm {
  private readonly ticketService = inject(TicketService);
  private readonly tripService = inject(TripService);
  private readonly fleet = inject(FleetLookupService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly can = PERMISSIONS;
  protected readonly formatPrice = formatPrice;
  protected readonly formatTripDateTime = formatTripDateTime;
  protected readonly tripStatusLabel = TRIP_STATUS_LABEL;
  protected readonly tripStatusTone = TRIP_STATUS_TONE;

  protected readonly ticketId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly editing = this.ticketId !== null;

  protected readonly loading = signal(this.editing);
  protected readonly saving = signal(false);

  /** Passagem em edição, para mostrar o código, que não muda. */
  protected readonly ticket = signal<Ticket | null>(null);

  protected readonly seats = signal<readonly SeatSummary[]>([]);
  protected readonly loadingSeats = signal(false);

  /** A API recusou a consulta de poltronas para este perfil. */
  protected readonly seatsUnavailable = signal(false);

  protected readonly form = inject(FormBuilder).group({
    code: ['', [Validators.required, Validators.maxLength(64)]],
    tripId: [null as string | null, Validators.required],
    seatId: ['', Validators.required],
    passengerName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    passengerDocument: ['', [Validators.required, PassageValidators.cpf]]
  });

  private readonly trips = toSignal(
    this.tripService.list().pipe(catchError(() => of([] as Trip[]))),
    { initialValue: [] as Trip[] }
  );

  private readonly selectedTripId = toSignal(this.form.controls.tripId.valueChanges, {
    initialValue: this.form.controls.tripId.value
  });

  /** Viagem escolhida: fonte do preço, do horário e do ônibus. */
  protected readonly trip = computed<Trip | undefined>(() => {
    const id = this.selectedTripId();
    return id ? this.trips().find(candidate => candidate.id === id) : undefined;
  });

  /** Só viagens que ainda aceitam venda entram na lista. */
  protected readonly tripOptions = computed<readonly SelectOption<string>[]>(() =>
    this.trips()
      .filter(trip => OPEN_FOR_SALE.includes(trip.status) || trip.id === this.selectedTripId())
      .map(trip => ({
        value: trip.id,
        label: `${trip.code} · ${formatTripDateTime(trip.departureTime)}`,
        disabled: !OPEN_FOR_SALE.includes(trip.status)
      }))
  );

  protected readonly seatOptions = computed<readonly SelectOption<string>[]>(() =>
    this.seats()
      .filter(seat => seat.isActive)
      .map(seat => ({
        value: seat.id,
        label:
          `Poltrona ${seat.seatNumber} · ${SEAT_POSITION_LABEL[seat.position]}` +
          ` · ${SEAT_QUALITY_LABEL[seat.quality]}` +
          (seat.isAccessible ? ' · acessível' : '')
      }))
  );

  constructor() {
    if (this.editing) {
      this.loadTicket();
    } else {
      this.form.controls.code.setValue(suggestTicketCode());
    }

    // Trocar de viagem troca de ônibus, então as poltronas são relidas.
    effect(() => {
      const trip = this.trip();

      if (!trip) {
        this.seats.set([]);
        return;
      }

      this.loadSeats(trip.busId);
    });
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);

    const request = this.editing
      ? this.ticketService.update(this.ticketId!, {
          passengerName: value.passengerName!,
          passengerDocument: value.passengerDocument!,
          seatId: value.seatId!,
          tripId: value.tripId!,
          isActive: this.ticket()?.isActive ?? true
        })
      : this.ticketService.create({
          code: value.code!,
          passengerName: value.passengerName!,
          passengerDocument: value.passengerDocument!,
          seatId: value.seatId!,
          tripId: value.tripId!
        });

    request.subscribe({
      next: ticket => {
        this.toast.success(
          this.editing ? 'Passagem atualizada.' : `Passagem ${ticket.code} emitida.`
        );
        this.router.navigate(['/passagens', ticket.id]);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);

        if (!applyApiFieldErrors(this.form, error)) {
          this.toast.error(apiErrorMessage(error));
        }
      }
    });
  }

  private loadTicket(): void {
    this.ticketService.find(this.ticketId!).subscribe({
      next: ticket => {
        this.ticket.set(ticket);
        this.form.patchValue({
          code: ticket.code,
          tripId: ticket.tripId,
          seatId: ticket.seatId,
          passengerName: ticket.passengerName,
          passengerDocument: ticket.passengerDocument
        });
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(error));
        this.router.navigate(['/passagens']);
      }
    });
  }

  private loadSeats(busId: string): void {
    this.loadingSeats.set(true);
    this.seatsUnavailable.set(false);

    this.fleet.seats(busId).subscribe({
      next: seats => {
        this.seats.set(seats);
        this.loadingSeats.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loadingSeats.set(false);
        this.seats.set([]);

        // 403: o perfil não consulta a frota. O assento passa a ser digitado.
        this.seatsUnavailable.set(error.status === 403);

        if (error.status !== 403) {
          this.toast.error(apiErrorMessage(error));
        }
      }
    });
  }
}
