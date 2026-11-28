import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import {
  Badge,
  Breadcrumb,
  ConfirmDialog,
  DataTable,
  FISCAL_STATUS_LABEL,
  FISCAL_STATUS_TONE,
  FilterPanel,
  FiscalDocumentStatus,
  HasRole,
  IconButton,
  PERMISSIONS,
  PageHeader,
  Pagination,
  SelectField,
  SelectOption,
  TableCell,
  TableColumn,
  TextField,
  ToastService,
  apiErrorMessage,
  canResubmitFiscalDocument,
  matchesSearch,
  optionsOf,
  paginate
} from '../../../shared';
import { formatPrice } from '../../tickets/ticket.model';
import { FiscalDocument, documentNumber } from '../fiscal-document.model';
import { FiscalDocumentService } from '../fiscal-document.service';

const PAGE_SIZE = 10;

/** Ação fiscal aguardando confirmação. */
type PendingAction = { kind: 'cancel' | 'retry'; document: FiscalDocument };

/**
 * Listagem dos BP-e emitidos, com as ações de cancelamento e reenvio.
 *
 * Documentos recusados costumam ser o que interessa ao operador, então
 * a situação é o primeiro filtro.
 */
@Component({
  selector: 'app-fiscal-document-list',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    Badge,
    Breadcrumb,
    ConfirmDialog,
    DataTable,
    FilterPanel,
    HasRole,
    IconButton,
    PageHeader,
    Pagination,
    SelectField,
    TableCell,
    TextField
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './fiscal-document-list.html'
})
export class FiscalDocumentList {
  private readonly service = inject(FiscalDocumentService);
  private readonly toast = inject(ToastService);

  protected readonly can = PERMISSIONS;
  protected readonly pageSize = PAGE_SIZE;
  protected readonly statusLabel = FISCAL_STATUS_LABEL;
  protected readonly statusTone = FISCAL_STATUS_TONE;
  protected readonly statusOptions: readonly SelectOption<FiscalDocumentStatus>[] =
    optionsOf(FISCAL_STATUS_LABEL);
  protected readonly formatPrice = formatPrice;
  protected readonly documentNumber = documentNumber;
  protected readonly canRetry = canResubmitFiscalDocument;

  protected readonly loading = signal(true);
  protected readonly documents = signal<readonly FiscalDocument[]>([]);
  protected readonly page = signal(1);

  protected readonly pending = signal<PendingAction | null>(null);
  protected readonly confirmOpen = signal(false);
  protected readonly busy = signal(false);

  protected readonly filters = inject(FormBuilder).group({
    search: [''],
    status: [null as FiscalDocumentStatus | null]
  });

  private readonly filterValues = toSignal(this.filters.valueChanges, {
    initialValue: this.filters.getRawValue()
  });

  protected readonly columns: readonly TableColumn<FiscalDocument>[] = [
    { key: 'number', header: 'Número', style: 'code', width: '8rem' },
    { key: 'passengerName', header: 'Passageiro', style: 'strong' },
    { key: 'accessKey', header: 'Chave de acesso' },
    { key: 'amount', header: 'Valor', align: 'right', width: '8rem' },
    { key: 'status', header: 'Situação', width: '9rem' },
    { key: 'actions', header: 'Ações', align: 'right', width: '8rem' }
  ];

  protected readonly filtered = computed<readonly FiscalDocument[]>(() => {
    const { search, status } = this.filterValues();

    return this.documents().filter(document => {
      if (status && document.status !== status) {
        return false;
      }

      return matchesSearch(search, [
        documentNumber(document),
        document.passengerName,
        document.passengerDocument,
        document.accessKey ?? '',
        document.protocol ?? ''
      ]);
    });
  });

  protected readonly visible = computed(() => paginate(this.filtered(), this.page(), PAGE_SIZE));

  protected readonly confirmTitle = computed(() =>
    this.pending()?.kind === 'cancel' ? 'Cancelar documento fiscal' : 'Reenviar à SEFAZ'
  );

  protected readonly confirmMessage = computed(() => {
    const action = this.pending();

    if (!action) {
      return '';
    }

    return action.kind === 'cancel'
      ? `O documento ${documentNumber(action.document)} deixa de valer. O cancelamento é` +
          ' definitivo: a chave de acesso e o protocolo são mantidos, e o documento não volta' +
          ' a ser autorizado.'
      : `O documento ${documentNumber(action.document)} é submetido novamente à SEFAZ.`;
  });

  constructor() {
    this.load();
    this.filters.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.page.set(1));
  }

  protected clearFilters(): void {
    this.filters.reset({ search: '', status: null });
  }

  protected ask(kind: PendingAction['kind'], document: FiscalDocument): void {
    this.pending.set({ kind, document });
    this.confirmOpen.set(true);
  }

  protected confirm(): void {
    const action = this.pending();

    if (!action) {
      return;
    }

    this.busy.set(true);

    const request =
      action.kind === 'cancel'
        ? this.service.cancel(action.document.id)
        : this.service.retry(action.document.id);

    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.confirmOpen.set(false);
        this.toast.success(
          action.kind === 'cancel' ? 'Documento cancelado.' : 'Documento reenviado à SEFAZ.'
        );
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

    this.service.list().subscribe({
      next: documents => {
        this.documents.set(documents);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });
  }
}
