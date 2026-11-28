import { ListPagerComponent } from '../../../components/list-pager/list-pager.component';
import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CategoryService } from '../../../services/category.service';
import { AdminCategory } from '../../../models/category.model';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, ListPagerComponent],
  templateUrl: './admin-categories.component.html',
  styleUrls: ['../products/create/admin-product-create.component.css', './admin-categories.component.css']
})
export class AdminCategoriesComponent implements OnInit, OnDestroy {
  private categoryApi = inject(CategoryService);

  categories: AdminCategory[] = [];
  /** 'form' = add / edit form only; 'list' = all categories (View all). */
  view: 'form' | 'list' = 'form';
  readonly pageSize = 10;
  /** Zero-based page of the category list. */
  page = 0;
  isLoading = true;
  isBusy = false;
  errorMessage = '';
  successMessage = '';

  /** The category being edited, or null when creating a new one. */
  editing: AdminCategory | null = null;
  form = this.emptyForm();
  selectedImage: File | null = null;
  imagePreview: string | null = null;
  removeImage = false;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.categoryApi.getAdminCategories().subscribe({
      next: list => {
        this.categories = list;
        this.page = Math.min(this.page, this.totalPages - 1);
        this.isLoading = false;
      },
      error: err => {
        this.isLoading = false;
        this.errorMessage = this.messageFrom(err, 'Categories could not be loaded.');
      }
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.categories.length / this.pageSize));
  }

  get pagedCategories(): AdminCategory[] {
    const start = this.page * this.pageSize;
    return this.categories.slice(start, start + this.pageSize);
  }

  get rangeStart(): number {
    return this.categories.length ? this.page * this.pageSize + 1 : 0;
  }

  get rangeEnd(): number {
    return Math.min((this.page + 1) * this.pageSize, this.categories.length);
  }

  previousPage(): void {
    if (this.page > 0) this.page--;
  }

  nextPage(): void {
    if (this.page < this.totalPages - 1) this.page++;
  }

  /** The picture shown in the form: a newly chosen file, else the saved image (unless removed). */
  get shownImage(): string | null {
    if (this.imagePreview) return this.imagePreview;
    if (this.editing?.imageUrl && !this.removeImage) return this.editing.imageUrl;
    return null;
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
      this.errorMessage = 'Use a JPEG, PNG or WebP image up to 5 MB.';
      return;
    }
    this.errorMessage = '';
    this.clearPreview();
    this.selectedImage = file;
    this.imagePreview = URL.createObjectURL(file);
    this.removeImage = false;
  }

  clearImage(): void {
    if (this.selectedImage) {
      this.clearPreview();
    } else if (this.editing?.imageUrl) {
      this.removeImage = true;
    }
  }

  showList(): void {
    this.view = 'list';
  }

  showForm(): void {
    this.view = 'form';
  }

  edit(category: AdminCategory): void {
    this.view = 'form';
    this.editing = category;
    this.form = {
      name: category.name,
      description: category.description || '',
      displayOrder: category.displayOrder,
      active: category.active
    };
    this.clearPreview();
    this.removeImage = false;
    this.errorMessage = '';
    this.successMessage = '';
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit(form?: NgForm): void {
    this.editing = null;
    this.form = this.emptyForm();
    form?.resetForm(this.form);
    this.clearPreview();
    this.removeImage = false;
  }

  save(form: NgForm): void {
    const name = this.form.name.trim();
    if (!name) { this.errorMessage = 'Enter a category name.'; return; }
    this.isBusy = true;
    this.errorMessage = '';
    this.successMessage = '';
    const input = {
      name,
      description: this.form.description.trim(),
      displayOrder: Number(this.form.displayOrder) || 0,
      active: this.form.active,
      removeImage: this.removeImage && !this.selectedImage
    };
    const request = this.editing
      ? this.categoryApi.updateCategory(this.editing.id, input, this.selectedImage)
      : this.categoryApi.createCategory(input, this.selectedImage);
    const wasEditing = Boolean(this.editing);
    request.subscribe({
      next: saved => {
        this.isBusy = false;
        this.successMessage = wasEditing
          ? `"${saved.name}" was updated.`
          : `"${saved.name}" was created. You can now choose it in the product form.`;
        this.cancelEdit(form);
        this.load();
      },
      error: err => {
        this.isBusy = false;
        this.errorMessage = this.messageFrom(err, 'The category could not be saved.');
      }
    });
  }

  /** Category waiting for delete confirmation (shown in the dialog). */
  categoryToDelete: AdminCategory | null = null;
  isDeleting = false;

  openDeleteModal(category: AdminCategory): void {
    this.categoryToDelete = category;
    this.errorMessage = '';
    this.successMessage = '';
  }

  @HostListener('document:keydown.escape')
  onKeydownEscape(): void {
    if (this.categoryToDelete && !this.isDeleting) {
      this.closeDeleteModal();
    }
  }

  closeDeleteModal(): void {
    if (!this.isDeleting) {
      this.categoryToDelete = null;
    }
  }

  /** From the "Category in use" dialog: open the category in the form instead. */
  editFromModal(): void {
    const category = this.categoryToDelete;
    this.categoryToDelete = null;
    if (category) this.edit(category);
  }

  confirmDelete(): void {
    const target = this.categoryToDelete;
    if (!target || target.productCount > 0) return;
    this.isDeleting = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.categoryApi.deleteCategory(target.id).subscribe({
      next: () => {
        this.isDeleting = false;
        this.categoryToDelete = null;
        if (this.editing?.id === target.id) this.cancelEdit();
        this.successMessage = `“${target.name}” has been deleted.`;
        this.load();
      },
      error: err => {
        this.isDeleting = false;
        this.categoryToDelete = null;
        this.errorMessage = this.messageFrom(err, `Failed to delete “${target.name}”.`);
      }
    });
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img) img.style.visibility = 'hidden';
  }

  private emptyForm() {
    return { name: '', description: '', displayOrder: 0, active: true };
  }

  private clearPreview(): void {
    if (this.imagePreview) URL.revokeObjectURL(this.imagePreview);
    this.imagePreview = null;
    this.selectedImage = null;
  }

  private messageFrom(err: any, fallback: string): string {
    return err?.error?.detail || err?.error?.message || fallback;
  }

  ngOnDestroy(): void {
    this.clearPreview();
  }
}
