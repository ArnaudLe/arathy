import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startTimer } from '../../../domain/session-logic';
import { TimerState } from '../../../models/session.models';
import { RestTimerComponent } from './rest-timer.component';

describe('RestTimerComponent', () => {
  let fixture: ComponentFixture<RestTimerComponent>;
  let host: HTMLElement;
  let vibrate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers({ now: 1_000_000 });
    vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true, writable: true });
    fixture = TestBed.createComponent(RestTimerComponent);
    host = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  function setTimer(timer: TimerState): void {
    fixture.componentRef.setInput('timer', timer);
    fixture.detectChanges();
  }

  const text = (): string => host.textContent?.replace(/\s+/g, ' ') ?? '';

  it('affiche la durée et le bouton « Chronomètre » au repos (CA4)', () => {
    setTimer({ durationSec: 60 });
    expect(text()).toContain('1:00');
    expect(text()).toContain('Chronomètre');
  });

  it('décompte, puis vibre une seule fois à la fin, sans son (CA6)', () => {
    setTimer(startTimer({ durationSec: 60 }, Date.now()));
    expect(host.querySelector('.countdown')?.textContent).toContain('1:00');

    vi.advanceTimersByTime(30_000);
    fixture.detectChanges();
    expect(host.querySelector('.countdown')?.textContent).toContain('0:30');

    vi.advanceTimersByTime(31_000);
    fixture.detectChanges();
    expect(text()).toContain('C’est reparti');
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith([200, 100, 200, 100, 200]);

    vi.advanceTimersByTime(5_000);
    fixture.detectChanges();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('ne vibre pas en retard au retour dans l’application (plan D6)', () => {
    setTimer(startTimer({ durationSec: 60 }, Date.now()));
    // Le chronomètre est fini depuis longtemps quand l'utilisateur revient.
    vi.setSystemTime(Date.now() + 120_000);
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(250);
    fixture.detectChanges();
    expect(text()).toContain('C’est reparti');
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('émet les actions de réglage et de contrôle', () => {
    const events: string[] = [];
    fixture.componentInstance.restChanged.subscribe(direction => events.push(`rest${direction}`));
    fixture.componentInstance.started.subscribe(() => events.push('start'));
    setTimer({ durationSec: 60 });
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('button')];
    buttons.find(b => b.textContent?.includes('+'))?.click();
    buttons.find(b => b.textContent?.includes('Chronomètre'))?.click();
    expect(events).toEqual(['rest1', 'start']);
  });
});
