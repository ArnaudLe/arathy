import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs/operators';
import { ActiveSessionStore } from '../services/active-session.store';
import { AuthService } from '../services/auth.service';

/**
 * Séance du jour (spec 002, R4, plan D3) :
 * - `/sport/seance` n'est accessible que s'il y a une séance en cours (sinon → `/sport`) ;
 * - `/sport/preparer` n'est accessible que s'il n'y en a pas (sinon → `/sport/seance`).
 */
export function activeSessionGuard(expected: 'active' | 'none'): CanActivateFn {
  return () => {
    const store = inject(ActiveSessionStore);
    const router = inject(Router);
    return inject(AuthService).user$.pipe(
      take(1),
      map(user => {
        const hasSession = user ? store.sessionFor(user.uid) !== null : false;
        if (expected === 'active') {
          return hasSession ? true : router.createUrlTree(['/sport']);
        }
        return hasSession ? router.createUrlTree(['/sport/seance']) : true;
      })
    );
  };
}
