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

/**
 * Corpo de `POST /users`.
 *
 * A empresa não entra: a API grava a de quem está cadastrando.
 */
export interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

/**
 * Corpo de `PUT /users/{id}`.
 *
 * O e-mail não entra: é a identidade de acesso e a API não a altera por
 * aqui. A senha também não — trocá-la é outro fluxo. E a empresa não
 * muda: ninguém transfere usuário para outra.
 */
export interface UpdateUserRequest {
  name: string;
  role: UserRole;
  isActive: boolean;
}

/**
 * Perfis que esta tela cadastra.
 *
 * A empresa não entra na lista: a API grava sempre a de quem está
 * operando (`UserAccessService`), então não há o que escolher. O gestor
 * de frota não cria nem promove um ADMIN — a API recusa com 403, e aqui
 * o perfil nem aparece.
 *
 * O passageiro fica de fora: esta tela é dos operadores da empresa.
 */
const OPERATORS: readonly UserRole[] = ['FLEET_MANAGER', 'TICKET_SELLER', 'INSPECTOR'];

export function assignableRoles(isAdmin: boolean): readonly UserRole[] {
  return isAdmin ? ['ADMIN', ...OPERATORS] : OPERATORS;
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
