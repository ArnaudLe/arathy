import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { SESSIONS_PAGE_SIZE, doneItems, formatDuration, zonesWorked } from '../../../domain/session-logic';
import { zoneLabel } from '../../../domain/sport-logic';
import { WorkoutSession } from '../../../models/session.models';
import { SessionService } from '../../../services/session.service';
import { sportErrorMessage } from '../../../services/sport.service';

const dateFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

type HistoryState = { sessions: WorkoutSession[]; error: string | null } | null;

/** Journal des séances (spec 002, R21) : les 20 plus récentes, puis « Afficher plus ». */
@Component({
  selector: 'app-session-history',
  templateUrl: './session-history.component.html',
  styleUrl: './session-history.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SessionHistoryComponent {
  private readonly sessionService = inject(SessionService);
  private readonly router = inject(Router);

  readonly count = signal(SESSIONS_PAGE_SIZE);

  /** Une séance de plus que demandé, pour savoir s'il en reste. */
  private readonly state = toSignal<HistoryState, HistoryState>(
    toObservable(this.count).pipe(
      switchMap(count =>
        this.sessionService.sessions$(count + 1).pipe(
          map(sessions => ({ sessions, error: null })),
          catchError((err: unknown) => of({ sessions: [], error: sportErrorMessage(err) }))
        )
      )
    ),
    { initialValue: null }
  );

  readonly loading = computed(() => this.state() === null);
  readonly error = computed(() => this.state()?.error ?? null);
  readonly hasMore = computed(() => (this.state()?.sessions.length ?? 0) > this.count());
  readonly rows = computed(() =>
    (this.state()?.sessions ?? []).slice(0, this.count()).map(session => {
      const done = doneItems(session);
      return {
        id: session.id ?? '',
        date: dateFormat.format(new Date(session.startedAt)),
        duration: formatDuration(session.durationSec),
        count: `${done.length} / ${session.items.length} exercices`,
        zones: zonesWorked(done).primary.map(zoneLabel).join(', ')
      };
    })
  );

  showMore(): void {
    this.count.update(count => count + SESSIONS_PAGE_SIZE);
  }

  open(id: string): void {
    this.router.navigate(['/sport/seances', id]);
  }

  back(): void {
    this.router.navigate(['/sport']);
  }
}
