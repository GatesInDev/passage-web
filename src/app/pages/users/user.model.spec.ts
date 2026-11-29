import { describe, expect, it } from 'vitest';

import { USER_ROLE_TONE, requiresCompany } from './user.model';

describe('requiresCompany', () => {
  it('exige empresa dos perfis que só operam dentro de uma', () => {
    expect(requiresCompany('FLEET_MANAGER')).toBe(true);
    expect(requiresCompany('TICKET_SELLER')).toBe(true);
    expect(requiresCompany('INSPECTOR')).toBe(true);
  });

  it('dispensa empresa do administrador e do passageiro', () => {
    expect(requiresCompany('ADMIN')).toBe(false);
    expect(requiresCompany('CUSTOMER')).toBe(false);
  });

  it('não exige nada enquanto o perfil não foi escolhido', () => {
    expect(requiresCompany(null)).toBe(false);
  });
});

describe('USER_ROLE_TONE', () => {
  it('dá uma cor a cada perfil, sem repetir', () => {
    const tones = Object.values(USER_ROLE_TONE);

    expect(tones).toHaveLength(5);
    expect(new Set(tones).size).toBe(5);
  });
});
