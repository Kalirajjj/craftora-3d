import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { Review, ReviewSummary, ReviewQueryParams, ReviewsResponse } from '../models/review.model';
import { CustomerAuthService, CustomerProfile } from './customer-auth.service';
import { AppConfigService } from './app-config.service';

/** Old browser-only review store (contained invented seed reviews). Removed on startup. */
const LEGACY_REVIEWS_KEY = 'craftora_product_reviews';
/** Per-browser memory of which reviews this visitor already marked helpful. */
const HELPFUL_STORAGE_KEY = 'craftora_helpful_reviews';

const EMPTY_SUMMARY: ReviewSummary = {
  averageRating: 0,
  totalReviews: 0,
  distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
};

/**
 * Reviews always come from the server. If the review API is unavailable the product simply shows
 * no reviews: we never display invented reviews.
 */
@Injectable({
  providedIn: 'root'
})
export class ReviewService {
  private http = inject(HttpClient);
  private platformId = inject(PLATFORM_ID);
  private customerAuth = inject(CustomerAuthService);
  private config = inject(AppConfigService);

  private get apiOrigin(): string {
    return this.config.apiGatewayUrl;
  }

  constructor() {
    if (this.isBrowser()) {
      try {
        localStorage.removeItem(LEGACY_REVIEWS_KEY);
      } catch {
        /* storage unavailable */
      }
    }
  }

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private emptyResponse(page: number): ReviewsResponse {
    return { summary: EMPTY_SUMMARY, reviews: [], totalElements: 0, totalPages: 0, currentPage: page, hasMore: false };
  }

  /** Review photos stored locally come back as /uploads/... paths served by the API gateway. */
  photoUrl(url: string): string {
    if (!url || /^(https?:|data:)/i.test(url)) return url;
    return this.apiOrigin + (url.startsWith('/') ? url : '/' + url);
  }

  /** Turns a displayed photo URL back into the form the server stores. */
  private storedPhotoUrl(url: string): string {
    return url && url.startsWith(this.apiOrigin + '/uploads/') ? url.substring(this.apiOrigin.length) : url;
  }

  /** Uploads one review photo and returns its display URL (null if the upload failed). */
  uploadPhoto(file: File): Observable<string | null> {
    if (!this.customerAuth.isSignedIn()) return of(null);
    const form = new FormData();
    form.append('file', file);
    return this.http.post<{ url: string }>(`${this.apiOrigin}/api/customer/reviews/upload`, form, {
      headers: this.customerAuth.authorizationHeaders()
    }).pipe(
      map(res => (res?.url ? this.photoUrl(res.url) : null)),
      catchError(() => of(null))
    );
  }

  private toReview(res: any): Review {
    return {
      id: String(res.id),
      productId: String(res.productId),
      customerId: res.customerId,
      customerName: res.customerName || 'Customer',
      rating: res.rating,
      comment: res.comment,
      images: (res.images || []).map((u: string) => this.photoUrl(u)),
      verifiedPurchase: Boolean(res.verifiedPurchase),
      helpfulCount: res.helpfulCount || 0,
      createdAt: res.createdAt || new Date().toISOString(),
      updatedAt: res.updatedAt,
      status: (res.status as any) || 'APPROVED'
    };
  }

  /**
   * Retrieves reviews for a product with summary, filters, sorting, and progressive loading.
   */
  getReviews(productId: string, params: ReviewQueryParams = {}): Observable<ReviewsResponse> {
    const cleanId = String(productId).trim();
    const page = Math.max(0, params.page || 0);
    const limit = Math.max(1, params.limit || 5);
    const ratingFilter = params.rating;
    const withPhotos = Boolean(params.withPhotosOnly);
    const sortBy = params.sortBy || 'recent';

    const url = `${this.apiOrigin}/api/products/${encodeURIComponent(cleanId)}/reviews?page=${page}&limit=${limit}&sortBy=${sortBy}` +
      (ratingFilter ? `&rating=${ratingFilter}` : '') +
      (withPhotos ? `&withPhotos=true` : '');

    return this.http.get<ReviewsResponse>(url).pipe(
      catchError(err => {
        console.warn('Could not load reviews:', err);
        return of(this.emptyResponse(page));
      })
    );
  }

  getSummary(productId: string): Observable<ReviewSummary> {
    return this.getReviews(productId, { limit: 1 }).pipe(map(res => res.summary));
  }

