import { TRIP_STATUS_NEXT, isFinalTripStatus } from '../../shared';
import { fromLocalInput, localDay, toLocalInput } from './trip.model';

describe('trip.model', () => {
  it('converte o horário local do campo para UTC e de volta', () => {
    const local = '2026-12-05T08:30';

    expect(toLocalInput(fromLocalInput(local))).toBe(local);
  });

  it('formata o valor do datetime-local com zeros à esquerda', () => {
    const date = new Date(2026, 0, 3, 7, 5);

    expect(toLocalInput(date.toISOString())).toBe('2026-01-03T07:05');
  });

  it('extrai o dia local da partida', () => {
    expect(localDay(fromLocalInput('2026-12-05T23:50'))).toBe('2026-12-05');
  });
});

describe('situação da viagem', () => {
  it('segue as transições da API', () => {
    expect(TRIP_STATUS_NEXT.SCHEDULED).toEqual(['BOARDING', 'CANCELED']);
    expect(TRIP_STATUS_NEXT.BOARDING).toEqual(['IN_PROGRESS', 'CANCELED']);
    expect(TRIP_STATUS_NEXT.IN_PROGRESS).toEqual(['COMPLETED', 'CANCELED']);
  });

  it('trata concluída e cancelada como finais', () => {
    expect(isFinalTripStatus('COMPLETED')).toBe(true);
    expect(isFinalTripStatus('CANCELED')).toBe(true);
    expect(isFinalTripStatus('SCHEDULED')).toBe(false);
  });
});
