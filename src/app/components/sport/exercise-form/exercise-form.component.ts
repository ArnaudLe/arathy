import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  input,
  linkedSignal,
  output,
  signal,
  viewChild
} from '@angular/core';
import { FieldTree, FormField, ReadonlyFieldTree, form, validateTree } from '@angular/forms/signals';
import {
  ExerciseData,
  ExerciseFormModel,
  FormIssue,
  draftFromCatalog,
  defaultPerSide,
  emptyCardioStep,
  emptyExerciseForm,
  exerciseFromForm,
  formFromExercise,
  formatCardioTotals,
  loadAllowsDecimals,
  moveStep,
  parseDecimal,
  searchCatalog,
  validateExercise
} from '../../../domain/sport-logic';
import {
  BODY_REGIONS,
  CardioStep,
  CatalogEntry,
  EXERCISE_TYPES,
  Exercise,
  ExerciseType,
  MUSCLE_ZONES,
  MuscleZone
} from '../../../models/sport.models';

/** Associe une erreur métier au champ du formulaire concerné (affichage sous le champ). */
function issueField(root: ReadonlyFieldTree<ExerciseFormModel>, issue: FormIssue): ReadonlyFieldTree<unknown> {
  if (issue.field === 'cardioSteps' && issue.stepIndex !== undefined && issue.stepField) {
    const step = root.cardioSteps[issue.stepIndex];
    return step ? step[issue.stepField] : root.cardioSteps;
  }
  return root[issue.field];
}

@Component({
  selector: 'app-exercise-form',
  imports: [FormField],
  templateUrl: './exercise-form.component.html',
  styleUrl: './exercise-form.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExerciseFormComponent {
  /** Exercice à modifier ; `null` pour une création. */
  readonly exercise = input<Exercise | null>(null);
  readonly saving = input(false);
  readonly saved = output<ExerciseData>();
  readonly cancelled = output<void>();

  readonly types = EXERCISE_TYPES;
  readonly regions = BODY_REGIONS.map(region => ({
    ...region,
    zones: MUSCLE_ZONES.filter(zone => zone.region === region.value)
  }));

  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  readonly model = linkedSignal<ExerciseFormModel>(() => {
    const exercise = this.exercise();
    return exercise ? formFromExercise(exercise) : emptyExerciseForm();
  });

  readonly exerciseForm: FieldTree<ExerciseFormModel> = form(this.model, path => {
    validateTree(path, ctx =>
      validateExercise(ctx.value()).map(issue => ({
        kind: 'sport',
        message: issue.message,
        fieldTree: issueField(ctx.fieldTree, issue)
      }))
    );
  });

  readonly submitted = signal(false);
  private readonly nameFocused = signal(false);

  readonly isCardio = computed(() => this.model().type === 'cardio');
  readonly hasBar = computed(() => parseDecimal(this.model().barWeight) !== null);
  readonly perSideChecked = computed(() => this.model().perSide || this.hasBar());
  readonly loadInputMode = computed(() =>
    loadAllowsDecimals(this.model().type, this.perSideChecked()) ? 'decimal' : 'numeric'
  );
  readonly loadRequired = computed(() => ['guidee', 'libre'].includes(this.model().type));

  readonly suggestions = computed(() => {
    const name = this.model().name;
    const matches = this.nameFocused() ? searchCatalog(name) : [];
    // Inutile de proposer l'exercice déjà choisi.
    return matches.length === 1 && matches[0].name === name ? [] : matches;
  });

  /** Totaux des étapes déjà valides, affichés sous l'éditeur d'étapes. */
  readonly cardioSummary = computed(() => {
    const steps: CardioStep[] = [];
    for (const step of this.model().cardioSteps) {
      const durationMin = parseDecimal(step.durationMin);
      const speedKmh = parseDecimal(step.speedKmh);
      if (durationMin === null || speedKmh === null) {
        return null;
      }
      steps.push({ durationMin, speedKmh, inclinePct: parseDecimal(step.inclinePct) ?? 0 });
    }
    return steps.length ? formatCardioTotals(steps) : null;
  });

  constructor() {
    afterNextRender(() => this.nameInput()?.nativeElement.focus());
  }

  /** Erreurs d'un champ, affichées une fois le champ touché ou après une tentative d'envoi. */
  errorsOf(field: ReadonlyFieldTree<unknown>): string[] {
    const state = field();
    if (!state.touched() && !this.submitted()) {
      return [];
    }
    return state.errors().map(error => error.message ?? 'Valeur invalide.');
  }

  onNameFocus(focused: boolean): void {
    this.nameFocused.set(focused);
  }

  pickSuggestion(entry: CatalogEntry): void {
    this.model.update(current => draftFromCatalog(entry, current));
    this.nameFocused.set(false);
  }

  setType(value: string): void {
    const type: ExerciseType = EXERCISE_TYPES.find(t => t.value === value)?.value ?? 'guidee';
    this.model.update(current => ({
      ...current,
      type,
      perSide: defaultPerSide(type),
      barWeight: type === 'libre' ? current.barWeight : '',
      cardioSteps: type === 'cardio' && current.cardioSteps.length === 0 ? [emptyCardioStep()] : current.cardioSteps
    }));
  }

  setPrimaryZone(value: string): void {
    const zone = MUSCLE_ZONES.find(z => z.value === value)?.value;
    this.model.update(current => ({
      ...current,
      primaryZone: zone ?? '',
      // R2 : la zone principale ne peut pas être aussi secondaire.
      secondaryZones: current.secondaryZones.filter(z => z !== zone)
    }));
  }

  toggleSecondaryZone(zone: MuscleZone, checked: boolean): void {
    this.model.update(current => ({
      ...current,
      secondaryZones: checked
        ? [...current.secondaryZones.filter(z => z !== zone), zone]
        : current.secondaryZones.filter(z => z !== zone)
    }));
  }

  setPerSide(checked: boolean): void {
    this.model.update(current => ({ ...current, perSide: checked }));
  }

  addStep(): void {
    this.model.update(current => ({ ...current, cardioSteps: [...current.cardioSteps, emptyCardioStep()] }));
  }

  removeStep(index: number): void {
    this.model.update(current => ({
      ...current,
      cardioSteps: current.cardioSteps.filter((_, i) => i !== index)
    }));
  }

  moveStep(index: number, direction: -1 | 1): void {
    this.model.update(current => ({ ...current, cardioSteps: moveStep(current.cardioSteps, index, direction) }));
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
    this.exerciseForm().markAsTouched();
    if (this.exerciseForm().invalid() || this.saving()) {
      return;
    }
    this.saved.emit(exerciseFromForm(this.model()));
  }
}
