import { TripStatus } from '../../shared';

/** Viagem como a API devolve (`TripResponse`). Datas em ISO 8601, UTC. */
export interface Trip {
  id: string;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
  code: string;
  routeId: string;
  companyUuid: string;
  busId: string;
  driverId: string;
  departureTime: string;
  arrivalTime: string;
  status: TripStatus;
  price: number;
}

/** Corpo de `POST /trips`. A empresa vem da rota. */
export interface CreateTripRequest {
  code: string;
  routeId: string;
  busId: string;
  driverId: string;
  departureTime: string;
  arrivalTime: string;
  price: number;
}

/**
 * Corpo de `PUT /trips/{id}`: o código e a rota não mudam.
 *
 * Com `status` CANCELED a API só cancela e ignora os demais campos, que
 * ainda assim precisam ser enviados.
 */
export interface UpdateTripRequest {
  busId: string;
  driverId: string;
  departureTime: string;
  arrivalTime: string;
  price: number;
  status: TripStatus;
}

const DATE_TIME = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
});

/** Data e hora no fuso do navegador: "05/12/2026 08:30". */
export function formatDateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso)).replace(',', '');
}

/** De ISO (UTC) para o valor de um `<input type="datetime-local">`, no horário local. */
export function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** Do valor de um `<input type="datetime-local">` (horário local) para ISO em UTC. */
export function fromLocalInput(value: string): string {
  return new Date(value).toISOString();
}

/** Data local `YYYY-MM-DD` de um instante, para comparar com filtros de dia. */
export function localDay(iso: string): string {
  return toLocalInput(iso).slice(0, 10);
}
