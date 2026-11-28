import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subject, catchError, combineLatest, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { FleetLookupService } from '../../core/fleet/fleet-lookup.service';
import {
  Breadcrumb,
  Button,
  Checkbox,
  ConfirmDialog,
  DataTable,
  FilterPanel,
  Modal,
  PageHeader,
  Pagination,
  SelectField,
  StatusBadge,
  TableCell,
  TableColumn,
  TextField,
  ToastService,
  apiErrorMessage,
  applyApiFieldErrors,
} from '../../shared';
import { FLEET_DEFINITIONS, FleetRecord, FleetResource, FleetValue } from './fleet.model';
import { FleetService } from './fleet.service';

@Component({
  selector: 'app-fleet-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Breadcrumb,
    Button,
    Checkbox,
    ConfirmDialog,
    DataTable,
    FilterPanel,
    Modal,
    PageHeader,
    Pagination,
    SelectField,
    StatusBadge,
    TableCell,
    TextField,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './fleet-page.html',
})
export class FleetPage {
  private readonly api = inject(FleetService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly refresh = new Subject<void>();
  protected readonly resource = signal<FleetResource>('companies');
  protected readonly definition = computed(() => FLEET_DEFINITIONS[this.resource()]);
  protected readonly records = signal<FleetRecord[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly editorOpen = signal(false);
  protected readonly removeOpen = signal(false);
  protected readonly editing = signal<FleetRecord | null>(null);
  protected readonly removing = signal<FleetRecord | null>(null);
  protected readonly readOnly = signal(false);
  protected readonly page = signal(1);
  protected readonly isAdmin = this.auth.hasAnyRole('ADMIN');
  protected readonly canCreate = computed(() => this.resource() !== 'companies' || this.isAdmin);
  protected readonly canDelete = this.canCreate;
  protected readonly needsCompany = computed(
    () => ['buses', 'drivers'].includes(this.resource()) && this.editing() === null && this.isAdmin,
  );
  protected readonly companyOptions = signal<{ value: string; label: string }[]>([]);
  protected readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    active: new FormControl('', { nonNullable: true }),
  });
  private readonly filterValue = toSignal(this.filters.valueChanges, {
    initialValue: this.filters.getRawValue(),
  });
  protected readonly statusOptions = [
    { value: 'true', label: 'Ativos' },
    { value: 'false', label: 'Inativos' },
  ];
  protected form = new FormGroup<Record<string, FormControl<FleetValue>>>({});
  private busId: string | null = null;
  protected readonly filtered = computed(() => {
    const { search, active } = this.filterValue();
    const query = (search ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    return this.records().filter(
      (row) =>
        (active === '' || String(row.isActive) === active) &&
        Object.values(row).some((value) =>
          String(value ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .includes(query),
        ),
    );
  });
  protected readonly visible = computed(() =>
    this.filtered().slice((this.page() - 1) * 20, this.page() * 20),
  );
  protected readonly columns = computed<TableColumn<FleetRecord>[]>(() => [
    ...this.definition().columns,
    { key: 'status', header: 'Status' },
    { key: 'actions', header: 'Ações', align: 'right' },
  ]);

  constructor() {
    combineLatest([this.route.data, this.route.paramMap, this.refresh.pipe(startWith(undefined))])
      .pipe(
        switchMap(([data, params]) => {
          this.resource.set(data['resource'] as FleetResource);
          this.busId = params.get('busId');
          this.editorOpen.set(false);
          this.removeOpen.set(false);
          this.records.set([]);
          this.page.set(1);
          this.loading.set(true);
          this.error.set('');
          return this.api.list(this.resource(), this.busId).pipe(
            catchError((error) => {
              this.error.set(apiErrorMessage(error));
              return of([]);
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((records) => {
        this.records.set(records);
        this.loading.set(false);
      });
    this.filters.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.page.set(1));
    inject(FleetLookupService)
      .companies()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (companies) =>
          this.companyOptions.set(
            companies
              .filter((company) => company.isActive)
              .map((company) => ({
                value: company.id,
                label: company.tradeName || company.corporateName,
              })),
          ),
        error: (error) => this.toast.error(apiErrorMessage(error)),
      });
  }

  protected reload(): void {
    this.refresh.next();
  }
  protected clearFilters(): void {
    this.filters.reset({ search: '', active: '' });
  }

  protected openEditor(record: FleetRecord | null = null, readOnly = false): void {
    this.editing.set(record);
    this.readOnly.set(readOnly);
    const controls: Record<string, FormControl<FleetValue>> = {};
    for (const field of this.definition().fields) {
      controls[field.key] = new FormControl<FleetValue>(
        record?.[field.key] ?? (field.type === 'checkbox' ? false : ''),
        field.validators,
      );
    }
    if (this.needsCompany())
      controls['companyUuid'] = new FormControl<FleetValue>('', Validators.required);
    if (record && this.resource() !== 'companies')
      controls['isActive'] = new FormControl<FleetValue>(record.isActive, Validators.required);
    this.form = new FormGroup(controls);
    if (readOnly) this.form.disable();
    this.editorOpen.set(true);
  }

  protected save(): void {
    if (this.busy() || this.readOnly()) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const payload = this.form.getRawValue();
    for (const key of Object.keys(payload)) {
      if (typeof payload[key] === 'string') payload[key] = (payload[key] as string).trim();
    }
    if (this.resource() === 'companies' && payload['tradeName'] === '') payload['tradeName'] = null;
    this.busy.set(true);
    this.api
      .save(this.resource(), payload, this.editing()?.id ?? null, this.busId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.success('Registro salvo.');
          this.reload();
        },
        error: (error) => {
          this.busy.set(false);
          if (!applyApiFieldErrors(this.form, error)) this.toast.error(apiErrorMessage(error));
        },
      });
  }

  protected askRemove(record: FleetRecord): void {
    this.removing.set(record);
    this.removeOpen.set(true);
  }

  protected remove(): void {
    const record = this.removing();
    if (!record || this.busy() || !this.canDelete()) return;
    this.busy.set(true);
    this.api
      .delete(this.resource(), record.id, this.busId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.success('Registro removido.');
          this.reload();
        },
        error: (error) => {
          this.busy.set(false);
          this.toast.error(apiErrorMessage(error));
        },
      });
  }

  protected exportCsv(): void {
    const columns = this.definition().columns;
    const escape = (value: unknown) => {
      let text = String(value ?? '');
      if (/^[=+@\-\t\r]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    };
    const lines = [
      columns.map((column) => column.header),
      ...this.filtered().map((row) =>
        columns.map((column) => (column.value ? column.value(row) : row[column.key])),
      ),
    ];
    const url = URL.createObjectURL(
      new Blob(['\uFEFF' + lines.map((line) => line.map(escape).join(';')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      }),
    );
    const link = this.document.createElement('a');
    link.href = url;
    link.download = `${this.resource()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}
