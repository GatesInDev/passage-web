import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { FiscalDocument } from './fiscal-document.model';

/**
 * Acesso ao recurso `/fiscal-documents` da Passage API.
 *
 * Os documentos são emitidos pela própria API quando uma passagem é
 * vendida; esta tela apenas consulta e aplica os eventos fiscais.
 */
@Injectable({ providedIn: 'root' })
export class FiscalDocumentService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/fiscal-documents`;

  list(): Observable<FiscalDocument[]> {
    return this.http.get<FiscalDocument[]>(this.url);
  }

  find(id: string): Observable<FiscalDocument> {
    return this.http.get<FiscalDocument>(`${this.url}/${id}`);
  }

  /**
   * Cancela um documento autorizado.
   *
   * O cancelamento é um evento fiscal: o documento permanece com a
   * chave de acesso e o protocolo originais.
   */
  cancel(id: string): Observable<FiscalDocument> {
    return this.http.post<FiscalDocument>(`${this.url}/${id}/cancel`, {});
  }

  /** Reenvia à SEFAZ um documento pendente ou recusado. */
  retry(id: string): Observable<FiscalDocument> {
    return this.http.post<FiscalDocument>(`${this.url}/${id}/retry`, {});
  }
}
