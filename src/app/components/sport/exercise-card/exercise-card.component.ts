import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import {
  formatCardioStep,
  formatCardioTotals,
  formatPerformance,
  formatSetsReps,
  loadParts,
  typeLabel,
  zoneLabel
} from '../../../domain/sport-logic';
import { Exercise, ExerciseType, GroupBy } from '../../../models/sport.models';
import { DateService } from '../../../services/date.service';

/** Couleur du badge selon le type d'exercice. */
const TYPE_BADGE_CLASS: Record<ExerciseType, string> = {
  guidee: 'badge-guidee',
  libre: 'badge-libre',
  'poids-du-corps': 'badge-poids-du-corps',
  cardio: 'badge-cardio'
};

const historyDateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

@Component({
  selector: 'app-exercise-card',
  templateUrl: './exercise-card.component.html',
  styleUrl: './exercise-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExerciseCardComponent {
  private readonly dateService = inject(DateService);

  readonly exercise = input.required<Exercise>();
  readonly groupBy = input<GroupBy>('zone');
  readonly edit = output<Exercise>();
  readonly remove = output<Exercise>();
  readonly removeHistory = output<{ exercise: Exercise; date: string }>();

  readonly showHistory = signal(false);
  readonly showNotes = signal(false);

  /** R10 : badge de type en mode « par zone », zone principale en mode « par type ». */
  readonly badge = computed(() => {
    const ex = this.exercise();
    if (this.groupBy() === 'zone') {
      return typeLabel(ex.type);
    }
    return ex.primaryZone ? zoneLabel(ex.primaryZone) : null;
  });

  /** Couleur du type en mode « par zone » ; badge neutre pour la zone en mode « par type ». */
  readonly badgeClass = computed(() =>
    this.groupBy() === 'zone' ? TYPE_BADGE_CLASS[this.exercise().type] : 'badge-zone'
  );

  readonly load = computed(() => loadParts(this.exercise().performance));
  readonly setsReps = computed(() => formatSetsReps(this.exercise().performance));
  readonly cardioSteps = computed(() => (this.exercise().performance.cardioSteps ?? []).map(formatCardioStep));
  readonly cardioTotals = computed(() => {
    const steps = this.exercise().performance.cardioSteps ?? [];
    return steps.length ? formatCardioTotals(steps) : null;
  });
  readonly secondaryZones = computed(() => this.exercise().secondaryZones.map(zoneLabel));

  readonly history = computed(() =>
    this.exercise().history.map(entry => ({
      date: entry.date,
      label: historyDateFormat.format(this.dateService.parseLocalDate(entry.date)),
      performance: formatPerformance(this.exercise().type, entry.performance)
    }))
  );

  toggleHistory(): void {
    this.showHistory.update(open => !open);
  }

  toggleNotes(): void {
    this.showNotes.update(open => !open);
  }

  confirmRemove(): void {
    if (confirm(`Supprimer « ${this.exercise().name} » et tout son historique ?`)) {
      this.remove.emit(this.exercise());
    }
  }

  confirmRemoveHistory(date: string, label: string): void {
    if (confirm(`Supprimer l’entrée du ${label} de l’historique ?`)) {
      this.removeHistory.emit({ exercise: this.exercise(), date });
    }
  }
}
