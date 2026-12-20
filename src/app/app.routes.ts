import { Routes } from '@angular/router';
import { activeSessionGuard } from './guards/active-session.guard';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./components/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'stock',
    loadComponent: () =>
      import('./components/stock/stock.component').then(m => m.StockComponent),
    canActivate: [authGuard]
  },
  {
    path: 'dates',
    loadComponent: () =>
      import('./components/date-calculator/date-calculator.component').then(
        m => m.DateCalculatorComponent
      ),
    canActivate: [authGuard]
  },
  {
    path: 'sport',
    loadComponent: () =>
      import('./components/sport/sport.component').then(m => m.SportComponent),
    canActivate: [authGuard]
  },
  {
    path: 'sport/preparer',
    loadComponent: () =>
      import('./components/sport/session-prepare/session-prepare.component').then(m => m.SessionPrepareComponent),
    canActivate: [authGuard, activeSessionGuard('none')]
  },
  {
    path: 'sport/seance',
    loadComponent: () =>
      import('./components/sport/session-run/session-run.component').then(m => m.SessionRunComponent),
    canActivate: [authGuard, activeSessionGuard('active')]
  },
  {
    path: 'sport/seances',
    loadComponent: () =>
      import('./components/sport/session-history/session-history.component').then(m => m.SessionHistoryComponent),
    canActivate: [authGuard]
  },
  {
    path: 'sport/seances/:id',
    loadComponent: () =>
      import('./components/sport/session-detail/session-detail.component').then(m => m.SessionDetailComponent),
    canActivate: [authGuard]
  },
  { path: '', redirectTo: '/stock', pathMatch: 'full' },
  { path: '**', redirectTo: '/stock' }
];
