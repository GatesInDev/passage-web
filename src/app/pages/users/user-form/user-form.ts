import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { USER_ROLE_LABEL, UserRole } from '../../../core/models/user.model';
import {
  Breadcrumb,
  Button,
  Checkbox,
  FormSection,
  PageHeader,
  SelectField,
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
  assignableRoles
} from '../user.model';
import { UserService } from '../user.service';

/**
 * Cadastro (`/usuarios/novo`) e edição (`/usuarios/:id/editar`).
 *
 * O e-mail e a senha só aparecem no cadastro: a API não os altera pelo
 * `PUT`, porque um é a identidade de acesso e o outro tem fluxo
 * próprio.
 *
 * A empresa não aparece em lugar nenhum: a API grava sempre a de quem
 * está operando.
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
    isActive: [true]
  });

  /** O gestor de frota não enxerga o perfil de administrador. */
  protected readonly roleOptions = optionsOf(USER_ROLE_LABEL).filter(option =>
    assignableRoles(this.auth.hasAnyRole('ADMIN')).includes(option.value)
  );

  protected readonly loading = signal(this.editing);
  protected readonly saving = signal(false);
  protected readonly user = signal<User | null>(null);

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
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);

    const value = this.form.getRawValue();

    const request$ = this.editing
      ? this.service.update(this.userId!, {
          name: value.name!.trim(),
          role: value.role!,
          isActive: value.isActive!
        } satisfies UpdateUserRequest)
      : this.service.create({
          name: value.name!.trim(),
          email: value.email!.trim(),
          password: value.password!,
          role: value.role!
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
}
