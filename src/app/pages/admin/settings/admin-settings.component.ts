import { ListPagerComponent } from '../../../components/list-pager/list-pager.component';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { StoreSettingsService } from '../../../services/store-settings.service';
import { STORE_SETTING_TYPE_LABELS, StoreSetting, StoreSettingType } from '../../../models/store-setting.model';

/** Admin → Store settings: named values (number, text, date, yes/no) the store reads, e.g. FREE_DELIVERY. */
@Component({
  selector: 'app-admin-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, ListPagerComponent],
  templateUrl: './admin-settings.component.html',
  styleUrls: [
    '../products/create/admin-product-create.component.css',
    '../categories/admin-categories.component.css',
    './admin-settings.component.css'
  ]
})
export class AdminSettingsComponent implements OnInit {
  private api = inject(StoreSettingsService);
  readonly typeLabels = STORE_SETTING_TYPE_LABELS;
  readonly types = Object.keys(STORE_SETTING_TYPE_LABELS) as StoreSettingType[];

  settings: StoreSetting[] = [];
  /** 'form' = add / edit form only; 'list' = all settings (View all). */
  view: 'form' | 'list' = 'form';
  /** 10 settings per page, same as the Categories and Product List pages. */
  readonly pageSize = 10;
  page = 0;
  isLoading = true;
  isBusy = false;
  errorMessage = '';
  successMessage = '';

  /** The setting being edited, or null when adding a new one. */
  editing: StoreSetting | null = null;
  form: StoreSetting = this.emptyForm();

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.api.getAll().subscribe({
      next: list => { this.settings = list || []; this.isLoading = false; },
      error: err => { this.errorMessage = this.message(err, 'Could not load store settings.'); this.isLoading = false; }
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.settings.length / this.pageSize));
  }

  get currentPage(): number {
    return Math.min(this.page, this.totalPages - 1);
  }

  get pagedSettings(): StoreSetting[] {
    const start = this.currentPage * this.pageSize;
    return this.settings.slice(start, start + this.pageSize);
  }

  get rangeStart(): number {
    return this.settings.length ? this.currentPage * this.pageSize + 1 : 0;
  }

  get rangeEnd(): number {
    return Math.min((this.currentPage + 1) * this.pageSize, this.settings.length);
  }

  previousPage(): void {
    this.page = Math.max(0, this.currentPage - 1);
  }

  nextPage(): void {
    this.page = Math.min(this.totalPages - 1, this.currentPage + 1);
  }

  emptyForm(): StoreSetting {
    return { code: '', name: '', valueType: 'NUMBER', value: '', description: '', publicVisible: false, system: false };
  }

  /** Keeps the code in the CODE_STYLE the server expects while typing. */
  onCodeInput(value: string): void {
    this.form.code = (value || '').toUpperCase().replace(/[\s-]+/g, '_').replace(/[^A-Z0-9_]/g, '');
  }

  onTypeChange(): void {
    this.form.value = this.form.valueType === 'BOOLEAN' ? 'true' : '';
  }

  showList(): void {
    this.view = 'list';
  }

  showForm(): void {
    this.view = 'form';
  }

  edit(s: StoreSetting): void {
    this.view = 'form';
    this.editing = s;
    this.form = { ...s, description: s.description || '' };
    this.clearNotices();
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit(ngForm?: NgForm): void {
    this.editing = null;
    this.form = this.emptyForm();
    ngForm?.resetForm(this.form);
  }

  save(ngForm: NgForm): void {
    if (ngForm.invalid || this.isBusy) return;
    this.clearNotices();
    this.isBusy = true;
    const body: Partial<StoreSetting> = {
      code: this.form.code,
      name: this.form.name,
      valueType: this.form.valueType,
      value: String(this.form.value ?? ''),
      description: this.form.description,
      publicVisible: this.form.publicVisible
    };
    const request = this.editing ? this.api.update(this.editing.code, body) : this.api.create(body);
    request.subscribe({
      next: saved => {
        this.isBusy = false;
        this.successMessage = `${saved.code} saved.`;
        this.cancelEdit(ngForm);
        this.load();
        this.api.load(true); // refresh the values the storefront uses
      },
      error: err => {
        this.isBusy = false;
        this.errorMessage = this.message(err, 'Could not save the setting.');
      }
    });
  }

  remove(s: StoreSetting): void {
    if (s.system || this.isBusy) return;
    if (!confirm(`Delete ${s.code}? This can't be undone.`)) return;
    this.isBusy = true;
    this.clearNotices();
    this.api.delete(s.code).subscribe({
      next: () => {
        this.isBusy = false;
        this.successMessage = `${s.code} deleted.`;
        if (this.editing?.code === s.code) this.cancelEdit();
        this.load();
      },
      error: err => {
        this.isBusy = false;
        this.errorMessage = this.message(err, 'Could not delete the setting.');
      }
    });
  }

  displayValue(s: StoreSetting): string {
    if (s.valueType === 'BOOLEAN') return s.value === 'true' ? 'Yes' : 'No';
    if (s.valueType === 'DATE' && s.value) {
      const d = new Date(s.value + 'T00:00:00');
      return isNaN(d.getTime()) ? s.value : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return s.value || '—';
  }

  private clearNotices(): void {
    this.errorMessage = '';
    this.successMessage = '';
  }

  private message(err: any, fallback: string): string {
    return err?.error?.detail || err?.error?.message || fallback;
  }
}
