import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';

import {
  BusSummary,
  DriverSummary,
  FleetLookupService
} from '../../../core/fleet/fleet-lookup.service';
import {
  Badge,
  Breadcrumb,
  Button,
  FormSection,
  PageHeader,
  PassageValidators,
  SelectField,
  SelectOption,
  Spinner,
  TRIP_STATUS_LABEL,
  TRIP_STATUS_NEXT,
  TRIP_STATUS_TONE,
  TextField,
  ToastService,
  TripStatus,
  apiErrorMessage,
  applyApiFieldErrors,
  formatDuration
} from '../../../shared';
import { Route, routeStretch } from '../../routes/route.model';
import { RouteService } from '../../routes/route.service';
import { CreateTripRequest, Trip, UpdateTripRequest, fromLocalInput, toLocalInput } from '../trip.model';
import { TripService } from '../trip.service';

/** A chegada precisa ser depois da partida, como na API. */
function arrivalAfterDeparture(group: AbstractControl): ValidationErrors | null {
  const departure = group.get('departureTime')?.value as string | null;
  const arrival = group.get('arrivalTime');

  if (!departure || !arrival?.value) {
    return null;
  }

  const invalid = new Date(arrival.value).getTime() <= new Date(departure).getTime();
  const { arrivalAfterDeparture: _, ...others } = arrival.errors ?? {};
  const errors = invalid ? { ...others, arrivalAfterDeparture: true } : others;

  // O erro fica no campo de chegada, para a mensagem aparecer embaixo dele.
  arrival.setErrors(Object.keys(errors).length > 0 ? errors : null);

  return null;
}

/**
 * Agendamento (`/viagens/nova`) e edição (`/viagens/:id/editar`) de viagens.
 *
 * A empresa da viagem vem da rota. O código e a rota só são escolhidos no
 * agendamento; na edição mudam o ônibus, o motorista, os horários, o
 * preço e a situação, seguindo as transições permitidas pela API.
 * Viagens concluídas ou canceladas só são exibidas.
 */
