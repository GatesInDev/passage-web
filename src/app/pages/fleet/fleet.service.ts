import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { FleetRecord, FleetResource, FleetValue } from './fleet.model';

@Injectable({ providedIn: 'root' })
export class FleetService {
  private readonly http = inject(HttpClient);

  list(resource: FleetResource, busId: string | null = null) {
    return this.http.get<FleetRecord[]>(this.url(resource, busId));
  }

  save(
    resource: FleetResource,
    payload: Record<string, FleetValue>,
    id: string | null,
    busId: string | null,
  ) {
    const url = this.url(resource, busId);
    if (id === null) return this.http.post<FleetRecord>(url, payload);
    return resource === 'companies'
      ? this.http.patch<FleetRecord>(`${url}/${id}`, payload)
      : this.http.put<FleetRecord>(`${url}/${id}`, payload);
  }

  delete(resource: FleetResource, id: string, busId: string | null) {
    return this.http.delete<void>(`${this.url(resource, busId)}/${id}`);
  }

  private url(resource: FleetResource, busId: string | null) {
    if (resource === 'seats') {
      if (!busId) throw new Error('A bus is required to access seats.');
      return `${environment.apiUrl}/buses/${encodeURIComponent(busId)}/seats`;
    }
    return `${environment.apiUrl}/${resource}`;
  }
}
