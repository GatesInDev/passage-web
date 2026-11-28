import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { CreateTripRequest, Trip, UpdateTripRequest } from './trip.model';

/**
 * Acesso ao recurso `/trips` da Passage API.
 *
 * O gestor de frota recebe e altera apenas as viagens da própria empresa;
 * os demais perfis consultam as viagens de todas as empresas.
 */
@Injectable({ providedIn: 'root' })
export class TripService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/trips`;

  list(): Observable<Trip[]> {
    return this.http.get<Trip[]>(this.url);
  }

  find(id: string): Observable<Trip> {
    return this.http.get<Trip>(`${this.url}/${id}`);
  }

  create(request: CreateTripRequest): Observable<Trip> {
    return this.http.post<Trip>(this.url, request);
  }

  update(id: string, request: UpdateTripRequest): Observable<Trip> {
    return this.http.put<Trip>(`${this.url}/${id}`, request);
  }

  /** Cancela a viagem, mantendo os demais dados como estão. */
  cancel(trip: Trip): Observable<Trip> {
    return this.update(trip.id, {
      busId: trip.busId,
      driverId: trip.driverId,
      departureTime: trip.departureTime,
      arrivalTime: trip.arrivalTime,
      price: trip.price,
      status: 'CANCELED'
    });
  }

  /** Exclusão lógica: a viagem some das listagens e libera a agenda. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
