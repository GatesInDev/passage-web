import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { CompanySummary, FleetLookupService } from '../../../core/fleet/fleet-lookup.service';
import {
  BRAZILIAN_STATES,
  Breadcrumb,
  Button,
  Checkbox,
  FormSection,
  Icon,
  PageHeader,
  PassageValidators,
  ROUTE_SCOPE_LABEL,
  RouteScope,
  SelectField,
  SelectOption,
  Spinner,
  TextField,
  ToastService,
  apiErrorMessage,
  applyApiFieldErrors,
  formatDuration,
  normalizeText,
  optionsOf
} from '../../../shared';
import { CreateRouteRequest, Route, UpdateRouteRequest } from '../route.model';
import { RouteService } from '../route.service';

/**
 * Coerência entre origem, destino e abrangência, como no
 * `RouteConsistencyValidator` da API.
 */
function routeConsistency(group: AbstractControl): ValidationErrors | null {
  const { originCity, originState, destinationCity, destinationState, serviceScope } = group.value;

  if (!originCity || !originState || !destinationCity || !destinationState) {
    return null;
  }

  const sameState = originState === destinationState;
  const sameCity = normalizeText(originCity) === normalizeText(destinationCity);

  if (sameCity && sameState) {
    return { route: 'A origem e o destino da rota não podem ser iguais.' };
  }

  if ((serviceScope === 'INTRASTATE' || serviceScope === 'METROPOLITAN') && !sameState) {
    return { route: 'Rotas intermunicipais e metropolitanas começam e terminam no mesmo estado.' };
  }

  if (serviceScope === 'INTERSTATE' && sameState) {
    return { route: 'Rotas interestaduais ligam estados diferentes.' };
  }

  return null;
}

/**
 * Cadastro (`/rotas/nova`) e edição (`/rotas/:id/editar`) de rotas.
 *
 * O código e a empresa só são informados no cadastro. A empresa aparece
 * apenas para o ADMIN: o gestor de frota cadastra sempre na própria.
 */
@Component({
  selector: 'app-route-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Breadcrumb,
    Button,
    Checkbox,
    FormSection,
    Icon,
    PageHeader,
    SelectField,
    Spinner,
    TextField
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './route-form.html'
})
export class RouteForm {
  private readonly routeService = inject(RouteService);
  private readonly fleet = inject(FleetLookupService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  /** Identificador da rota em edição; `null` no cadastro. */
  protected readonly routeId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly editing = this.routeId !== null;

  /** O ADMIN escolhe a empresa da rota; o gestor usa sempre a própria. */
  protected readonly choosesCompany = !this.editing && this.auth.hasAnyRole('ADMIN');

  protected readonly form = inject(FormBuilder).group(
    {
      code: ['', [Validators.required, Validators.maxLength(64)]],
      companyUuid: [null as string | null, this.choosesCompany ? Validators.required : []],
      name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(128)]],
      originCity: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(128)]],
      originState: [null as string | null, [Validators.required, PassageValidators.uf]],
      destinationCity: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(128)]],
      destinationState: [null as string | null, [Validators.required, PassageValidators.uf]],
      distanceKm: [null as number | null, [Validators.required, PassageValidators.positive]],
      estimatedDurationMinutes: [
        null as number | null,
        [Validators.required, PassageValidators.positive]
      ],
      serviceScope: [null as RouteScope | null, Validators.required],
      regulatoryAgency: ['', [Validators.required, Validators.maxLength(64)]],
      isActive: [true]
    },
    { validators: routeConsistency }
  );

  protected readonly scopeOptions = optionsOf(ROUTE_SCOPE_LABEL);
  protected readonly stateOptions: SelectOption[] = BRAZILIAN_STATES.map(uf => ({
    value: uf,
    label: uf
  }));
  protected readonly companyOptions = signal<SelectOption[]>([]);

  protected readonly loading = signal(this.editing);
  protected readonly saving = signal(false);
  protected readonly route = signal<Route | null>(null);

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue()
  });

  /** Erro de coerência da rota, exibido depois da primeira tentativa de salvar. */
  protected readonly submitted = signal(false);
  protected readonly consistencyError = computed(() => {
    this.formValue();
    const error = this.form.errors?.['route'] as string | undefined;
    return this.submitted() ? (error ?? '') : '';
  });

  protected readonly durationHint = computed(() => {
    const minutes = this.formValue().estimatedDurationMinutes;
    return minutes && minutes > 0 ? `Equivale a ${formatDuration(minutes)}` : 'Tempo estimado do trajeto';
  });

  protected readonly title = this.editing ? 'Editar rota' : 'Nova rota';

  constructor() {
    if (this.editing) {
      this.form.controls.code.disable();
      this.loadRoute(this.routeId!);
    }

    if (this.choosesCompany) {
      this.loadCompanies();
    }
  }

  private loadRoute(id: string): void {
    this.routeService.find(id).subscribe({
      next: route => {
        this.route.set(route);
        this.form.patchValue(route);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(apiErrorMessage(error));
        this.router.navigate(['/rotas']);
      }
    });
  }

  private loadCompanies(): void {
    this.fleet.companies().subscribe({
      next: companies => this.companyOptions.set(this.toCompanyOptions(companies)),
      error: (error: HttpErrorResponse) => this.toast.error(apiErrorMessage(error))
    });
  }

  private toCompanyOptions(companies: CompanySummary[]): SelectOption[] {
    return companies
      .filter(company => company.isActive)
      .map(company => ({ value: company.id, label: company.tradeName || company.corporateName }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  protected save(): void {
    this.submitted.set(true);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);

    const value = this.form.getRawValue();
    const data = {
      name: value.name!.trim(),
      originCity: value.originCity!.trim(),
      originState: value.originState!,
      destinationCity: value.destinationCity!.trim(),
      destinationState: value.destinationState!,
      distanceKm: value.distanceKm!,
      estimatedDurationMinutes: value.estimatedDurationMinutes!,
      serviceScope: value.serviceScope!,
      regulatoryAgency: value.regulatoryAgency!.trim()
    };

    const request$ = this.editing
      ? this.routeService.update(this.routeId!, {
          ...data,
          isActive: value.isActive!
        } satisfies UpdateRouteRequest)
      : this.routeService.create({
          ...data,
          code: value.code!.trim(),
          companyUuid: this.choosesCompany ? value.companyUuid : null
        } satisfies CreateRouteRequest);

    request$.subscribe({
      next: route => {
        this.toast.success(this.editing ? `Rota ${route.code} atualizada.` : `Rota ${route.code} cadastrada.`);
        this.router.navigate(['/rotas']);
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
