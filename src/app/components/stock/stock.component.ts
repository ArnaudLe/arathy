import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { StockItem } from '../../models/models';
import { StockService } from '../../services/stock.service';

@Component({
  selector: 'app-stock',
  imports: [FormsModule],
  templateUrl: './stock.component.html',
  styleUrl: './stock.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StockComponent {
  private stockService = inject(StockService);

  readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  readonly categories = ['Cuisine', 'Hygiène', 'Entretien', 'Autre'];

  readonly items = toSignal(this.stockService.getItems(), {
    initialValue: [] as StockItem[]
  });

  readonly searchTerm = signal('');
  readonly filterCategory = signal('all');
  readonly showAddForm = signal(false);
  readonly editingItem = signal<StockItem | null>(null);

  readonly filteredItems = computed(() => {
    const term = this.searchTerm().toLowerCase();
    const category = this.filterCategory();
    return this.items().filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(term);
      const matchesCategory = category === 'all' || item.category === category;
      return matchesSearch && matchesCategory;
    });
  });

  readonly lowStockItems = computed(() =>
    this.items().filter(item => item.quantity <= item.alertThreshold)
  );

  readonly lowStockItemNames = computed(() =>
    this.lowStockItems()
      .map(item => item.name)
      .join(', ')
  );

  readonly totalQuantity = computed(() =>
    this.items().reduce((sum, item) => sum + item.quantity, 0)
  );

  formData: Omit<StockItem, 'id'> = {
    name: '',
    quantity: 0,
    unit: 'unité(s)',
    category: 'Cuisine',
    alertThreshold: 2,
    notes: ''
  };

  openAddForm(): void {
    this.showAddForm.set(true);
    this.editingItem.set(null);
    this.resetForm();
    this.focusNameInput();
  }

  openEditForm(item: StockItem): void {
    this.showAddForm.set(true);
    this.editingItem.set(item);
    this.formData = {
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      category: item.category,
      alertThreshold: item.alertThreshold,
      notes: item.notes || ''
    };
    this.focusNameInput();
  }

  closeForm(): void {
    this.showAddForm.set(false);
    this.editingItem.set(null);
    this.resetForm();
  }

  resetForm(): void {
    this.formData = {
      name: '',
      quantity: 0,
      unit: 'unité(s)',
      category: 'Cuisine',
      alertThreshold: 2,
      notes: ''
    };
  }

  async saveItem(): Promise<void> {
    if (!this.formData.name.trim()) {
      alert('Veuillez entrer un nom');
      return;
    }

    try {
      const current = this.editingItem();
      if (current?.id) {
        await this.stockService.updateItem(current.id, this.formData);
      } else {
        await this.stockService.addItem(this.formData);
      }
      this.closeForm();
    } catch (error: unknown) {
      console.error('Erreur lors de la sauvegarde:', error);
      alert('Erreur lors de la sauvegarde');
    }
  }

  async adjustQuantity(item: StockItem, delta: number): Promise<void> {
    if (!item.id) return;

    const newQuantity = Math.max(0, item.quantity + delta);
    try {
      await this.stockService.updateItem(item.id, { quantity: newQuantity });
    } catch (error: unknown) {
      console.error("Erreur lors de l'ajustement:", error);
      alert("Erreur lors de l'ajustement");
    }
  }

  async deleteItem(item: StockItem): Promise<void> {
    if (!item.id) return;

    if (confirm(`Êtes-vous sûr de vouloir supprimer "${item.name}" ?`)) {
      try {
        await this.stockService.deleteItem(item.id);
      } catch (error: unknown) {
        console.error('Erreur lors de la suppression:', error);
        alert('Erreur lors de la suppression');
      }
    }
  }

  private focusNameInput(): void {
    setTimeout(() => {
      this.nameInput()?.nativeElement.focus();
    }, 100);
  }
}
