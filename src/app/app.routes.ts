import { Routes } from '@angular/router';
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
  { path: '', redirectTo: '/stock', pathMatch: 'full' },
  { path: '**', redirectTo: '/stock' }
];
