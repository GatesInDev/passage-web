import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { SeatPosition, SeatQuality } from '../../shared';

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

/** Campos de `SeatResponse` usados para escolher a poltrona. */
export interface SeatSummary {
  id: string;
  seatNumber: string;
  row: number;
  column: number;
  position: SeatPosition;
  quality: SeatQuality;
  isAccessible: boolean;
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

  /**
   * Poltronas de um ônibus, para a escolha do assento na venda.
   *
   * Atenção: a API exige ADMIN ou FLEET_MANAGER também aqui, então o
   * bilheteiro recebe 403. A tela de venda trata essa recusa e pede o
   * identificador do assento à mão.
   */
  seats(busId: string): Observable<SeatSummary[]> {
    return this.http.get<SeatSummary[]>(`${environment.apiUrl}/buses/${busId}/seats`);
  }
}
