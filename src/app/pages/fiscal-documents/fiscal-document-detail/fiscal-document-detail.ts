import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
  Badge,
  Breadcrumb,
  Button,
  ConfirmDialog,
  FISCAL_ENVIRONMENT_LABEL,
  FISCAL_STATUS_LABEL,
  FISCAL_STATUS_TONE,
  HasRole,
  Icon,
  PERMISSIONS,
  PageHeader,
  Spinner,
  ToastService,
  apiErrorMessage,
  canResubmitFiscalDocument
} from '../../../shared';
import { formatDateTime, formatPrice } from '../../tickets/ticket.model';
import { FiscalDocument, documentNumber, formatAccessKey } from '../fiscal-document.model';
import { FiscalDocumentService } from '../fiscal-document.service';

/** Ação fiscal aguardando confirmação. */
type PendingKind = 'cancel' | 'retry';

/**
 * Detalhe de um BP-e, com a chave de acesso, o protocolo e os eventos
 * aplicáveis à situação atual.
 */
@Component({
  selector: 'app-fiscal-document-detail',
  imports: [
    RouterLink,
    Badge,
    Breadcrumb,
    Button,
    ConfirmDialog,
    HasRole,
    Icon,
    PageHeader,
    Spinner
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  templateUrl: './fiscal-document-detail.html'
})
export class FiscalDocumentDetail {
  private readonly service = inject(FiscalDocumentService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly can = PERMISSIONS;
  protected readonly statusLabel = FISCAL_STATUS_LABEL;
  protected readonly statusTone = FISCAL_STATUS_TONE;
  protected readonly environmentLabel = FISCAL_ENVIRONMENT_LABEL;
  protected readonly documentNumber = documentNumber;
  protected readonly formatAccessKey = formatAccessKey;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatPrice = formatPrice;
  protected readonly canRetry = canResubmitFiscalDocument;

  protected readonly documentId = inject(ActivatedRoute).snapshot.paramMap.get('id')!;

  protected readonly loading = signal(true);
  protected readonly document = signal<FiscalDocument | null>(null);

  protected readonly pending = signal<PendingKind | null>(null);
  protected readonly confirmOpen = signal(false);
  protected readonly busy = signal(false);

  protected readonly confirmTitle = computed(() =>
    this.pending() === 'cancel' ? 'Cancelar documento fiscal' : 'Reenviar à SEFAZ'
  );

  protected readonly confirmMessage = computed(() => {
    const current = this.document();

    if (!current) {
      return '';
    }

    return this.pending() === 'cancel'
      ? `O documento ${documentNumber(current)} deixa de valer. O cancelamento é definitivo:` +
          ' a chave de acesso e o protocolo são mantidos, e o documento não volta a ser autorizado.'
      : `O documento ${documentNumber(current)} é submetido novamente à SEFAZ.`;
  });

  constructor() {
    this.load();
  }

  protected ask(kind: PendingKind): void {
    this.pending.set(kind);
    this.confirmOpen.set(true);
  }

  protected confirm(): void {
    const current = this.document();
    const kind = this.pending();

    if (!current || !kind) {
      return;
    }

    this.busy.set(true);

    const request =
      kind === 'cancel' ? this.service.cancel(current.id) : this.service.retry(current.id);

    request.subscribe({
      next: updated => {
        this.busy.set(false);
        this.confirmOpen.set(false);
        this.document.set(updated);
        this.toast.success(
          kind === 'cancel' ? 'Documento cancelado.' : 'Documento reenviado à SEFAZ.'
        );
      },
      error: (error: HttpErrorResponse) => {
        this.busy.set(false);
        this.toast.error(apiErrorMessage(error));
      }
    });
  }

  private load(): void {
    this.service.find(this.documentId).subscribe({
      next: document => {
        this.document.set(document);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        this.loading.set(false);
        this.toast.error(apiErrorMessage(error));
        this.router.navigate(['/documentos-fiscais']);
      }
    });
  }
}
