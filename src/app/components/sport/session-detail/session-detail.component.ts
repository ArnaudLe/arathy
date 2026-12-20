import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { WorkoutSession } from '../../../models/session.models';
import { SessionService } from '../../../services/session.service';
import { sportErrorMessage } from '../../../services/sport.service';
import { SessionSummaryComponent } from '../session-summary/session-summary.component';

type DetailState = { session: WorkoutSession | null; error: string | null } | undefined;

/** Détail d'une séance enregistrée (spec 002, R21) : récapitulatif, note, suppression. */
@Component({
  selector: 'app-session-detail',
  imports: [SessionSummaryComponent],
  templateUrl: './session-detail.component.html',
  styleUrl: './session-detail.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SessionDetailComponent {
  private readonly sessionService = inject(SessionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly state = toSignal<DetailState, DetailState>(
    this.route.paramMap.pipe(
      map(params => params.get('id') ?? ''),
      switchMap(id =>
        this.sessionService.session$(id).pipe(
          map(session => ({ session, error: null })),
          catchError((err: unknown) => of({ session: null, error: sportErrorMessage(err) }))
        )
      )
    ),
    { initialValue: undefined }
  );

  readonly deleting = signal(false);
  readonly actionError = signal<string | null>(null);

  async remove(session: WorkoutSession): Promise<void> {
    if (!session.id || !confirm('Supprimer cette séance du journal ? Tes exercices ne sont pas modifiés.')) {
      return;
    }
    this.deleting.set(true);
    this.actionError.set(null);
    try {
      await this.sessionService.deleteSession(session.id);
      this.back();
    } catch (err: unknown) {
      this.actionError.set(err instanceof Error ? err.message : 'Suppression impossible.');
    } finally {
      this.deleting.set(false);
    }
  }

  back(): void {
    this.router.navigate(['/sport/seances']);
  }
}
