import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  doneItems,
  formatDuration,
  progression,
  progressionSymbol,
  zonesWorked
} from '../../../domain/session-logic';
import { formatPerformance, zoneLabel } from '../../../domain/sport-logic';
import { WorkoutItemStatus, WorkoutSession } from '../../../models/session.models';

const STATUS_LABELS: Record<WorkoutItemStatus, string> = {
  done: 'Fait',
  skipped: 'Passé',
  'not-done': 'Non fait'
};

const dateFormat = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** Affichage d'un récapitulatif de séance (spec 002, R19), en fin de séance comme dans le journal. */
@Component({
  selector: 'app-session-summary',
  templateUrl: './session-summary.component.html',
  styleUrl: './session-summary.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SessionSummaryComponent {
  readonly session = input.required<WorkoutSession>();

  readonly date = computed(() => dateFormat.format(new Date(this.session().startedAt)));
  readonly startTime = computed(() => timeFormat.format(new Date(this.session().startedAt)));
  readonly duration = computed(() => formatDuration(this.session().durationSec));
  readonly doneCount = computed(() => doneItems(this.session()).length);

  readonly items = computed(() =>
    this.session().items.map(item => {
      const trend = item.after ? progression(item.type, item.before, item.after) : null;
      return {
        key: item.exerciseId,
        name: item.name,
        status: item.status,
        statusLabel: STATUS_LABELS[item.status],
        before: formatPerformance(item.type, item.before),
        after: item.after ? formatPerformance(item.type, item.after) : null,
        trend,
        symbol: trend ? progressionSymbol(trend) : ''
      };
    })
  );

  readonly zones = computed(() =>
    zonesWorked(doneItems(this.session())).byRegion.map(region => ({
      label: region.label,
      primary: region.primary.map(zoneLabel),
      secondary: region.secondary.map(zoneLabel)
    }))
  );
}
