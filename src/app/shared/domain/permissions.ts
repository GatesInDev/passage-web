import { UserRole } from '../../core/models/user.model';

const EVERYONE: readonly UserRole[] = [
  'ADMIN',
  'FLEET_MANAGER',
  'TICKET_SELLER',
  'INSPECTOR',
  'CUSTOMER'
];

/**
 * Quem pode o quê, copiado dos `@PreAuthorize` dos controllers da
 * Passage API. Use com `*appHasRole`, com o `roleGuard` das rotas e no
 * `roles` dos itens do `app-topbar`.
 *
 * Se a regra mudar no backend, é aqui que ela muda no frontend.
 *
 * O que estas listas não cobrem, porque depende do dado e não só do
 * perfil — a API responde 403 nesses casos:
 *   - o FLEET_MANAGER só altera a própria empresa;
 *   - o FLEET_MANAGER só altera e remove rotas da própria empresa, e
 *     sempre cadastra rotas nela (o ADMIN informa `companyUuid`);
 *   - o FLEET_MANAGER só agenda viagens em rotas da própria empresa, com
 *     ônibus e motoristas dela;
 *   - o ADMIN e o FLEET_MANAGER só enxergam e alteram usuários da
 *     própria empresa, e o gestor não cria nem promove um ADMIN.
 */
export const PERMISSIONS = {
  /**
   * `/users` — cadastro de usuários.
   *
   * O administrador e o gestor de frota administram os usuários da
   * própria empresa; os demais perfis não entram.
   */
  userManage: ['ADMIN', 'FLEET_MANAGER'],

  /** `POST /companies` */
  companyCreate: [],
  /** `GET /companies/{id}` */
  companyView: ['ADMIN', 'FLEET_MANAGER'],
  /** `PATCH /companies/{id}` */
  companyUpdate: ['ADMIN', 'FLEET_MANAGER'],

  /** `GET /routes` e `GET /routes/{id}` — qualquer usuário autenticado. */
  routeView: EVERYONE,
  /** `POST`, `PUT` e `DELETE /routes` */
  routeManage: ['ADMIN', 'FLEET_MANAGER'],

  /** `GET /trips` e `GET /trips/{id}` — qualquer usuário autenticado. */
  tripView: EVERYONE,
  /** `POST`, `PUT` e `DELETE /trips` */
  tripManage: ['ADMIN', 'FLEET_MANAGER'],

  /** `GET /companies`, `/buses` e `/drivers` — listagens da frota. */
  fleetView: ['ADMIN', 'FLEET_MANAGER'],
  seatView: ['ADMIN', 'FLEET_MANAGER', 'TICKET_SELLER'],

  /** `GET /tickets` */
  ticketList: ['ADMIN', 'TICKET_SELLER'],
  /** `GET /tickets/{id}` — o fiscal consulta para validar o embarque. */
  ticketView: ['ADMIN', 'TICKET_SELLER', 'INSPECTOR'],
  /** `POST /tickets` e `PUT /tickets/{id}` */
  ticketSell: ['ADMIN', 'TICKET_SELLER'],
  /** `DELETE /tickets/{id}` */
  ticketCancel: ['ADMIN'],

  /** `GET /fiscal-documents` */
  fiscalList: ['ADMIN', 'TICKET_SELLER'],
  /** `GET /fiscal-documents/{id}` — o fiscal confere o bilhete no embarque. */
  fiscalView: ['ADMIN', 'TICKET_SELLER', 'INSPECTOR'],
  /** `POST /fiscal-documents/{id}/retry` */
  fiscalRetry: ['ADMIN', 'TICKET_SELLER'],
  /** `POST /fiscal-documents/{id}/cancel` */
  fiscalCancel: ['ADMIN']
} as const satisfies Record<string, readonly UserRole[]>;

export type Permission = keyof typeof PERMISSIONS;
