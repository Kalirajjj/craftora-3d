import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { ProductService } from '../../../../services/product.service';
import { CategoryService } from '../../../../services/category.service';
import { AdminCategory } from '../../../../models/category.model';
import { CUSTOMIZATION_TYPE_LABELS, CustomizationField, CustomizationFieldType, Product } from '../../../../models/product.model';

/** A customization field as edited in the form (dropdown options kept as one comma-separated line). */
interface EditableCustomizationField {
  label: string;
  type: CustomizationFieldType;
  required: boolean;
  maxLength: number | null;
  placeholder: string;
  optionsText: string;
  showWhenField: string;
  showWhenValue: string;
}
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin-product-create',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-product-create.component.html',
  styleUrls: ['./admin-product-create.component.css']
})
export class AdminProductCreateComponent implements OnInit, OnDestroy {
  private productsApi = inject(ProductService);
  private categoryApi = inject(CategoryService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  productId: string | null = null;
  isLoadingProduct = false;
  currentImages: string[] = [];
  isBusy = false;
  errorMessage = '';
  successMessage = '';
  readonly maxImages = 10;
  selectedImages: File[] = [];
  imagePreviews: string[] = [];
  isImageDialogOpen = false;
  categories: AdminCategory[] = [];
  isLoadingCategories = true;
  categoriesError = '';
  /** Category of the product being edited, used to preselect it once the list has loaded. */
  private loadedCategory: { id: number | null; name: string } | null = null;
  productForm = {
    name: '', categoryId: null as number | null, description: '', price: 0, dimensions: '',
    weightGrams: null as number | null, availableColors: '', featured: false, inStock: true
  };

  /** Units that can be sold. Null = leave unchanged (or the default stock for a new product). */
  stockAvailable: number | null = null;
  stockReserved = 0;
  private stockLoaded: number | null = null;

  /** Details the customer must enter when buying (e.g. "Key Chain Name"). */
  customizationEnabled = false;
  customizationFields: EditableCustomizationField[] = [];
  readonly maxCustomizationFields = 10;
  readonly fieldTypes = (Object.keys(CUSTOMIZATION_TYPE_LABELS) as CustomizationFieldType[])
    .map(value => ({ value, label: CUSTOMIZATION_TYPE_LABELS[value] }));

  toggleCustomization(): void {
    this.customizationEnabled = !this.customizationEnabled;
    if (this.customizationEnabled && !this.customizationFields.length) this.addCustomizationField();
  }

  addCustomizationField(): void {
    if (this.customizationFields.length >= this.maxCustomizationFields) return;
    this.customizationFields = [...this.customizationFields,
      { label: '', type: 'TEXT', required: true, maxLength: 30, placeholder: '', optionsText: '', showWhenField: '', showWhenValue: '' }];
  }

  removeCustomizationField(index: number): void {
    this.customizationFields = this.customizationFields.filter((_, i) => i !== index);
    if (!this.customizationFields.length) this.customizationEnabled = false;
  }

  moveCustomizationField(index: number, step: -1 | 1): void {
    const target = index + step;
    if (target < 0 || target >= this.customizationFields.length) return;
    const list = [...this.customizationFields];
    [list[index], list[target]] = [list[target], list[index]];
    this.customizationFields = list;
  }

  onFieldTypeChange(field: EditableCustomizationField): void {
    if (field.type === 'TEXTAREA' && (!field.maxLength || field.maxLength <= 30)) field.maxLength = 200;
    if (field.type === 'TEXT' && (!field.maxLength || field.maxLength > 100)) field.maxLength = 30;
  }

  /** Dropdown fields above this one, which can control whether it is shown. */
  conditionSources(index: number): EditableCustomizationField[] {
    return this.customizationFields.slice(0, index).filter(f => f.type === 'SELECT' && f.label.trim());
  }

  optionsOf(label: string): string[] {
    const source = this.customizationFields.find(f => f.type === 'SELECT' && f.label.trim() === label);
    return source ? source.optionsText.split(',').map(o => o.trim()).filter(Boolean) : [];
  }

  onConditionFieldChange(field: EditableCustomizationField): void {
    field.showWhenValue = this.optionsOf(field.showWhenField)[0] || '';
  }

  private loadCustomization(fields: CustomizationField[] | undefined): void {
    this.customizationFields = (fields || []).map(f => ({
      label: f.label || '', type: f.type || 'TEXT', required: f.required !== false,
      maxLength: f.maxLength ?? null, placeholder: f.placeholder || '', optionsText: (f.options || []).join(', '),
      showWhenField: f.showWhenField || '', showWhenValue: f.showWhenValue || ''
    }));
    this.customizationEnabled = this.customizationFields.length > 0;
  }

  /** Validates the customization section and returns the fields to save, or an error message. */
  private buildCustomization(): { fields: CustomizationField[] } | { error: string } {
    if (!this.customizationEnabled) return { fields: [] };
    const seen = new Set<string>();
    const fields: CustomizationField[] = [];
    for (const [i, f] of this.customizationFields.entries()) {
      const label = f.label.trim();
      const n = i + 1;
      if (!label) return { error: `Customization field ${n}: enter a field name (e.g. "Key Chain Name").` };
      if (label.length > 60) return { error: `Customization field "${label}": the name can be at most 60 characters.` };
      if (seen.has(label.toLowerCase())) return { error: `Two customization fields are both called "${label}". Give each a different name.` };
      seen.add(label.toLowerCase());
      const field: CustomizationField = { label, type: f.type, required: f.required };
      if (f.placeholder.trim()) field.placeholder = f.placeholder.trim().slice(0, 80);
      if (f.type === 'SELECT') {
        const options = Array.from(new Set(f.optionsText.split(',').map(o => o.trim()).filter(Boolean)));
        if (!options.length) return { error: `Dropdown "${label}": add at least one option, separated by commas.` };
        if (options.length > 30) return { error: `Dropdown "${label}": use at most 30 options.` };
        if (options.some(o => o.length > 60)) return { error: `Dropdown "${label}": each option can be at most 60 characters.` };
        field.options = options;
      } else {
        const max = Number(f.maxLength) || (f.type === 'TEXTAREA' ? 200 : 30);
        if (max < 1 || max > 500) return { error: `"${label}": max length must be between 1 and 500 characters.` };
        field.maxLength = Math.round(max);
      }
      if (f.showWhenField) {
        const source = fields.find(x => x.label === f.showWhenField.trim() && x.type === 'SELECT');
        if (!source) return { error: `"${label}": "Show only when" must use a dropdown placed above it.` };
        if (!source.options?.includes(f.showWhenValue)) return { error: `"${label}": choose which "${source.label}" option shows it.` };
        field.showWhenField = source.label;
        field.showWhenValue = f.showWhenValue;
      }
      fields.push(field);
    }
    if (!fields.length) return { error: 'Add at least one customization field, or switch customization off.' };
    return { fields };
  }

  ngOnInit(): void {
    this.loadCategories();
    this.productId = this.route.snapshot.paramMap.get('id');
    if (!this.productId) return;
    this.isLoadingProduct = true;
    this.productsApi.getProductById(this.productId).subscribe({
      next: product => {
        this.productForm = {
          name: product.name || '', categoryId: product.categoryId ?? null,
          description: product.description || '', price: Number(product.price) || 0, dimensions: product.dimensions || '',
          weightGrams: product.weightGrams ?? null, availableColors: (product.availableColors || []).join(', '),
          featured: Boolean(product.featured), inStock: product.inStock !== false
        };
        this.loadedCategory = { id: product.categoryId ?? null, name: product.category || '' };
        this.loadCustomization(product.customizationFields);
        this.productsApi.getStock(this.productId!).subscribe({
          next: stock => {
            this.stockAvailable = stock ? stock.availableStock : null;
            this.stockReserved = stock ? stock.reservedStock : 0;
            this.stockLoaded = this.stockAvailable;
          },
          error: () => { /* stock unavailable: the field stays empty and is left unchanged on save */ }
        });
        this.preselectCategory();
        this.currentImages = (product.images?.map(image => image.url).filter(Boolean) || []);
        if (!this.currentImages.length && (product.image || product.imageUrl)) this.currentImages = [product.image || product.imageUrl!];
        this.isLoadingProduct = false;
      },
      error: err => { this.errorMessage = err.error?.detail || err.error?.message || 'Product could not be loaded.'; this.isLoadingProduct = false; }
    });
  }

  private loadCategories(): void {
    this.categoryApi.getAdminCategories().subscribe({
      next: list => {
        this.categories = list;
        this.isLoadingCategories = false;
        this.preselectCategory();
      },
      error: err => {
        this.isLoadingCategories = false;
        this.categoriesError = err.error?.detail || err.error?.message || 'Categories could not be loaded.';
      }
    });
  }

  /** Picks the edited product's category in the dropdown (by id, or by name for older products). */
  private preselectCategory(): void {
    if (!this.loadedCategory || !this.categories.length) return;
    const { id, name } = this.loadedCategory;
    const match = this.categories.find(c => c.id === id)
      || this.categories.find(c => c.name.toLowerCase() === name.trim().toLowerCase());
    this.productForm.categoryId = match ? match.id : null;
  }

  openImageDialog(): void { this.isImageDialogOpen = true; }
  closeImageDialog(): void { this.isImageDialogOpen = false; }

  onImagesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const incoming = Array.from(input.files || []);
    this.errorMessage = '';
    const valid = incoming.filter(file => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= 5 * 1024 * 1024);
    if (valid.length !== incoming.length) this.errorMessage = 'Use JPEG, PNG or WebP images up to 5 MB each.';
    const available = this.maxImages - this.selectedImages.length;
    if (valid.length > available) this.errorMessage = `You can add up to ${this.maxImages} images per product.`;
    const additions = valid.slice(0, Math.max(0, available));
    this.selectedImages = [...this.selectedImages, ...additions];
    this.imagePreviews = [...this.imagePreviews, ...additions.map(file => URL.createObjectURL(file))];
    input.value = '';
  }

