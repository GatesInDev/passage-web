import { Routes } from '@angular/router';

import { authGuard, roleGuard } from './core/auth/auth.guard';
import { PERMISSIONS } from './shared';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Entrar · Passage',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'painel',
  },
  {
    // Telas internas: barra superior com os módulos e a página abaixo.
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/shell').then((m) => m.Shell),
    children: [
      { path: 'frotas', pathMatch: 'full', redirectTo: 'frotas/empresas' },
      {
        path: 'frotas/empresas',
        canActivate: [roleGuard(...PERMISSIONS.fleetView)],
        data: { resource: 'companies' },
        loadComponent: () => import('./pages/fleet/fleet-page').then((m) => m.FleetPage),
      },
      {
        path: 'frotas/onibus',
        canActivate: [roleGuard(...PERMISSIONS.fleetView)],
        data: { resource: 'buses' },
        loadComponent: () => import('./pages/fleet/fleet-page').then((m) => m.FleetPage),
      },
      {
        path: 'motoristas',
        canActivate: [roleGuard(...PERMISSIONS.fleetView)],
        data: { resource: 'drivers' },
        loadComponent: () => import('./pages/fleet/fleet-page').then((m) => m.FleetPage),
      },
      {
        path: 'frotas/onibus/:busId/assentos',
        canActivate: [roleGuard(...PERMISSIONS.fleetView)],
        data: { resource: 'seats' },
        loadComponent: () => import('./pages/fleet/fleet-page').then((m) => m.FleetPage),
      },
      {
        path: 'painel',
        title: 'Painel · Passage',
        loadComponent: () => import('./pages/painel/painel').then((m) => m.Painel),
      },
      {
        path: 'rotas',
        title: 'Rotas · Passage',
        loadComponent: () =>
          import('./pages/routes/route-list/route-list').then((m) => m.RouteList),
      },
      {
        path: 'rotas/nova',
        title: 'Nova rota · Passage',
        canActivate: [roleGuard(...PERMISSIONS.routeManage)],
        loadComponent: () =>
          import('./pages/routes/route-form/route-form').then((m) => m.RouteForm),
      },
      {
        path: 'rotas/:id/editar',
        title: 'Editar rota · Passage',
        canActivate: [roleGuard(...PERMISSIONS.routeManage)],
        loadComponent: () =>
          import('./pages/routes/route-form/route-form').then((m) => m.RouteForm),
      },
      {
        path: 'viagens',
        title: 'Viagens · Passage',
        loadComponent: () => import('./pages/trips/trip-list/trip-list').then((m) => m.TripList),
      },
      {
        path: 'viagens/nova',
        title: 'Nova viagem · Passage',
        canActivate: [roleGuard(...PERMISSIONS.tripManage)],
        loadComponent: () => import('./pages/trips/trip-form/trip-form').then((m) => m.TripForm),
      },
      {
        path: 'viagens/:id/editar',
        title: 'Editar viagem · Passage',
        canActivate: [roleGuard(...PERMISSIONS.tripManage)],
        loadComponent: () => import('./pages/trips/trip-form/trip-form').then(m => m.TripForm)
      },
      {
        path: 'passagens',
        title: 'Passagens · Passage',
        canActivate: [roleGuard(...PERMISSIONS.ticketList)],
        loadComponent: () =>
          import('./pages/tickets/ticket-list/ticket-list').then(m => m.TicketList)
      },
      {
        path: 'passagens/nova',
        title: 'Vender passagem · Passage',
        canActivate: [roleGuard(...PERMISSIONS.ticketSell)],
        loadComponent: () =>
          import('./pages/tickets/ticket-form/ticket-form').then(m => m.TicketForm)
      },
      {
        path: 'passagens/:id/editar',
        title: 'Alterar passagem · Passage',
        canActivate: [roleGuard(...PERMISSIONS.ticketSell)],
        loadComponent: () =>
          import('./pages/tickets/ticket-form/ticket-form').then(m => m.TicketForm)
      },
      {
        // O fiscal também consulta, para validar o embarque.
        path: 'passagens/:id',
        title: 'Passagem · Passage',
        canActivate: [roleGuard(...PERMISSIONS.ticketView)],
        loadComponent: () =>
          import('./pages/tickets/ticket-detail/ticket-detail').then(m => m.TicketDetail)
      },
      {
        path: 'usuarios',
        title: 'Usuários · Passage',
        canActivate: [roleGuard(...PERMISSIONS.userManage)],
        loadComponent: () => import('./pages/users/user-list/user-list').then(m => m.UserList)
      },
      {
        path: 'usuarios/novo',
        title: 'Novo usuário · Passage',
        canActivate: [roleGuard(...PERMISSIONS.userManage)],
        loadComponent: () => import('./pages/users/user-form/user-form').then(m => m.UserForm)
      },
      {
        path: 'usuarios/:id/editar',
        title: 'Editar usuário · Passage',
        canActivate: [roleGuard(...PERMISSIONS.userManage)],
        loadComponent: () => import('./pages/users/user-form/user-form').then(m => m.UserForm)
      },
      {
        path: 'documentos-fiscais',
        title: 'Documentos fiscais · Passage',
        canActivate: [roleGuard(...PERMISSIONS.fiscalList)],
        loadComponent: () =>
          import('./pages/fiscal-documents/fiscal-document-list/fiscal-document-list').then(
            m => m.FiscalDocumentList
          )
      },
      {
        path: 'documentos-fiscais/:id',
        title: 'Documento fiscal · Passage',
        canActivate: [roleGuard(...PERMISSIONS.fiscalView)],
        loadComponent: () =>
          import('./pages/fiscal-documents/fiscal-document-detail/fiscal-document-detail').then(
            m => m.FiscalDocumentDetail
          )
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'painel',
  },
];
