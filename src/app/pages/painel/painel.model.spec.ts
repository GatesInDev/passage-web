import { FiscalDocument } from '../fiscal-documents/fiscal-document.model';
import { Ticket } from '../tickets/ticket.model';
import { Trip } from '../trips/trip.model';
import {
  boardingOn,
  departuresOf,
  isSameLocalDay,
  needingAttention,
  routeLabel,
  soldOn,
  sumPrices,
  ticketsByTrip
} from './painel.model';

/**
 * As datas dos testes são escritas no fuso local (`new Date(ano, mês,
 * dia, hora)`) e convertidas para ISO, como a API as devolveria. Assim
 * o resultado não muda conforme o fuso de quem roda os testes.
 */
function iso(year: number, month: number, day: number, hour = 12, minute = 0): string {
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

const TODAY = new Date(2026, 10, 29, 10, 0); // 29/11/2026, 10:00 local

function trip(partial: Partial<Trip>): Trip {
  return {
    id: 'trip-1',
    createdAt: iso(2026, 11, 1),
    updatedAt: iso(2026, 11, 1),
    isActive: true,
    code: 'TRIP-001',
    routeId: 'route-1',
    companyUuid: 'company-1',
    busId: 'bus-1',
    driverId: 'driver-1',
    departureTime: iso(2026, 11, 29, 8),
    arrivalTime: iso(2026, 11, 29, 14),
    status: 'SCHEDULED',
    price: 120,
    ...partial
  };
}

function ticket(partial: Partial<Ticket>): Ticket {
  return {
    id: 'ticket-1',
    createdAt: iso(2026, 11, 29, 9),
    updatedAt: iso(2026, 11, 29, 9),
    isActive: true,
    isDeleted: false,
    code: 'PASS-2026-000001',
    passengerName: 'Maria Souza',
    passengerDocument: '12345678909',
    seatId: 'seat-1',
    price: 120,
    departureDateTime: iso(2026, 11, 29, 8),
    tripId: 'trip-1',
    companyUuid: 'company-1',
    ...partial
  };
}

function document(partial: Partial<FiscalDocument>): FiscalDocument {
  return {
    id: 'doc-1',
    createdAt: iso(2026, 11, 29, 9),
    updatedAt: iso(2026, 11, 29, 9),
    accessKey: null,
    model: '63',
    series: 1,
    number: 1,
    protocol: null,
    status: 'PENDING',
    environment: 'HOMOLOGATION',
    ticketId: 'ticket-1',
    companyUuid: 'company-1',
    passengerName: 'Maria Souza',
    passengerDocument: '12345678909',
    amount: 120,
    authorizedAt: null,
    canceledAt: null,
    rejectionReason: null,
    ...partial
  };
}

describe('painel.model', () => {
  describe('isSameLocalDay', () => {
    it('reconhece o mesmo dia civil em horas diferentes', () => {
      expect(isSameLocalDay(iso(2026, 11, 29, 23, 30), TODAY)).toBe(true);
      expect(isSameLocalDay(iso(2026, 11, 29, 0, 15), TODAY)).toBe(true);
    });

    it('separa o dia seguinte', () => {
      expect(isSameLocalDay(iso(2026, 11, 30, 0, 30), TODAY)).toBe(false);
    });
  });

  describe('departuresOf', () => {
    it('devolve as saídas do dia ordenadas pela partida', () => {
      const result = departuresOf(
        [
          trip({ id: 'tarde', departureTime: iso(2026, 11, 29, 16) }),
          trip({ id: 'amanha', departureTime: iso(2026, 11, 30, 8) }),
          trip({ id: 'manha', departureTime: iso(2026, 11, 29, 6) })
        ],
        TODAY
      );

      expect(result.map(item => item.id)).toEqual(['manha', 'tarde']);
    });

    it('deixa de fora a viagem cancelada, que não é uma saída', () => {
      const result = departuresOf([trip({ id: 'off', status: 'CANCELED' })], TODAY);

      expect(result).toEqual([]);
    });
  });

  describe('soldOn', () => {
    it('conta pela data da venda, da mais recente para a mais antiga', () => {
      const result = soldOn(
        [
          ticket({ id: 'cedo', createdAt: iso(2026, 11, 29, 8) }),
          ticket({ id: 'ontem', createdAt: iso(2026, 11, 28, 20) }),
          ticket({ id: 'tarde', createdAt: iso(2026, 11, 29, 15) })
        ],
        TODAY
      );

      expect(result.map(item => item.id)).toEqual(['tarde', 'cedo']);
    });
  });

  describe('boardingOn', () => {
    it('conta pela partida da viagem, não pela data da venda', () => {
      const result = boardingOn(
        [
          ticket({ id: 'hoje', createdAt: iso(2026, 11, 20), departureDateTime: iso(2026, 11, 29) }),
          ticket({ id: 'outro', createdAt: iso(2026, 11, 29), departureDateTime: iso(2026, 12, 5) })
        ],
        TODAY
      );

      expect(result.map(item => item.id)).toEqual(['hoje']);
    });

    it('ignora a passagem cancelada, cuja poltrona voltou a ser livre', () => {
      const result = boardingOn([ticket({ isActive: false })], TODAY);

      expect(result).toEqual([]);
    });
  });

  it('sumPrices soma o valor das passagens', () => {
    expect(sumPrices([ticket({ price: 120 }), ticket({ price: 79.5 })])).toBe(199.5);
  });

  describe('needingAttention', () => {
    it('traz só pendentes e recusados, com os recusados à frente', () => {
      const result = needingAttention([
        document({ id: 'pendente', status: 'PENDING' }),
        document({ id: 'autorizado', status: 'AUTHORIZED' }),
        document({ id: 'recusado', status: 'REJECTED' }),
        document({ id: 'cancelado', status: 'CANCELED' })
      ]);

      expect(result.map(item => item.id)).toEqual(['recusado', 'pendente']);
    });
  });

  describe('ticketsByTrip', () => {
    it('conta as passagens ativas de cada viagem', () => {
      const counts = ticketsByTrip([
        ticket({ id: '1', tripId: 'trip-a' }),
        ticket({ id: '2', tripId: 'trip-a' }),
        ticket({ id: '3', tripId: 'trip-a', isActive: false }),
        ticket({ id: '4', tripId: 'trip-b' })
      ]);

      expect(counts.get('trip-a')).toBe(2);
      expect(counts.get('trip-b')).toBe(1);
      expect(counts.get('trip-c')).toBeUndefined();
    });
  });

  describe('routeLabel', () => {
    const routes = new Map([
      ['route-1', { originCity: 'Chapecó', destinationCity: 'Florianópolis' } as never]
    ]);

    it('escreve origem e destino', () => {
      expect(routeLabel(routes, 'route-1')).toBe('Chapecó → Florianópolis');
    });

    it('não inventa nome para rota que não veio', () => {
      expect(routeLabel(routes, 'desconhecida')).toBe('—');
    });
  });
});
