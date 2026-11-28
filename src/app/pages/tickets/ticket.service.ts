import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { CreateTicketRequest, Ticket, UpdateTicketRequest } from './ticket.model';

/**
 * Acesso ao recurso `/tickets` da Passage API.
 *
 * Cada operador recebe apenas as passagens da própria empresa; o
 * administrador recebe as de todas. A empresa da passagem vem da
 * viagem, nunca do que a tela envia.
 */
@Injectable({ providedIn: 'root' })
export class TicketService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/tickets`;

  list(): Observable<Ticket[]> {
    return this.http.get<Ticket[]>(this.url);
  }

  find(id: string): Observable<Ticket> {
    return this.http.get<Ticket>(`${this.url}/${id}`);
  }

  create(request: CreateTicketRequest): Observable<Ticket> {
    return this.http.post<Ticket>(this.url, request);
  }

  update(id: string, request: UpdateTicketRequest): Observable<Ticket> {
    return this.http.put<Ticket>(`${this.url}/${id}`, request);
  }

  /**
   * Cancela a passagem por exclusão lógica: ela some das listagens e
   * libera a poltrona, mas o registro permanece para auditoria.
   */
  cancel(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
