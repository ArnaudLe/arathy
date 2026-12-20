import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AppUpdateService } from './services/app-update.service';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  private authService = inject(AuthService);
  private router = inject(Router);
  readonly appUpdate = inject(AppUpdateService);

  private user = toSignal(this.authService.isAuthenticated());

  readonly loading = computed(() => this.user() === undefined);
  readonly isAuthenticated = computed(() => Boolean(this.user()));
  readonly currentRoute = signal('');
  /** L'onglet Sport reste actif sur ses sous-pages (séance, journal). */
  readonly sportActive = computed(() => this.currentRoute().startsWith('/sport'));
  readonly menuOpen = signal(false);
  readonly appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(event => {
        this.currentRoute.set(event.urlAfterRedirects);
      });
  }

  navigateTo(path: string): void {
    this.router.navigate([path]);
    this.closeMenu();
  }

  toggleMenu(): void {
    this.menuOpen.update(open => !open);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  async logout(): Promise<void> {
    if (confirm('Êtes-vous sûr de vouloir vous déconnecter ?')) {
      await this.authService.logout();
      this.router.navigate(['/login']);
      this.closeMenu();
    }
  }
}
