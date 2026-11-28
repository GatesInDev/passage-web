import { matchesSearch, normalizeText } from './search';

describe('search', () => {
  it('ignora acentos, maiúsculas e espaços nas pontas', () => {
    expect(normalizeText('  Florianópolis ')).toBe('florianopolis');
  });

  it('encontra o termo em qualquer um dos textos', () => {
    expect(matchesSearch('floria', ['FLN-CWB-01', 'Florianópolis'])).toBe(true);
    expect(matchesSearch('curitiba', ['FLN-CWB-01', 'Florianópolis'])).toBe(false);
  });

  it('aceita tudo quando o termo está vazio', () => {
    expect(matchesSearch('', ['qualquer'])).toBe(true);
    expect(matchesSearch(null, ['qualquer'])).toBe(true);
  });
});
