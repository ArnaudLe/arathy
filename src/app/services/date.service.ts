import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  addDoc,
  collection,
  collectionData,
  deleteDoc,
  doc,
  orderBy,
  query,
  updateDoc
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { DateCalculation, DateEvent } from '../models/models';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

@Injectable({
  providedIn: 'root'
})
export class DateService {
  private firestore = inject(Firestore);
  private eventsCollection = collection(this.firestore, 'date-events');

  getEvents(): Observable<DateEvent[]> {
    const q = query(this.eventsCollection, orderBy('createdAt', 'desc'));
    return collectionData(q, { idField: 'id' }) as Observable<DateEvent[]>;
  }

  async addEvent(event: Omit<DateEvent, 'id'>): Promise<void> {
    const newEvent = {
      ...event,
      createdAt: new Date().toISOString()
    };
    await addDoc(this.eventsCollection, newEvent);
  }

  async updateEvent(id: string, event: Partial<DateEvent>): Promise<void> {
    const eventDoc = doc(this.firestore, 'date-events', id);
    await updateDoc(eventDoc, event);
  }

  async deleteEvent(id: string): Promise<void> {
    const eventDoc = doc(this.firestore, 'date-events', id);
    await deleteDoc(eventDoc);
  }

  /**
   * Parse une date ISO (YYYY-MM-DD) en heure locale à minuit pour éviter les décalages UTC.
   */
  parseLocalDate(dateString: string): Date {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
    if (match) {
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
    const parsed = new Date(dateString);
    parsed.setHours(0, 0, 0, 0);
    return parsed;
  }

  /**
   * Formate une Date locale au format YYYY-MM-DD.
   */
  formatLocalDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private getTodayStart(): Date {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  }

  /**
   * Calcule la différence entre deux dates de manière précise.
   */
  calculateDifference(startDate: string, endDate?: string): DateCalculation {
    const startRaw = this.parseLocalDate(startDate);
    const endRaw = endDate ? this.parseLocalDate(endDate) : this.getTodayStart();
    const [start, end] = startRaw <= endRaw ? [startRaw, endRaw] : [endRaw, startRaw];

    const totalDays = Math.round((end.getTime() - start.getTime()) / MS_PER_DAY);

    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();

    if (days < 0) {
      months--;
      const lastMonth = new Date(end.getFullYear(), end.getMonth(), 0);
      days += lastMonth.getDate();
    }

    if (months < 0) {
      years--;
      months += 12;
    }

    return {
      years,
      months,
      days,
      totalDays
    };
  }

  /**
   * Calcule le total de deux périodes en additionnant les jours
   * puis en recalculant années/mois/jours de manière précise.
   */
  calculateTotalPeriods(
    period1Start: string,
    period1End: string,
    period2Start?: string
  ): DateCalculation {
    const calc1 = this.calculateDifference(period1Start, period1End);

    if (!period2Start) {
      return calc1;
    }

    const calc2 = this.calculateDifference(period2Start);
    const totalDaysCount = calc1.totalDays + calc2.totalDays;
    const virtualDate = this.addDaysToDate(period1Start, totalDaysCount);
    const preciseDiff = this.calculateDifference(period1Start, this.formatLocalDate(virtualDate));

    return {
      years: preciseDiff.years,
      months: preciseDiff.months,
      days: preciseDiff.days,
      totalDays: totalDaysCount
    };
  }

  /**
   * Ajoute un nombre de jours à une date locale (gère les années bissextiles).
   */
  private addDaysToDate(dateString: string, daysToAdd: number): Date {
    const date = this.parseLocalDate(dateString);
    date.setDate(date.getDate() + daysToAdd);
    return date;
  }

  /**
   * Calcule la prochaine date d'anniversaire de manière précise.
   */
  getNextAnniversary(event: DateEvent): { date: Date; daysUntil: number; text: string } | null {
    const today = this.getTodayStart();

    if (!event.useTwoPeriods) {
      const start = this.parseLocalDate(event.period1Start);

      let nextAnniversary = new Date(today.getFullYear(), start.getMonth(), start.getDate());
      if (nextAnniversary <= today) {
        nextAnniversary = new Date(today.getFullYear() + 1, start.getMonth(), start.getDate());
      }

      const daysUntil = Math.round((nextAnniversary.getTime() - today.getTime()) / MS_PER_DAY);
      const dateText = nextAnniversary.toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });

      return { date: nextAnniversary, daysUntil, text: dateText };
    }

    if (!event.period1End || !event.period2Start) {
      return null;
    }

    const currentCalc = this.calculateTotalPeriods(
      event.period1Start,
      event.period1End,
      event.period2Start
    );
    const virtualDate = this.addDaysToDate(event.period1Start, currentCalc.totalDays);
    const startDate = this.parseLocalDate(event.period1Start);
    const virtualYear = virtualDate.getFullYear();

    let nextAnniversary = new Date(virtualYear, startDate.getMonth(), startDate.getDate());
    if (nextAnniversary <= virtualDate) {
      nextAnniversary = new Date(virtualYear + 1, startDate.getMonth(), startDate.getDate());
    }

    const daysUntil = Math.round(
      (nextAnniversary.getTime() - virtualDate.getTime()) / MS_PER_DAY
    );
    const realNextAnniversary = this.addDaysToDate(this.formatLocalDate(today), daysUntil);
    const dateText = realNextAnniversary.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    return {
      date: realNextAnniversary,
      daysUntil,
      text: dateText
    };
  }
}
