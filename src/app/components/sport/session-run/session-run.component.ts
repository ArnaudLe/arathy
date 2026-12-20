import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SESSION_NOTE_MAX_LENGTH, buildWorkoutSession } from '../../../domain/session-logic';
import { ExerciseFormModel, formatPerformance, typeLabel } from '../../../domain/sport-logic';
import { ActiveSessionStore } from '../../../services/active-session.store';
import { PerformanceEditorComponent } from '../performance-editor/performance-editor.component';
import { RestTimerComponent } from '../rest-timer/rest-timer.component';
import { SessionSummaryComponent } from '../session-summary/session-summary.component';

/** Séance en cours (spec 002, R4–R13, R18–R20) : écran d'exercice, puis récapitulatif. */
@Component({
  selector: 'app-session-run',
  imports: [PerformanceEditorComponent, RestTimerComponent, SessionSummaryComponent],
  templateUrl: './session-run.component.html',
  styleUrl: './session-run.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SessionRunComponent {
  readonly store = inject(ActiveSessionStore);
  private readonly router = inject(Router);

  readonly noteMaxLength = SESSION_NOTE_MAX_LENGTH;
  readonly session = this.store.session;
  readonly item = this.store.current;

  /** Messages bloquant le passage à l'exercice suivant (CA9). */
  readonly issues = signal<string[]>([]);

  readonly position = computed(() => {
    const session = this.session();
    return session ? `${session.currentIndex + 1} / ${session.items.length}` : '';
  });
  readonly isLast = computed(() => {
    const session = this.session();
    return !!session && session.currentIndex === session.items.length - 1;
  });
  readonly nextName = computed(() => {
    const session = this.session();
    return session?.items[session.currentIndex + 1]?.snapshot.name ?? null;
  });
  /** Exercice supprimé depuis le lancement : il ne peut qu'être passé. */
  readonly deleted = computed(() => {
    const item = this.item();
    const exercises = this.store.exercises();
    return !!item && exercises.length > 0 && !exercises.some(ex => ex.id === item.exerciseId);
  });
  readonly reference = computed(() => {
    const item = this.item();
    return item ? formatPerformance(item.snapshot.type, item.snapshot.performance) : '';
  });
  readonly typeName = computed(() => {
    const item = this.item();
    return item ? typeLabel(item.snapshot.type) : '';
  });
  readonly recap = computed(() => {
    const session = this.session();
    return session?.phase === 'recap' ? buildWorkoutSession(session, session.endedAt ?? new Date().toISOString()) : null;
  });
  readonly saving = computed(() => !!this.session()?.savingId);

  constructor() {
    // Séance enregistrée, abandonnée ou effacée (déconnexion) : retour à l'accueil Sport.
    effect(() => {
      if (this.session() === null) {
        this.router.navigate(['/sport']);
      }
    });
  }

  updateDraft(draft: ExerciseFormModel): void {
    this.store.updateDraft(draft);
  }

  next(): void {
    const issues = this.store.next();
    this.issues.set(issues?.map(issue => issue.message) ?? []);
    if (!issues) {
      window.scrollTo({ top: 0 });
    }
  }

  skip(): void {
    this.issues.set([]);
    this.store.skip();
    window.scrollTo({ top: 0 });
  }

  previous(): void {
    this.issues.set([]);
    this.store.previous();
    window.scrollTo({ top: 0 });
  }

  finishEarly(): void {
    if (confirm('Terminer la séance maintenant ? Les exercices restants seront marqués « non faits ».')) {
      this.issues.set([]);
      this.store.finishEarly();
    }
  }

  abandon(): void {
    if (confirm('Abandonner la séance ? Les charges déjà enregistrées sont conservées.')) {
      this.store.discard();
    }
  }

  save(): void {
    this.store.save();
    this.router.navigate(['/sport']);
  }

  discard(): void {
    if (confirm('Ne pas enregistrer cette séance dans le journal ? Les charges modifiées restent enregistrées.')) {
      this.store.discard();
    }
  }
}
