import { FiscalDocumentStatus } from '../../shared';
import { FiscalDocument } from '../fiscal-documents/fiscal-document.model';
import { Route } from '../routes/route.model';
import { Ticket } from '../tickets/ticket.model';
import { Trip } from '../trips/trip.model';

/*
 * Contas do painel, separadas da tela para ficarem testáveis.
 *
 * Tudo aqui é função pura: recebe as listas que a API devolveu e a hora
 * de referência, e devolve números. Nada busca nada.
 *
 * "Hoje" é sempre o dia do fuso do navegador, não o UTC em que a API
 * grava as datas — quem opera a bilheteria pensa no próprio relógio.
 */

/** Situações do BP-e que pedem alguma ação de quem vende. */
export const FISCAL_ATTENTION: readonly FiscalDocumentStatus[] = ['PENDING', 'REJECTED'];

const TIME = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });

const LONG_DATE = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});

/** Só a hora, para a tabela de saídas do dia: `08:30`. */
export function formatTime(iso: string): string {
  return TIME.format(new Date(iso));
}

/** A data por extenso do cabeçalho: `sábado, 29 de novembro de 2026`. */
export function formatLongDate(date: Date): string {
  return LONG_DATE.format(date);
}

/** A data da API cai no mesmo dia civil que `reference`, no fuso local. */
export function isSameLocalDay(iso: string, reference: Date): boolean {
  const date = new Date(iso);

  return (
    date.getFullYear() === reference.getFullYear() &&
    date.getMonth() === reference.getMonth() &&
    date.getDate() === reference.getDate()
  );
}

/**
 * Saídas do dia, da mais cedo para a mais tarde.
 *
 * Viagem cancelada fica de fora: ela não é uma saída, e manter no
 * quadro do dia só faria o número mentir.
 */
export function departuresOf(trips: readonly Trip[], reference: Date): Trip[] {
  return trips
    .filter(trip => trip.status !== 'CANCELED' && isSameLocalDay(trip.departureTime, reference))
    .sort((a, b) => a.departureTime.localeCompare(b.departureTime));
}

/** Passagens vendidas no dia, da venda mais recente para a mais antiga. */
export function soldOn(tickets: readonly Ticket[], reference: Date): Ticket[] {
  return tickets
    .filter(ticket => isSameLocalDay(ticket.createdAt, reference))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Passagens cuja viagem parte no dia — quem de fato embarca hoje. */
export function boardingOn(tickets: readonly Ticket[], reference: Date): Ticket[] {
  return tickets.filter(
    ticket => ticket.isActive && isSameLocalDay(ticket.departureDateTime, reference)
  );
}

export function sumPrices(tickets: readonly Ticket[]): number {
  return tickets.reduce((total, ticket) => total + ticket.price, 0);
}

/** Documentos pendentes ou recusados, os recusados à frente. */
export function needingAttention(documents: readonly FiscalDocument[]): FiscalDocument[] {
  return documents
    .filter(document => FISCAL_ATTENTION.includes(document.status))
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'REJECTED' ? -1 : 1;
      }

      return b.createdAt.localeCompare(a.createdAt);
    });
}

/** Quantas passagens ativas cada viagem já vendeu, por `tripId`. */
export function ticketsByTrip(tickets: readonly Ticket[]): Map<string, number> {
  const counts = new Map<string, number>();

  for (const ticket of tickets) {
    if (ticket.isActive) {
      counts.set(ticket.tripId, (counts.get(ticket.tripId) ?? 0) + 1);
    }
  }

  return counts;
}

/** `Chapecó → Florianópolis`, ou o identificador cru quando a rota não veio. */
export function routeLabel(routes: Map<string, Route>, routeId: string): string {
  const route = routes.get(routeId);

  return route ? `${route.originCity} → ${route.destinationCity}` : '—';
}

/** Índice por `id`, para cruzar as listas sem percorrer tudo a cada linha. */
export function indexById<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map(item => [item.id, item]));
}
