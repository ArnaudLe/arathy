import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FirebaseError } from 'firebase/app';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <div class="login-container">
      <div class="login-card">
        <div class="login-header">
          <h1>👫 Arathy</h1>
          <p>Connectez-vous pour accéder à l'application</p>
        </div>

        <form (ngSubmit)="login()">
          <div class="form-group">
            <label class="label">Email</label>
            <input
              type="email"
              class="input"
              [(ngModel)]="email"
              name="email"
              placeholder="bonjour@gmail.com"
              autocomplete="email"
              required>
          </div>

          <div class="form-group">
            <label class="label">Mot de passe</label>
            <input
              type="password"
              class="input"
              [(ngModel)]="password"
              name="password"
              autocomplete="current-password"
              required>
          </div>

          @if (error()) {
            <div class="error">{{ error() }}</div>
          }

          <button type="submit" class="btn btn-primary btn-full" [disabled]="loading()">
            {{ loading() ? 'Connexion...' : '🔑 Se connecter' }}
          </button>
        </form>

        <p class="login-footer">
          🔒 Votre session reste active même après fermeture du navigateur
        </p>
      </div>
    </div>
  `,
  styleUrl: './login.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  email = '';
  password = '';
  readonly loading = signal(false);
  readonly error = signal('');

  async login(): Promise<void> {
    this.error.set('');
    this.loading.set(true);

    try {
      await this.authService.login(this.email, this.password);
      this.router.navigate(['/stock']);
    } catch (err: unknown) {
      console.error('Erreur de connexion:', err);
      const code = err instanceof FirebaseError ? err.code : '';

      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        this.error.set('❌ Email ou mot de passe incorrect');
      } else if (code === 'auth/too-many-requests') {
        this.error.set('⏸️ Trop de tentatives. Réessayez dans quelques minutes.');
      } else if (code === 'auth/network-request-failed') {
        this.error.set('📡 Erreur réseau. Vérifiez votre connexion.');
      } else {
        this.error.set('❌ Erreur de connexion. Réessayez.');
      }
    } finally {
      this.loading.set(false);
    }
  }
}