  removeImage(index: number): void {
    URL.revokeObjectURL(this.imagePreviews[index]);
    this.imagePreviews.splice(index, 1);
    this.selectedImages.splice(index, 1);
    this.imagePreviews = [...this.imagePreviews];
    this.selectedImages = [...this.selectedImages];
  }

  onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && !img.src.includes('astronaut.svg')) {
      img.src = '/images/products/astronaut.svg';
    }
  }

  save(form: NgForm): void {
    if (!this.productId && !this.selectedImages.length) { this.errorMessage = 'Choose at least one product image before saving.'; return; }
    const category = this.categories.find(c => c.id === this.productForm.categoryId);
    if (!category) { this.errorMessage = 'Choose a category for this product.'; return; }
    const customization = this.buildCustomization();
    if ('error' in customization) { this.errorMessage = customization.error; return; }
    this.isBusy = true; this.errorMessage = ''; this.successMessage = '';
    const payload: Omit<Product, 'id' | 'image'> = {
      name: this.productForm.name.trim(), categoryId: category.id, category: category.name,
      description: this.productForm.description.trim(), price: Number(this.productForm.price),
      dimensions: this.productForm.dimensions.trim(), weightGrams: this.productForm.weightGrams || undefined,
      availableColors: this.productForm.availableColors.split(',').map(color => color.trim()).filter(Boolean),
      featured: this.productForm.featured, inStock: this.productForm.inStock,
      customizationFields: customization.fields
    };
    const stock = this.stockAvailable;
    if (stock !== null && (!Number.isInteger(Number(stock)) || Number(stock) < 0)) {
      this.isBusy = false;
      this.errorMessage = 'Stock must be a whole number, 0 or more.';
      return;
    }
    let stockFailed = false;
    const saveRequest = (this.productId
      ? this.productsApi.updateProduct(this.productId, payload, this.selectedImages)
      : this.productsApi.createProduct(payload, this.selectedImages)
    ).pipe(
      // Then save the stock, if it was entered or changed.
      switchMap(saved => {
        const id = saved?.id ?? this.productId;
        if (stock === null || stock === this.stockLoaded || id == null) return of(saved);
        return this.productsApi.setStock(id, Number(stock)).pipe(
          map(() => saved),
          catchError(() => { stockFailed = true; return of(saved); })
        );
      })
    );
    saveRequest.subscribe({
      next: () => {
        this.isBusy = false;
        if (stockFailed) {
          this.errorMessage = 'Product saved, but the stock could not be updated. Please try saving again.';
          return;
        }
        if (this.productId) {
          this.router.navigate(['/admin/products']);
          return;
        }
        this.successMessage = 'Product saved to the catalogue.';
        this.productForm = {
          name: '', categoryId: null, description: '', price: 0, dimensions: '',
          weightGrams: null, availableColors: '', featured: false, inStock: true
        };
        form.resetForm(this.productForm);
        this.stockAvailable = null;
        this.stockLoaded = null;
        this.customizationEnabled = false;
        this.customizationFields = [];
        this.clearImages();
      },
      error: err => {
        this.isBusy = false;
        this.errorMessage = err.error?.detail || err.error?.message || 'Product could not be saved.';
      }
    });
  }

  private clearImages(): void {
    this.imagePreviews.forEach(url => URL.revokeObjectURL(url));
    this.imagePreviews = [];
    this.selectedImages = [];
  }

  ngOnDestroy(): void { this.clearImages(); }
}
