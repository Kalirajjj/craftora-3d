import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { AdminCategory, Category, CategoryInput } from '../models/category.model';
import { AdminAuthService } from './admin-auth.service';
import { AppConfigService } from './app-config.service';

/** Categories created on the admin "Categories" page (stored in the product service). */
@Injectable({ providedIn: 'root' })
export class CategoryService {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  private config = inject(AppConfigService);

  private get apiOrigin(): string {
    return this.config.apiGatewayUrl;
  }

  /** Locally stored images come back as /uploads/... paths served by the API gateway. */
  imageUrl(url?: string | null): string | undefined {
    if (!url) return undefined;
    if (/^(https?:|data:|blob:)/i.test(url) || url.startsWith('/images/')) return url;
    return this.apiOrigin + (url.startsWith('/') ? url : '/' + url);
  }

  /** Visible categories for the storefront, in the admin's display order. */
  getPublicCategories(): Observable<Category[]> {
    return this.http.get<AdminCategory[]>(`${this.apiOrigin}/api/categories`).pipe(
      map(list => (list || []).map(c => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description || 'Explore 3D printed designs in this collection.',
        icon: 'pi-box',
        itemCount: Number(c.productCount || 0),
        imageUrl: this.imageUrl(c.imageUrl),
        displayOrder: c.displayOrder,
        active: c.active
      })))
    );
  }

  /** Every category, including hidden ones (admin only). */
  getAdminCategories(): Observable<AdminCategory[]> {
    return this.http.get<AdminCategory[]>(`${this.apiOrigin}/api/admin/categories`, {
      headers: this.adminAuth.authorizationHeaders()
    }).pipe(map(list => (list || []).map(c => this.normalise(c))));
  }

  createCategory(input: CategoryInput, image?: File | null): Observable<AdminCategory> {
    return this.http.post<AdminCategory>(`${this.apiOrigin}/api/admin/categories`, this.formData(input, image), {
      headers: this.adminAuth.authorizationHeaders()
    }).pipe(map(c => this.normalise(c)));
  }

  updateCategory(id: number, input: CategoryInput, image?: File | null): Observable<AdminCategory> {
    return this.http.put<AdminCategory>(`${this.apiOrigin}/api/admin/categories/${id}`, this.formData(input, image), {
      headers: this.adminAuth.authorizationHeaders()
    }).pipe(map(c => this.normalise(c)));
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiOrigin}/api/admin/categories/${id}`, {
      headers: this.adminAuth.authorizationHeaders()
    });
  }

  private formData(input: CategoryInput, image?: File | null): FormData {
    const form = new FormData();
    form.append('category', new Blob([JSON.stringify(input)], { type: 'application/json' }));
    if (image) form.append('image', image);
    return form;
  }

  private normalise(c: AdminCategory): AdminCategory {
    return {
      ...c,
      id: Number(c.id),
      displayOrder: Number(c.displayOrder || 0),
      active: c.active !== false,
      productCount: Number(c.productCount || 0),
      imageUrl: this.imageUrl(c.imageUrl) || null
    };
  }
}
