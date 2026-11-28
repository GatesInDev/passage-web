import { FiscalDocumentStatus, FiscalEnvironment } from '../../shared';

/**
 * Bilhete de Passagem Eletrônico (BP-e) como a API devolve
 * (`FiscalDocumentResponse`). Datas em ISO 8601, UTC.
 *
 * Os campos preenchidos pela SEFAZ ficam nulos enquanto a autorização
 * não acontece.
 */
export interface FiscalDocument {
  id: string;
  createdAt: string;
  updatedAt: string;
  accessKey: string | null;
  model: string;
  series: number;
  number: number;
  protocol: string | null;
  status: FiscalDocumentStatus;
  environment: FiscalEnvironment;
  ticketId: string;
  companyUuid: string;
  passengerName: string;
  passengerDocument: string;
  amount: number;
  authorizedAt: string | null;
  canceledAt: string | null;
  rejectionReason: string | null;
}

/** Série e número no formato usado nos documentos fiscais: `1/000001`. */
export function documentNumber(document: FiscalDocument): string {
  return `${document.series}/${document.number.toString().padStart(6, '0')}`;
}

/**
 * Chave de acesso em grupos de quatro, como nos DANFEs:
 * `4225 0112 3456 ...`
 */
export function formatAccessKey(key: string | null): string {
  return key ? (key.match(/.{1,4}/g) ?? []).join(' ') : '—';
}