@Component({
  selector: 'app-trip-form',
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
  templateUrl: './trip-form.html'
})
export class TripForm {
  private readonly tripService = inject(TripService);
  private readonly routeService = inject(RouteService);
  private readonly fleet = inject(FleetLookupService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Identificador da viagem em edição; `null` no agendamento. */
  protected readonly tripId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly editing = this.tripId !== null;

  protected readonly form = inject(FormBuilder).group(
    {
      code: ['', [Validators.required, Validators.maxLength(64)]],
      routeId: [null as string | null, Validators.required],
      busId: [null as string | null, Validators.required],
      driverId: [null as string | null, Validators.required],
      departureTime: ['', this.editing ? Validators.required : [Validators.required, PassageValidators.future]],
      arrivalTime: ['', Validators.required],
      price: [null as number | null, [Validators.required, PassageValidators.positive]],
      status: ['SCHEDULED' as TripStatus]
    },
    { validators: arrivalAfterDeparture }
  );

  protected readonly fieldMessages = {
    arrivalAfterDeparture: 'A chegada deve ser depois da partida.',
    future: 'A partida deve ser uma data futura.'
  };

  protected readonly statusLabel = TRIP_STATUS_LABEL;
  protected readonly statusTone = TRIP_STATUS_TONE;

  private readonly routes = signal<Route[]>([]);
  private readonly buses = signal<BusSummary[]>([]);
  private readonly drivers = signal<DriverSummary[]>([]);
  protected readonly trip = signal<Trip | null>(null);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue()
  });

  /**
   * Rota escolhida. Lida do controle, e não de `formValue`, porque na
   * edição o campo fica desabilitado e some do valor do formulário.
   */
  protected readonly selectedRoute = computed(() => {
    this.formValue();
    const routeId = this.form.controls.routeId.value;
    return this.routes().find(route => route.id === routeId);
  });

  /** Viagem concluída ou cancelada: a API não aceita mais alterações. */
  protected readonly finished = computed(() => {
    const trip = this.trip();
    return trip !== null && TRIP_STATUS_NEXT[trip.status].length === 0;
  });

  /** No agendamento, só rotas ativas recebem viagens. */
  protected readonly routeOptions = computed<SelectOption[]>(() =>
    this.routes()
      .filter(route => route.isActive || route.id === this.trip()?.routeId)
      .map(route => ({ value: route.id, label: `${route.code} · ${routeStretch(route)}` }))
      .sort((a, b) => a.label.localeCompare(b.label))
  );

  /**
   * Ônibus ativos da empresa da rota — a API recusa os de outra empresa
   * e os inativos. O ônibus atual da viagem continua na lista.
   */
  protected readonly busOptions = computed<SelectOption[]>(() => {
    const company = this.selectedRoute()?.companyUuid;
    const current = this.trip()?.busId;

    return this.buses()
      .filter(bus => bus.id === current || (bus.isActive && bus.companyUuid === company))
      .map(bus => ({
        value: bus.id,
        label: `${bus.code} · ${bus.licensePlate} · ${bus.capacity} lugares${bus.isActive ? '' : ' (inativo)'}`
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  /** Motoristas ativos da empresa da rota; o motorista atual continua na lista. */
  protected readonly driverOptions = computed<SelectOption[]>(() => {
    const company = this.selectedRoute()?.companyUuid;
    const current = this.trip()?.driverId;

    return this.drivers()
      .filter(driver => driver.id === current || (driver.isActive && driver.companyUuid === company))
      .map(driver => ({
        value: driver.id,
        label: `${driver.name}${driver.licenseCategory ? ` · CNH ${driver.licenseCategory}` : ''}${driver.isActive ? '' : ' (inativo)'}`
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  /** A situação atual e as próximas permitidas pela API. */
  protected readonly statusOptions = computed<SelectOption<TripStatus>[]>(() => {
    const current = this.trip()?.status ?? 'SCHEDULED';

    return [current, ...TRIP_STATUS_NEXT[current]].map(status => ({
      value: status,
      label: TRIP_STATUS_LABEL[status]
    }));
  });

  protected readonly routeHint = computed(() => {
    const route = this.selectedRoute();
    return route
      ? `${route.name} · ${formatDuration(route.estimatedDurationMinutes)} de viagem`
      : 'Somente rotas ativas recebem viagens';
  });

  protected readonly title = this.editing ? 'Editar viagem' : 'Nova viagem';

  constructor() {
    if (this.editing) {
      this.form.controls.code.disable();
      this.form.controls.routeId.disable();
    } else {
      this.suggestArrival();
      this.clearFleetOnRouteChange();
    }

    this.load();
  }

  private load(): void {
    const trip$: Observable<Trip | null> = this.editing ? this.tripService.find(this.tripId!) : of(null);

    forkJoin({
      trip: trip$,
      routes: this.routeService.list(),
      buses: this.fleet.buses(),
      drivers: this.fleet.drivers()
    }).subscribe({
      next: ({ trip, routes, buses, drivers }) => {
        this.routes.set(routes);
        this.buses.set(buses);
        this.drivers.set(drivers);

        if (trip !== null) {
          this.trip.set(trip);
          this.form.patchValue({
            code: trip.code,
            routeId: trip.routeId,
            busId: trip.busId,
            driverId: trip.driverId,
            departureTime: toLocalInput(trip.departureTime),
            arrivalTime: toLocalInput(trip.arrivalTime),
            price: trip.price,
            status: trip.status
          });

          if (this.finished()) {
            this.form.disable();
          }
        }

        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(apiErrorMessage(error));
        this.router.navigate(['/viagens']);
      }
    });
  }

  /**
   * Preenche a chegada com a partida mais a duração estimada da rota,
   * enquanto o usuário não tiver informado uma chegada.
   */
  private suggestArrival(): void {
    const { routeId, departureTime, arrivalTime } = this.form.controls;
    let suggested = '';

    for (const control of [routeId, departureTime]) {
      control.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
        const route = this.routes().find(item => item.id === routeId.value);

        if (!route || !departureTime.value || (arrivalTime.value && arrivalTime.value !== suggested)) {
          return;
        }

        const arrival = new Date(departureTime.value);
        arrival.setMinutes(arrival.getMinutes() + route.estimatedDurationMinutes);

        suggested = toLocalInput(arrival.toISOString());
        arrivalTime.setValue(suggested);
      });
    }
  }

  /** Trocar a rota pode trocar a empresa: ônibus e motorista são escolhidos de novo. */
  private clearFleetOnRouteChange(): void {
    this.form.controls.routeId.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.form.patchValue({ busId: null, driverId: null }, { emitEvent: false });
    });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);

    const value = this.form.getRawValue();
    const data = {
      busId: value.busId!,
      driverId: value.driverId!,
      departureTime: fromLocalInput(value.departureTime!),
      arrivalTime: fromLocalInput(value.arrivalTime!),
      price: value.price!
    };

    const request$ = this.editing
      ? this.tripService.update(this.tripId!, { ...data, status: value.status! } satisfies UpdateTripRequest)
      : this.tripService.create({
          ...data,
          code: value.code!.trim(),
          routeId: value.routeId!
        } satisfies CreateTripRequest);

    request$.subscribe({
      next: trip => {
        this.toast.success(this.editing ? `Viagem ${trip.code} atualizada.` : `Viagem ${trip.code} agendada.`);
        this.router.navigate(['/viagens']);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);

        if (!applyApiFieldErrors(this.form, error)) {
          this.toast.error(apiErrorMessage(error));
        }
      }
    });
  }
}
