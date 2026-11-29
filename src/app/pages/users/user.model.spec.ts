import { describe, expect, it } from 'vitest';

import { USER_ROLE_TONE, assignableRoles } from './user.model';

describe('assignableRoles', () => {
  it('deixa o administrador criar outro administrador', () => {
    expect(assignableRoles(true)).toContain('ADMIN');
  });

  it('não oferece o perfil de administrador ao gestor de frota', () => {
    expect(assignableRoles(false)).not.toContain('ADMIN');
  });

  it('oferece os perfis operacionais aos dois', () => {
    for (const roles of [assignableRoles(true), assignableRoles(false)]) {
      expect(roles).toEqual(expect.arrayContaining(['FLEET_MANAGER', 'TICKET_SELLER', 'INSPECTOR']));
    }
  });

  it('deixa o passageiro de fora: a tela é dos operadores', () => {
    expect(assignableRoles(true)).not.toContain('CUSTOMER');
  });
});

describe('USER_ROLE_TONE', () => {
  it('dá uma cor a cada perfil, sem repetir', () => {
    const tones = Object.values(USER_ROLE_TONE);

    expect(tones).toHaveLength(5);
    expect(new Set(tones).size).toBe(5);
  });
});