  /**
   * Returns the signed-in customer's own review for this product, if any.
   */
  getUserReview(productId: string, customer?: CustomerProfile | null): Observable<Review | null> {
    if (!customer || !this.customerAuth.isSignedIn()) return of(null);
    const cleanId = String(productId).trim();
    return this.http.get<any>(`${this.apiOrigin}/api/customer/products/${encodeURIComponent(cleanId)}/my-review`, {
      headers: this.customerAuth.authorizationHeaders()
    }).pipe(
      map(res => (res ? this.toReview(res) : null)),
      catchError(() => of(null))
    );
  }

  /**
   * "Verified purchase" is decided by the server when the review is saved, from the customer's
   * real paid orders. This is kept for components that ask; it never grants the badge itself.
   */
  checkVerifiedPurchase(_productId: string, _customer?: CustomerProfile | null): Observable<boolean> {
    return of(false);
  }

  submitReview(
    productId: string,
    data: { rating: number; comment: string; images: string[] },
    customer: CustomerProfile
  ): Observable<{ success: boolean; review?: Review; message?: string }> {
    if (!customer || !this.customerAuth.isSignedIn()) {
      return of({ success: false, message: 'Please sign in to write a review.' });
    }
    const cleanId = String(productId).trim();
    return this.http.post<any>(`${this.apiOrigin}/api/products/${encodeURIComponent(cleanId)}/reviews`, {
      rating: Math.max(1, Math.min(5, data.rating)),
      comment: data.comment.trim(),
      images: data.images ? data.images.slice(0, 5).map(u => this.storedPhotoUrl(u)) : []
    }, {
      headers: this.customerAuth.authorizationHeaders()
    }).pipe(
      map(res => ({ success: true, review: this.toReview(res) })),
      catchError(err => of({ success: false, message: err?.error?.message || err?.message || 'Failed to submit review' }))
    );
  }

  updateReview(
    reviewId: string | number,
    data: { rating: number; comment: string; images: string[] }
  ): Observable<{ success: boolean; review?: Review; message?: string }> {
    const cleanId = String(reviewId).trim();
    if (!this.customerAuth.isSignedIn() || !/^\d+$/.test(cleanId)) {
      return of({ success: false, message: 'Please sign in to edit your review.' });
    }
    return this.http.put<any>(`${this.apiOrigin}/api/customer/reviews/${cleanId}`, {
      rating: Math.max(1, Math.min(5, data.rating)),
      comment: data.comment.trim(),
      images: data.images ? data.images.slice(0, 5).map(u => this.storedPhotoUrl(u)) : []
    }, {
      headers: this.customerAuth.authorizationHeaders()
    }).pipe(
      map(res => ({ success: true, review: this.toReview(res) })),
      catchError(err => of({ success: false, message: err?.error?.message || err?.message || 'Failed to update review' }))
    );
  }

  deleteReview(reviewId: string | number): Observable<{ success: boolean }> {
    const cleanId = String(reviewId).trim();
    if (!this.customerAuth.isSignedIn() || !/^\d+$/.test(cleanId)) {
      return of({ success: false });
    }
    return this.http.delete<void>(`${this.apiOrigin}/api/customer/reviews/${cleanId}`, {
      headers: this.customerAuth.authorizationHeaders()
    }).pipe(
      map(() => ({ success: true })),
      catchError(() => of({ success: false }))
    );
  }

  /**
   * Marks a review as helpful on the server. The browser remembers which reviews this visitor
   * has already voted on so the button can't be clicked repeatedly.
   */
  markHelpful(reviewId: string | number): Observable<{ helpfulCount: number; alreadyVoted: boolean }> {
    if (!this.isBrowser()) return of({ helpfulCount: 0, alreadyVoted: false });
    const idStr = String(reviewId);

    let votedList: string[] = [];
    try {
      const raw = localStorage.getItem(HELPFUL_STORAGE_KEY);
      if (raw) votedList = JSON.parse(raw);
    } catch {
      votedList = [];
    }
    if (votedList.includes(idStr)) {
      return of({ helpfulCount: -1, alreadyVoted: true });
    }

    return this.http.post<any>(`${this.apiOrigin}/api/reviews/${encodeURIComponent(idStr)}/helpful`, {}).pipe(
      map(res => {
        votedList.push(idStr);
        try {
          localStorage.setItem(HELPFUL_STORAGE_KEY, JSON.stringify(votedList));
        } catch {
          /* ignore */
        }
        return { helpfulCount: Number(res?.helpfulCount ?? 0), alreadyVoted: false };
      }),
      catchError(() => of({ helpfulCount: -1, alreadyVoted: false }))
    );
  }
}
