import { UserRole } from '../../core/models/user.model';
import { BadgeTone } from '../../shared';

/** Usuário como a API devolve (`UserResponse`). Datas em ISO 8601, UTC. */
export interface User {
  id: string;
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
  name: string;
  email: string;
  role: UserRole;
  companyUuid: string | null;
}

/** Corpo de `POST /users`. */
export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  companyUuid: string | null;
}

/**
 * Corpo de `PUT /users/{id}`.
 *
 * O e-mail não entra: é a identidade de acesso e a API não a altera por
 * aqui. A senha também não — trocá-la é outro fluxo.
 */
export interface UpdateUserRequest {
  name: string;
  role: UserRole;
  companyUuid: string | null;
  isActive: boolean;
}

/**
 * Perfis que não funcionam sem empresa vinculada.
 *
 * A API aceita criá-los sem empresa, mas eles quebram no primeiro uso:
 * o `TicketAccessService` e os seus equivalentes recusam com
 * "exige um usuário vinculado a uma empresa". O formulário cobra antes,
 * para o erro não aparecer só quando a pessoa tentar trabalhar.
 *
 * O ADMIN enxerga todas as empresas, e o passageiro não opera nenhuma.
 */
const COMPANY_BOUND: readonly UserRole[] = ['FLEET_MANAGER', 'TICKET_SELLER', 'INSPECTOR'];

export function requiresCompany(role: UserRole | null): boolean {
  return role !== null && COMPANY_BOUND.includes(role);
}

/** Cor do selo de cada perfil na listagem. */
export const USER_ROLE_TONE: Record<UserRole, BadgeTone> = {
  ADMIN: 'violet',
  FLEET_MANAGER: 'teal',
  TICKET_SELLER: 'sky',
  INSPECTOR: 'info',
  CUSTOMER: 'neutral'
};

/** Senha mínima aceita pela API (`@Size(min = 6)`). */
export const MIN_PASSWORD_LENGTH = 6;
