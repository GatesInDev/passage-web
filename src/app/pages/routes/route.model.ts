import { RouteScope } from '../../shared';

/** Rota como a API devolve (`RouteResponse`). */
export interface Route {
  id: string;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
  code: string;
  companyUuid: string;
  name: string;
  originCity: string;
  originState: string;
  destinationCity: string;
  destinationState: string;
  distanceKm: number;
  estimatedDurationMinutes: number;
  serviceScope: RouteScope;
  regulatoryAgency: string;
}

/** Campos comuns ao cadastro e à alteração. */
interface RouteData {
  name: string;
  originCity: string;
  originState: string;
  destinationCity: string;
  destinationState: string;
  distanceKm: number;
  estimatedDurationMinutes: number;
  serviceScope: RouteScope;
  regulatoryAgency: string;
}

/**
 * Corpo de `POST /routes`.
 *
 * `companyUuid` só vale para o ADMIN; para o gestor a API usa sempre a
 * empresa dele.
 */
export interface CreateRouteRequest extends RouteData {
  code: string;
  companyUuid: string | null;
}

/** Corpo de `PUT /routes/{id}`: o código e a empresa não mudam. */
export interface UpdateRouteRequest extends RouteData {
  isActive: boolean;
}

/** Trecho da rota para exibição: "Florianópolis (SC) → Curitiba (PR)". */
export function routeStretch(route: Route): string {
  return `${route.originCity} (${route.originState}) → ${route.destinationCity} (${route.destinationState})`;
}
