import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import {
  ExerciseData,
  filterExercises,
  groupExercises,
  loadGroupBy,
  saveGroupBy
} from '../../domain/sport-logic';
import {
  BODY_REGIONS,
  EXERCISE_TYPES,
  Exercise,
  ExerciseType,
  GroupBy,
  MUSCLE_ZONES,
  MuscleZone
} from '../../models/sport.models';
import { ActiveSessionStore } from '../../services/active-session.store';
import { SportService } from '../../services/sport.service';
import { ExerciseCardComponent } from './exercise-card/exercise-card.component';
import { ExerciseFormComponent } from './exercise-form/exercise-form.component';

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

@Component({
  selector: 'app-sport',
  imports: [ExerciseCardComponent, ExerciseFormComponent],
  templateUrl: './sport.component.html',
  styleUrl: './sport.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SportComponent {
  private readonly sportService = inject(SportService);
  private readonly storage = browserStorage();
  private readonly router = inject(Router);
  private readonly sessionStore = inject(ActiveSessionStore);

  /** Séance en cours (spec 002, R4) : bandeau « Reprendre / Abandonner ». */
  readonly activeSession = this.sessionStore.session;
  readonly activeSessionLabel = computed(() => {
    const session = this.activeSession();
    if (!session) return null;
    if (session.phase === 'recap') {
      return session.savingId ? '⏳ Séance en attente d’enregistrement' : '🏁 Récapitulatif à enregistrer';
    }
    return `🏋️ Séance en cours : exercice ${session.currentIndex + 1} / ${session.items.length}`;
  });

  readonly types = EXERCISE_TYPES;
  readonly regions = BODY_REGIONS.map(region => ({
    ...region,
    zones: MUSCLE_ZONES.filter(zone => zone.region === region.value)
  }));

  readonly exercises = toSignal(this.sportService.exercises$, { initialValue: null });
  readonly loadError = this.sportService.loadError;

  readonly search = signal('');
  readonly filterType = signal<ExerciseType | 'all'>('all');
  readonly filterZone = signal<MuscleZone | 'all'>('all');
  readonly groupBy = signal<GroupBy>(loadGroupBy(this.storage));

  /** `null` : formulaire fermé ; `'new'` : création ; sinon exercice en cours de modification. */
  readonly editing = signal<Exercise | 'new' | null>(null);
  readonly saving = signal(false);
  readonly actionError = signal<string | null>(null);

  readonly loading = computed(() => this.exercises() === null && !this.loadError());
  readonly total = computed(() => this.exercises()?.length ?? 0);
  readonly hasFilters = computed(
    () => this.search().trim() !== '' || this.filterType() !== 'all' || this.filterZone() !== 'all'
  );

  readonly groups = computed(() =>
    groupExercises(
      filterExercises(this.exercises() ?? [], {
        search: this.search(),
        type: this.filterType(),
        zone: this.filterZone()
      }),
      this.groupBy()
    )
  );

  readonly editedExercise = computed(() => {
    const editing = this.editing();
    return editing === 'new' ? null : editing;
  });

  goTo(path: string): void {
    this.router.navigate([path]);
  }

  abandonSession(): void {
    if (confirm('Abandonner la séance en cours ? Les charges déjà enregistrées sont conservées.')) {
      this.sessionStore.discard();
    }
  }

  setGroupBy(value: GroupBy): void {
    this.groupBy.set(value);
    saveGroupBy(this.storage, value);
  }

  setFilterType(value: string): void {
    this.filterType.set(EXERCISE_TYPES.find(t => t.value === value)?.value ?? 'all');
  }

  setFilterZone(value: string): void {
    this.filterZone.set(MUSCLE_ZONES.find(z => z.value === value)?.value ?? 'all');
  }

  resetFilters(): void {
    this.search.set('');
    this.filterType.set('all');
    this.filterZone.set('all');
  }

  openNew(): void {
    this.actionError.set(null);
    this.editing.set('new');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openEdit(exercise: Exercise): void {
    this.actionError.set(null);
    this.editing.set(exercise);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  closeForm(): void {
    this.editing.set(null);
  }

  async save(data: ExerciseData): Promise<void> {
    const editing = this.editing();
    this.saving.set(true);
    this.actionError.set(null);
    try {
      if (editing && editing !== 'new') {
        await this.sportService.updateExercise(editing, data);
      } else {
        await this.sportService.addExercise(data);
      }
      this.editing.set(null);
    } catch (err: unknown) {
      this.actionError.set(err instanceof Error ? err.message : 'Enregistrement impossible.');
    } finally {
      this.saving.set(false);
    }
  }

  async remove(exercise: Exercise): Promise<void> {
    const editing = this.editing();
    if (editing !== null && editing !== 'new' && editing.id === exercise.id) {
      // Sinon, enregistrer le formulaire recréerait l'exercice supprimé.
      this.editing.set(null);
    }
    await this.run(() => this.sportService.deleteExercise(exercise));
  }

  async removeHistory(event: { exercise: Exercise; date: string }): Promise<void> {
    await this.run(() => this.sportService.deleteHistoryEntry(event.exercise, event.date));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.actionError.set(null);
    try {
      await action();
    } catch (err: unknown) {
      this.actionError.set(err instanceof Error ? err.message : 'Action impossible.');
    }
  }
}
