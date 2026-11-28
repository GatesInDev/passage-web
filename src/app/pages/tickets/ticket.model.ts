/** Passagem como a API devolve (`TicketResponse`). Datas em ISO 8601, UTC. */
export interface Ticket {
  id: string;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
  isDeleted: boolean;
  code: string;
  passengerName: string;
  passengerDocument: string;
  seatId: string;
  price: number;
  departureDateTime: string;
  tripId: string;
  companyUuid: string;
}

/**
 * Corpo de `POST /tickets`.
 *
 * Preço, horário de partida e empresa não entram aqui: a API os obtém
 * da viagem, para que não sejam escolhidos por quem vende.
 */
export interface CreateTicketRequest {
  code: string;
  passengerName: string;
  passengerDocument: string;
  seatId: string;
  tripId: string;
}

/**
 * Corpo de `PUT /tickets/{id}`: o código não muda, e preço e horário
 * continuam vindo da viagem.
 */
export interface UpdateTicketRequest {
  passengerName: string;
  passengerDocument: string;
  seatId: string;
  tripId: string;
  isActive: boolean;
}

const DATE_TIME = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
});

const CURRENCY = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Data e hora da API no fuso do navegador: `01/10/2026 08:00`. */
export function formatDateTime(value: string): string {
  return DATE_TIME.format(new Date(value));
}

export function formatPrice(value: number): string {
  return CURRENCY.format(value);
}

/**
 * Sugestão de código para a passagem nova.
 *
 * O código é único no sistema e informado na venda; esta sugestão evita
 * que o bilheteiro invente um formato a cada emissão.
 */
export function suggestTicketCode(now = new Date()): string {
  const year = now.getFullYear();
  const random = Math.floor(Math.random() * 1_000_000)
    .toString()
    .padStart(6, '0');

  return `PASS-${year}-${random}`;
}
