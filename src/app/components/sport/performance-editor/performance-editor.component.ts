import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { FieldTree, FormField, ReadonlyFieldTree, form, validateTree } from '@angular/forms/signals';
import {
  ExerciseFormModel,
  FormIssue,
  emptyCardioStep,
  exerciseFromForm,
  formatCardioTotals,
  formatKg,
  formatLoad,
  formatSetsReps,
  loadAllowsDecimals,
  moveStep,
  parseDecimal,
  validateExercise
} from '../../../domain/sport-logic';

function issueField(root: ReadonlyFieldTree<ExerciseFormModel>, issue: FormIssue): ReadonlyFieldTree<unknown> {
  if (issue.field === 'cardioSteps' && issue.stepIndex !== undefined && issue.stepField) {
    const step = root.cardioSteps[issue.stepIndex];
    return step ? step[issue.stepField] : root.cardioSteps;
  }
  return root[issue.field];
}

/**
 * Saisie de la performance pendant la séance (spec 002, R7, plan D9) : charge, séries, répétitions ou
 * étapes cardio. Même validation que le formulaire d'exercice ; « par côté » et barre en lecture seule.
 */
@Component({
  selector: 'app-performance-editor',
  imports: [FormField],
  templateUrl: './performance-editor.component.html',
  styleUrl: './performance-editor.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PerformanceEditorComponent {
  readonly draft = model.required<ExerciseFormModel>();
  /** Affiche toutes les erreurs (après une tentative de passer à l'exercice suivant). */
  readonly showErrors = input(false);

  readonly perfForm: FieldTree<ExerciseFormModel> = form(this.draft, path => {
    validateTree(path, ctx =>
      validateExercise(ctx.value()).map(issue => ({
        kind: 'sport',
        message: issue.message,
        fieldTree: issueField(ctx.fieldTree, issue)
      }))
    );
  });

  readonly isCardio = computed(() => this.draft().type === 'cardio');
  readonly hasLoad = computed(() => this.draft().type !== 'poids-du-corps' || this.draft().loadMin.trim() !== '');
  readonly loadInputMode = computed(() =>
    loadAllowsDecimals(this.draft().type, this.draft().perSide) ? 'decimal' : 'numeric'
  );
  readonly barWeight = computed(() => {
    const bar = parseDecimal(this.draft().barWeight);
    return bar !== null ? formatKg(bar) : null;
  });

  /** Aperçu de la performance saisie, quand elle est valide (total recalculé en direct). */
  readonly preview = computed(() => {
    const draft = this.draft();
    if (validateExercise(draft).length) {
      return null;
    }
    const perf = exerciseFromForm(draft).performance;
    if (draft.type === 'cardio') {
      return formatCardioTotals(perf.cardioSteps ?? []);
    }
    return [formatLoad(perf), formatSetsReps(perf)].filter(part => part !== null).join(' · ') || null;
  });

  errorsOf(field: ReadonlyFieldTree<unknown>): string[] {
    const state = field();
    if (!state.touched() && !this.showErrors()) {
      return [];
    }
    return state.errors().map(error => error.message ?? 'Valeur invalide.');
  }

  addStep(): void {
    this.draft.update(current => ({ ...current, cardioSteps: [...current.cardioSteps, emptyCardioStep()] }));
  }

  removeStep(index: number): void {
    this.draft.update(current => ({ ...current, cardioSteps: current.cardioSteps.filter((_, i) => i !== index) }));
  }

  moveStep(index: number, direction: -1 | 1): void {
    this.draft.update(current => ({ ...current, cardioSteps: moveStep(current.cardioSteps, index, direction) }));
  }
}
