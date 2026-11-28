import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { Product } from '../models/product.model';
import { Category } from '../models/category.model';
import { AdminAuthService } from './admin-auth.service';
import { CategoryService } from './category.service';
import { AppConfigService } from './app-config.service';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  private config = inject(AppConfigService);
  private categoryApi = inject(CategoryService);

  private get apiOrigin(): string {
    return this.config.apiGatewayUrl;
  }

  private get apiUrl(): string {
    return this.apiOrigin + '/api/products';
  }

  /**
   * The catalogue always comes from the backend. If it can't be reached the error is passed on so
   * pages can show a "couldn't load" message: showing placeholder products would let customers
   * add items that don't exist.
   */
  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(this.apiUrl).pipe(
      map(products => (products || []).map(p => this.normalise(p)))
    );
  }

  getProductById(idOrSlug: string | number): Observable<Product> {
    const raw = String(idOrSlug).trim();
    const isNumeric = /^\d+$/.test(raw);
    const endpoint = isNumeric ? `${this.apiUrl}/${raw}` : `${this.apiUrl}/slug/${raw.toLowerCase()}`;

    return this.http.get<Product>(endpoint).pipe(
      map(p => this.normalise(p)),
      catchError(err => {
        // 404 = no such product; anything else (server down, network) is a loading problem.
        throw new Error(err?.status === 404 ? 'Product not found' : 'Product could not be loaded');
      })
    );
  }

  private normalise(backendProduct: Product): Product {
    const p: Product = { ...backendProduct };
    p.id = Number(backendProduct.id);
    p.price = Number(backendProduct.price);
    // Ratings come from real approved reviews; hide them when there are none.
    p.reviewCount = Number(backendProduct.reviewCount || 0);
    p.rating = p.reviewCount > 0 && backendProduct.rating != null ? Number(backendProduct.rating) : undefined;
    return this.withAbsoluteImageUrl(p);
  }

  getFeaturedProducts(): Observable<Product[]> {
    return this.getProducts().pipe(
      map(products => products.filter(p => Boolean(p.featured) || p.badge === 'BESTSELLER' || p.badge === 'FEATURED'))
    );
  }

  /**
   * Categories for the storefront: the ones created on the admin Categories page (with their
   * pictures and display order), skipping any without products yet. If that list can't be loaded,
   * the categories are worked out from the products instead.
   */
  getCategories(): Observable<Category[]> {
    return this.categoryApi.getPublicCategories().pipe(
      map(categories => categories.filter(c => c.itemCount > 0)),
      switchMap(categories => categories.length ? of(categories) : this.categoriesFromProducts()),
      catchError(() => this.categoriesFromProducts())
    );
  }

  private categoriesFromProducts(): Observable<Category[]> {
    return this.getProducts().pipe(map(products => {
      const counts = new Map<string, number>();
      for (const product of products) {
        const name = product.category?.trim();
        if (name) counts.set(name, (counts.get(name) || 0) + 1);
      }
      return Array.from(counts.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([name, itemCount]) => {
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return { id: slug, name, slug, description: 'Explore 3D printed designs in this collection.', icon: 'pi-box', itemCount };
      });
    }));
  }

  getRelatedProducts(category?: string, currentId?: string | number): Observable<Product[]> {
    if (!category) return of([]);
    return this.getProducts().pipe(map(products =>
      products.filter(p => p.category === category && String(p.id) !== String(currentId)).slice(0, 4)
    ));
  }

  createProduct(product: Omit<Product, 'id' | 'image'>, images: File[]): Observable<Product> {
    const formData = new FormData();
    formData.append('product', new Blob([JSON.stringify(product)], { type: 'application/json' }));
    images.forEach(image => formData.append('images', image));
    return this.http.post<Product>(this.apiUrl, formData, {
      headers: this.adminAuth.authorizationHeaders()
    }).pipe(map(saved => this.withAbsoluteImageUrl(saved)));
  }

  updateProduct(id: string | number, product: Omit<Product, 'id' | 'image'>, images: File[] = []): Observable<Product> {
    if (!images || images.length === 0) {
      return this.http.put<Product>(this.apiUrl + '/' + id, product, {
        headers: this.adminAuth.authorizationHeaders()
      }).pipe(map(saved => this.withAbsoluteImageUrl(saved)));
    }
    const formData = new FormData();
    formData.append('product', new Blob([JSON.stringify(product)], { type: 'application/json' }));
    images.forEach(image => formData.append('images', image));
    return this.http.put<Product>(this.apiUrl + '/' + id, formData, {
      headers: this.adminAuth.authorizationHeaders()
    }).pipe(map(saved => this.withAbsoluteImageUrl(saved)));
  }

  /** Admin: current stock for a product, or null if it has no stock record yet. */
  getStock(productId: string | number): Observable<{ availableStock: number; reservedStock: number } | null> {
    return this.http.get<{ availableStock: number; reservedStock: number }>(
      `${this.apiOrigin}/api/inventory/product/${productId}`, { headers: this.adminAuth.authorizationHeaders() }
    ).pipe(catchError(err => {
      if (err?.status === 404) return of(null);
      throw err;
    }));
  }

  /** Admin: set how many units can be sold (creates the stock record if needed). */
  setStock(productId: string | number, availableStock: number): Observable<unknown> {
    return this.http.post(`${this.apiOrigin}/api/inventory/stock`,
      { productId: Number(productId), availableStock },
      { headers: this.adminAuth.authorizationHeaders() });
  }

  deleteProduct(id: string | number): Observable<void> {
    return this.http.delete<void>(this.apiUrl + '/' + id, {
      headers: this.adminAuth.authorizationHeaders()
    });
  }

  private withAbsoluteImageUrl(product: Product): Product {
    const image = product.image || product.imageUrl;
    const absolute = (url?: string): string | undefined => {
      if (!url || url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/images/')) return url;
      return this.apiOrigin + (url.startsWith('/') ? url : '/' + url);
    };
    const mainImage = absolute(image);
    return {
      ...product,
      image: mainImage,
      imageUrl: absolute(product.imageUrl || image),
      images: product.images?.map(item => ({ ...item, url: absolute(item.url) || item.url }))
    };
  }
}
