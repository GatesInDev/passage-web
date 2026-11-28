import { BadgeTone } from '../components/badge/badge';
import { SelectOption } from '../forms/select-field/select-field';

/*
 * Enums da Passage API com o texto e a cor usados na interface.
 * Os valores são exatamente os que a API envia e espera receber.
 */

/** `RouteScope` — abrangência da linha (`serviceScope` da rota). */
export type RouteScope = 'INTERSTATE' | 'INTRASTATE' | 'INTERNATIONAL' | 'METROPOLITAN';

export const ROUTE_SCOPE_LABEL: Record<RouteScope, string> = {
  INTRASTATE: 'Intermunicipal',
  METROPOLITAN: 'Metropolitana',
  INTERSTATE: 'Interestadual',
  INTERNATIONAL: 'Internacional'
};

/** Cores dos selos de tipo de rota, como no protótipo. */
export const ROUTE_SCOPE_TONE: Record<RouteScope, BadgeTone> = {
  INTRASTATE: 'sky',
  METROPOLITAN: 'teal',
  INTERSTATE: 'violet',
  INTERNATIONAL: 'info'
};

/** `TripStatus` — situação da viagem no ciclo de vida. */
export type TripStatus = 'SCHEDULED' | 'BOARDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELED';

export const TRIP_STATUS_LABEL: Record<TripStatus, string> = {
  SCHEDULED: 'Agendada',
  BOARDING: 'Em embarque',
  IN_PROGRESS: 'Em andamento',
  COMPLETED: 'Concluída',
  CANCELED: 'Cancelada'
};

export const TRIP_STATUS_TONE: Record<TripStatus, BadgeTone> = {
  SCHEDULED: 'info',
  BOARDING: 'warning',
  IN_PROGRESS: 'teal',
  COMPLETED: 'success',
  CANCELED: 'neutral'
};

/**
 * Próximas situações permitidas a partir de cada uma, como em
 * `TripStatus.canTransitionTo` da API. Concluída e cancelada são finais.
 */
export const TRIP_STATUS_NEXT: Record<TripStatus, readonly TripStatus[]> = {
  SCHEDULED: ['BOARDING', 'CANCELED'],
  BOARDING: ['IN_PROGRESS', 'CANCELED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELED'],
  COMPLETED: [],
  CANCELED: []
};

/** Viagem concluída ou cancelada: a API não aceita mais alterações. */
export function isFinalTripStatus(status: TripStatus): boolean {
  return TRIP_STATUS_NEXT[status].length === 0;
}

/** `SeatPosition` — posição do assento na fileira. */
export type SeatPosition = 'WINDOW' | 'AISLE' | 'MIDDLE';

export const SEAT_POSITION_LABEL: Record<SeatPosition, string> = {
  WINDOW: 'Janela',
  AISLE: 'Corredor',
  MIDDLE: 'Meio'
};

/** `SeatQuality` — categoria de conforto do assento. */
export type SeatQuality = 'STANDARD' | 'COMFORT' | 'PREMIUM';

export const SEAT_QUALITY_LABEL: Record<SeatQuality, string> = {
  STANDARD: 'Convencional',
  COMFORT: 'Conforto',
  PREMIUM: 'Premium'
};

/** `FiscalDocumentStatus` — situação do BP-e perante a SEFAZ. */
export type FiscalDocumentStatus = 'PENDING' | 'AUTHORIZED' | 'REJECTED' | 'CANCELED';

export const FISCAL_STATUS_LABEL: Record<FiscalDocumentStatus, string> = {
  PENDING: 'Pendente',
  AUTHORIZED: 'Autorizado',
  REJECTED: 'Recusado',
  CANCELED: 'Cancelado'
};

export const FISCAL_STATUS_TONE: Record<FiscalDocumentStatus, BadgeTone> = {
  PENDING: 'warning',
  AUTHORIZED: 'success',
  REJECTED: 'danger',
  CANCELED: 'neutral'
};

/**
 * Situações que ainda admitem reenvio à SEFAZ, como em
 * `FiscalDocument.canBeResubmitted` da API. Autorizado já circulou e
 * cancelado é definitivo.
 */
export function canResubmitFiscalDocument(status: FiscalDocumentStatus): boolean {
  return status === 'PENDING' || status === 'REJECTED';
}

/** `FiscalEnvironment` — ambiente de emissão. */
export type FiscalEnvironment = 'PRODUCTION' | 'HOMOLOGATION';

export const FISCAL_ENVIRONMENT_LABEL: Record<FiscalEnvironment, string> = {
  PRODUCTION: 'Produção',
  HOMOLOGATION: 'Homologação'
};

/**
 * Transforma um mapa de rótulos nas opções de um `app-select-field`.
 *
 *   readonly scopeOptions = optionsOf(ROUTE_SCOPE_LABEL);
 */
export function optionsOf<T extends string>(labels: Record<T, string>): SelectOption<T>[] {
  return (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }));
}
