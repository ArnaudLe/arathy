import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { DateCalculation, DateEvent } from '../../models/models';
import { DateService } from '../../services/date.service';

@Component({
  selector: 'app-date-calculator',
  imports: [FormsModule],
  templateUrl: './date-calculator.component.html',
  styleUrl: './date-calculator.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DateCalculatorComponent {
  private dateService = inject(DateService);

  readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  readonly events = toSignal(this.dateService.getEvents(), {
    initialValue: [] as DateEvent[]
  });

  readonly showAddForm = signal(false);
  readonly editingEvent = signal<DateEvent | null>(null);

  formData: Omit<DateEvent, 'id'> = {
    title: '',
    period1Start: '',
    period1End: '',
    period2Start: '',
    useTwoPeriods: false
  };

  openAddForm(): void {
    this.showAddForm.set(true);
    this.editingEvent.set(null);
    this.resetForm();
    this.focusTitleInput();
  }

  openEditForm(event: DateEvent): void {
    this.showAddForm.set(true);
    this.editingEvent.set(event);
    this.formData = {
      title: event.title,
      period1Start: event.period1Start,
      period1End: event.period1End || '',
      period2Start: event.period2Start || '',
      useTwoPeriods: event.useTwoPeriods
    };
    this.focusTitleInput();
  }

  closeForm(): void {
    this.showAddForm.set(false);
    this.editingEvent.set(null);
    this.resetForm();
  }

  resetForm(): void {
    this.formData = {
      title: '',
      period1Start: '',
      period1End: '',
      period2Start: '',
      useTwoPeriods: false
    };
  }

  onToggleChange(): void {
    if (!this.formData.useTwoPeriods) {
      this.formData.period1End = '';
      this.formData.period2Start = '';
    }
  }

  async saveEvent(): Promise<void> {
    if (!this.formData.title.trim() || !this.formData.period1Start) {
      alert('Veuillez remplir tous les champs obligatoires');
      return;
    }

    if (
      this.formData.useTwoPeriods &&
      (!this.formData.period1End || !this.formData.period2Start)
    ) {
      alert('Veuillez remplir les dates des 2 périodes');
      return;
    }

    try {
      const eventData: Omit<DateEvent, 'id'> = {
        title: this.formData.title.trim(),
        period1Start: this.formData.period1Start,
        useTwoPeriods: this.formData.useTwoPeriods,
        ...(this.formData.useTwoPeriods && this.formData.period1End
          ? { period1End: this.formData.period1End }
          : {}),
        ...(this.formData.useTwoPeriods && this.formData.period2Start
          ? { period2Start: this.formData.period2Start }
          : {})
      };

      const current = this.editingEvent();
      if (current?.id) {
        await this.dateService.updateEvent(current.id, eventData);
      } else {
        await this.dateService.addEvent(eventData);
      }
      this.closeForm();
    } catch (error: unknown) {
      console.error('Erreur lors de la sauvegarde:', error);
      alert('Erreur lors de la sauvegarde');
    }
  }

  async deleteEvent(event: DateEvent): Promise<void> {
    if (!event.id) return;

    if (confirm(`Êtes-vous sûr de vouloir supprimer "${event.title}" ?`)) {
      try {
        await this.dateService.deleteEvent(event.id);
      } catch (error: unknown) {
        console.error('Erreur lors de la suppression:', error);
        alert('Erreur lors de la suppression');
      }
    }
  }

  calculateDate(event: DateEvent): DateCalculation {
    if (event.useTwoPeriods && event.period1End) {
      return this.dateService.calculateTotalPeriods(
        event.period1Start,
        event.period1End,
        event.period2Start
      );
    }
    return this.dateService.calculateDifference(event.period1Start);
  }

  getEventColor(index: number): string {
    const colors = [
      'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
      'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
      'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
      'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
      'linear-gradient(135deg, #30cfd0 0%, #330867 100%)'
    ];
    return colors[index % colors.length];
  }

  formatDate(dateString: string): string {
    const date = this.dateService.parseLocalDate(dateString);
    return date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  getTodayDate(): string {
    return this.dateService.formatLocalDate(new Date());
  }

  getNextAnniversary(
    event: DateEvent
  ): { date: Date; daysUntil: number; text: string } | null {
    return this.dateService.getNextAnniversary(event);
  }

  private focusTitleInput(): void {
    setTimeout(() => {
      this.titleInput()?.nativeElement.focus();
    }, 100);
  }
}
