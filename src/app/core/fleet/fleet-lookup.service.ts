import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';

/** Campos de `CompanyResponse` usados para escolher a empresa. */
export interface CompanySummary {
  id: string;
  corporateName: string;
  tradeName: string | null;
  isActive: boolean;
}

/** Campos de `BusResponse` usados para escolher o ônibus. */
export interface BusSummary {
  id: string;
  companyUuid: string;
  code: string;
  model: string;
  licensePlate: string;
  capacity: number;
  isActive: boolean;
}

/** Campos de `DriverResponse` usados para escolher o motorista. */
export interface DriverSummary {
  id: string;
  companyUuid: string;
  name: string;
  licenseCategory: string | null;
  isActive: boolean;
}

/**
 * Consultas da frota usadas por outros módulos da interface: a empresa
 * de uma rota e o ônibus e o motorista de uma viagem.
 *
 * Só leitura, e só para ADMIN e FLEET_MANAGER (`PERMISSIONS.fleetView`):
 * os demais perfis recebem 403 da API. O gestor recebe apenas os
 * registros da própria empresa.
 */
@Injectable({ providedIn: 'root' })
export class FleetLookupService {
  private readonly http = inject(HttpClient);

  companies(): Observable<CompanySummary[]> {
    return this.http.get<CompanySummary[]>(`${environment.apiUrl}/companies`);
  }

  buses(): Observable<BusSummary[]> {
    return this.http.get<BusSummary[]>(`${environment.apiUrl}/buses`);
  }

  drivers(): Observable<DriverSummary[]> {
    return this.http.get<DriverSummary[]>(`${environment.apiUrl}/drivers`);
  }
}
