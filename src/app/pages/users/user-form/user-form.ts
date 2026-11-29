import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { CompanySummary, FleetLookupService } from '../../../core/fleet/fleet-lookup.service';
import { USER_ROLE_LABEL, UserRole } from '../../../core/models/user.model';
import {
  Breadcrumb,
  Button,
  Checkbox,
  FormSection,
  PageHeader,
  SelectField,
  SelectOption,
  Spinner,
  TextField,
  ToastService,
  apiErrorMessage,
  applyApiFieldErrors,
  optionsOf
} from '../../../shared';
import {
  CreateUserRequest,
  MIN_PASSWORD_LENGTH,
  UpdateUserRequest,
  User,
  requiresCompany
} from '../user.model';
import { UserService } from '../user.service';

/**
 * Cadastro (`/usuarios/novo`) e edição (`/usuarios/:id/editar`).
 *
 * O e-mail e a senha só aparecem no cadastro: a API não os altera pelo
 * `PUT`, porque um é a identidade de acesso e o outro tem fluxo
 * próprio.
 */
@Component({
  selector: 'app-user-form',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Breadcrumb,
    Button,
    Checkbox,
    FormSection,
    PageHeader,
    SelectField,
    Spinner,
    TextField
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './user-form.html'
})
export class UserForm {
  private readonly service = inject(UserService);
  private readonly fleet = inject(FleetLookupService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly userId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly editing = this.userId !== null;

  protected readonly minPassword = MIN_PASSWORD_LENGTH;

  protected readonly form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
    password: ['', [Validators.required, Validators.minLength(MIN_PASSWORD_LENGTH)]],
    role: [null as UserRole | null, Validators.required],
    companyUuid: [null as string | null],
    isActive: [true]
  });

  protected readonly roleOptions = optionsOf(USER_ROLE_LABEL);
  protected readonly companyOptions = signal<SelectOption[]>([]);

  protected readonly loading = signal(this.editing);
  protected readonly saving = signal(false);
  protected readonly user = signal<User | null>(null);

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue()
  });

  /** Perfil escolhido, para decidir se a empresa é obrigatória. */
  protected readonly role = computed(() => this.formValue().role ?? null);

  protected readonly companyRequired = computed(() => requiresCompany(this.role()));

  protected readonly companyHint = computed(() =>
    this.companyRequired()
      ? 'Este perfil só opera dentro de uma empresa.'
      : 'O administrador enxerga todas as empresas; o passageiro não opera nenhuma.'
  );

  protected readonly title = this.editing ? 'Editar usuário' : 'Novo usuário';

  /** A própria conta: rebaixar o próprio perfil tiraria o acesso à tela. */
  protected readonly editingSelf = computed(
    () => this.editing && this.auth.user()?.id === this.userId
  );

  constructor() {
    if (this.editing) {
      // O PUT não leva e-mail nem senha.
      this.form.controls.email.disable();
      this.form.controls.password.disable();
      this.loadUser(this.userId!);
    }

    this.loadCompanies();

    // A obrigatoriedade da empresa acompanha o perfil escolhido. O
    // asterisco não vem daqui: o campo lê `hasValidator` só quando o
    // controle emite, e revalidar emitindo realimentaria este efeito.
    // Por isso o template passa `[required]="companyRequired()"`.
    effect(() => {
      const control = this.form.controls.companyUuid;

      if (this.companyRequired()) {
        control.addValidators(Validators.required);
      } else {
        control.removeValidators(Validators.required);
      }

      control.updateValueAndValidity({ emitEvent: false });
    });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);

    const value = this.form.getRawValue();

    // Perfil sem empresa não guarda vínculo, mesmo que um tenha sido
    // escolhido antes de trocar o perfil.
    const companyUuid = this.companyRequired() ? value.companyUuid : null;

    const request$ = this.editing
      ? this.service.update(this.userId!, {
          name: value.name!.trim(),
          role: value.role!,
          companyUuid,
          isActive: value.isActive!
        } satisfies UpdateUserRequest)
      : this.service.create({
          name: value.name!.trim(),
          email: value.email!.trim(),
          password: value.password!,
          role: value.role!,
          companyUuid
        } satisfies CreateUserRequest);

    request$.subscribe({
      next: user => {
        this.toast.success(
          this.editing ? `Usuário ${user.name} atualizado.` : `Usuário ${user.name} cadastrado.`
        );
        this.router.navigate(['/usuarios']);
      },
      error: (error: HttpErrorResponse) => {
        this.saving.set(false);

        if (!applyApiFieldErrors(this.form, error)) {
          this.toast.error(apiErrorMessage(error));
        }
      }
    });
  }

  private loadUser(id: string): void {
    this.service.find(id).subscribe({
      next: user => {
        this.user.set(user);
        this.form.patchValue(user);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.toast.error(apiErrorMessage(error));
        this.router.navigate(['/usuarios']);
      }
    });
  }

  private loadCompanies(): void {
    this.fleet.companies().subscribe({
      next: companies => this.companyOptions.set(this.toOptions(companies)),
      error: (error: HttpErrorResponse) => this.toast.error(apiErrorMessage(error))
    });
  }

  private toOptions(companies: CompanySummary[]): SelectOption[] {
    return companies
      .filter(company => company.isActive)
      .map(company => ({ value: company.id, label: company.tradeName || company.corporateName }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }
}
