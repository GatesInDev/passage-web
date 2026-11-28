import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { CreateRouteRequest, Route, UpdateRouteRequest } from './route.model';

/**
 * Acesso ao recurso `/routes` da Passage API.
 *
 * O gestor de frota recebe e altera apenas as rotas da própria empresa;
 * os demais perfis consultam as rotas de todas as empresas.
 */
@Injectable({ providedIn: 'root' })
export class RouteService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/routes`;

  list(): Observable<Route[]> {
    return this.http.get<Route[]>(this.url);
  }

  find(id: string): Observable<Route> {
    return this.http.get<Route>(`${this.url}/${id}`);
  }

  create(request: CreateRouteRequest): Observable<Route> {
    return this.http.post<Route>(this.url, request);
  }

  update(id: string, request: UpdateRouteRequest): Observable<Route> {
    return this.http.put<Route>(`${this.url}/${id}`, request);
  }

  /** Exclusão lógica: a rota some das listagens, mas continua no banco. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
