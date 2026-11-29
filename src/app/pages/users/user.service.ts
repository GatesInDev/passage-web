import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { CreateUserRequest, UpdateUserRequest, User } from './user.model';

/**
 * Acesso ao recurso `/users` da Passage API.
 *
 * Todo o controller exige ADMIN (`@PreAuthorize("hasRole('ADMIN')")`
 * na classe), então não há recorte por empresa: quem chega aqui vê e
 * administra os usuários de todas elas.
 */
@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/users`;

  list(): Observable<User[]> {
    return this.http.get<User[]>(this.url);
  }

  find(id: string): Observable<User> {
    return this.http.get<User>(`${this.url}/${id}`);
  }

  create(request: CreateUserRequest): Observable<User> {
    return this.http.post<User>(this.url, request);
  }

  update(id: string, request: UpdateUserRequest): Observable<User> {
    return this.http.put<User>(`${this.url}/${id}`, request);
  }

  /** Exclusão lógica: o usuário some das listagens e perde o acesso. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
