import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { toggleSelection, zonesWorked } from '../../../domain/session-logic';
import {
  filterExercises,
  formatPerformance,
  groupExercises,
  moveItem,
  typeLabel,
  zoneLabel
} from '../../../domain/sport-logic';
import { EXERCISE_TYPES, Exercise, ExerciseType } from '../../../models/sport.models';
import { ActiveSessionStore } from '../../../services/active-session.store';
import { SportService } from '../../../services/sport.service';

/** Préparation de la séance (spec 002, R1–R3) : sélection, puis ordre, puis lancement. */
@Component({
  selector: 'app-session-prepare',
  imports: [CdkDropList, CdkDrag, CdkDragHandle],
  templateUrl: './session-prepare.component.html',
  styleUrl: './session-prepare.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SessionPrepareComponent {
  private readonly sportService = inject(SportService);
  private readonly store = inject(ActiveSessionStore);
  private readonly router = inject(Router);

  readonly types = EXERCISE_TYPES;
  readonly exercises = toSignal(this.sportService.exercises$, { initialValue: null });
  readonly loadError = this.sportService.loadError;

  readonly step = signal<'select' | 'order'>('select');
  /** Ids sélectionnés, dans l'ordre de la séance (R3). */
  readonly selected = signal<string[]>([]);
  readonly search = signal('');
  readonly filterType = signal<ExerciseType | 'all'>('all');

  readonly groups = computed(() =>
    groupExercises(
      filterExercises(this.exercises() ?? [], { search: this.search(), type: this.filterType(), zone: 'all' }),
      'zone'
    )
  );

  /** Exercices sélectionnés, dans l'ordre (ceux supprimés entre-temps sont ignorés). */
  readonly ordered = computed(() => {
    const byId = new Map((this.exercises() ?? []).map(ex => [ex.id, ex]));
    return this.selected()
      .map(id => byId.get(id))
      .filter((ex): ex is Exercise => ex !== undefined);
  });

  readonly zones = computed(() =>
    zonesWorked(this.ordered()).byRegion.map(region => ({
      label: region.label,
      primary: region.primary.map(zoneLabel),
      secondary: region.secondary.map(zoneLabel)
    }))
  );

  readonly typeLabel = typeLabel;

  position(id: string | undefined): number {
    return id ? this.selected().indexOf(id) + 1 : 0;
  }

  summary(exercise: Exercise): string {
    return formatPerformance(exercise.type, exercise.performance);
  }

  toggle(exercise: Exercise): void {
    if (exercise.id) {
      this.selected.update(ids => toggleSelection(ids, exercise.id!));
    }
  }

  setFilterType(value: string): void {
    this.filterType.set(EXERCISE_TYPES.find(t => t.value === value)?.value ?? 'all');
  }

  goToOrder(): void {
    // On ne garde que les exercices encore existants.
    this.selected.set(this.ordered().map(ex => ex.id!));
    if (this.selected().length) {
      this.step.set('order');
      window.scrollTo({ top: 0 });
    }
  }

  move(index: number, direction: -1 | 1): void {
    this.selected.update(ids => moveItem(ids, index, index + direction));
  }

  drop(event: CdkDragDrop<Exercise[]>): void {
    this.selected.update(ids => moveItem(ids, event.previousIndex, event.currentIndex));
  }

  remove(index: number): void {
    this.selected.update(ids => ids.filter((_, i) => i !== index));
    if (this.selected().length === 0) {
      this.step.set('select');
    }
  }

  launch(): void {
    const exercises = this.ordered();
    if (!exercises.length) {
      return;
    }
    this.store.start(exercises);
    this.router.navigate(['/sport/seance']);
  }

  cancel(): void {
    this.router.navigate(['/sport']);
  }
}
