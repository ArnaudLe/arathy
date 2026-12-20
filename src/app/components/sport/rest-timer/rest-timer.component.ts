import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked
} from '@angular/core';
import {
  MAX_REST_SECONDS,
  MIN_REST_SECONDS,
  TimerStatus,
  formatTimer,
  remainingMs,
  timerStatus
} from '../../../domain/session-logic';
import { TimerState } from '../../../models/session.models';

const TICK_MS = 250;
/** Quelques vibrations, sans son (spec 002, R17). */
const END_VIBRATION = [200, 100, 200, 100, 200];

/**
 * Chronomètre de récupération (spec 002, R14–R17, plan D6). Présentation seulement : l'état est
 * porté par la séance (`TimerState`), le temps restant est recalculé à partir des horodatages.
 */
@Component({
  selector: 'app-rest-timer',
  templateUrl: './rest-timer.component.html',
  styleUrl: './rest-timer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RestTimerComponent {
  readonly timer = input.required<TimerState>();

  readonly started = output<void>();
  readonly paused = output<void>();
  readonly resumed = output<void>();
  readonly extended = output<void>();
  readonly stopped = output<void>();
  readonly restChanged = output<-1 | 1>();

  readonly minRest = MIN_REST_SECONDS;
  readonly maxRest = MAX_REST_SECONDS;

  private readonly now = signal(Date.now());
  readonly status = computed(() => timerStatus(this.timer(), this.now()));
  readonly remaining = computed(() => formatTimer(remainingMs(this.timer(), this.now())));
  readonly duration = computed(() => formatTimer(this.timer().durationSec * 1000));
  private readonly running = computed(() => this.status() === 'running');

  private lastStatus: TimerStatus = 'idle';

  constructor() {
    const destroyRef = inject(DestroyRef);

    // Rafraîchissement seulement quand le compte à rebours tourne.
    effect(onCleanup => {
      if (!this.running()) {
        return;
      }
      const handle = setInterval(() => this.refresh(true), TICK_MS);
      onCleanup(() => clearInterval(handle));
    });

    // Une nouvelle valeur du chronomètre (démarrage, arrêt…) n'est pas une fin de récupération.
    effect(() => {
      this.timer();
      untracked(() => this.refresh(false));
    });

    // Retour dans l'application : temps recalculé, sans vibration en retard (plan D6).
    const onVisibility = (): void => this.refresh(false);
    document.addEventListener('visibilitychange', onVisibility);
    destroyRef.onDestroy(() => document.removeEventListener('visibilitychange', onVisibility));
  }

  private refresh(allowAlert: boolean): void {
    this.now.set(Date.now());
    const status = this.status();
    if (allowAlert && this.lastStatus === 'running' && status === 'finished' && document.visibilityState === 'visible') {
      this.vibrate();
    }
    this.lastStatus = status;
  }

  private vibrate(): void {
    // API absente sur iPhone (Safari) : seule l'alerte visuelle s'affiche.
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(END_VIBRATION);
    }
  }
}
