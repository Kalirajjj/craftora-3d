import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { Offer } from '../models/offer.model';
import { AppConfigService } from './app-config.service';
import { AdminAuthService } from './admin-auth.service';
import { CustomerAuthService } from './customer-auth.service';

/** Old browser-only offer store. Removed on startup; offers now live on the server. */
const LEGACY_OFFERS_KEY = 'craftora_offers';

export interface CouponCheck {
  valid: boolean;
  offer?: Offer;
  discount: number;
  isFreeDelivery: boolean;
  message: string;
}

/**
 * Offers and coupon codes are stored on the server, so every customer sees the same offers and
 * the admin's changes reach the shop immediately. Coupon checks here are a preview for the UI;
 * the server recalculates the real discount at checkout.
 */
@Injectable({
  providedIn: 'root'
})
export class OfferService {
  private platformId = inject(PLATFORM_ID);
  private http = inject(HttpClient);
  private config = inject(AppConfigService);
  private adminAuth = inject(AdminAuthService);
  private customerAuth = inject(CustomerAuthService);

  constructor() {
    if (this.isBrowser()) {
      try {
        localStorage.removeItem(LEGACY_OFFERS_KEY);
      } catch {
        /* storage unavailable */
      }
    }
  }

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  private get api(): string {
    return this.config.apiGatewayUrl;
  }

  private toOffer(raw: any): Offer {
    return {
      id: String(raw?.id ?? ''),
      title: raw?.title || '',
      code: raw?.code || '',
      description: raw?.description || '',
      type: raw?.type || 'FLAT_DISCOUNT',
      targetAudience: raw?.targetAudience || 'ALL_CUSTOMERS',
      discountAmount: Number(raw?.discountAmount || 0),
      minOrderAmount: Number(raw?.minOrderAmount || 0),
      bannerImageUrl: raw?.bannerImageUrl || '',
      badgeText: raw?.badgeText || '',
      buttonText: raw?.buttonText || 'Shop Now',
      buttonLink: raw?.buttonLink || '/shop',
      active: Boolean(raw?.active),
      highlightColor: raw?.highlightColor || undefined,
      bannerHtml: raw?.bannerHtml || '',
      createdAt: raw?.createdAt || ''
    };
  }

  /** Admin: every offer, active or not. */
  getOffers(): Observable<Offer[]> {
    if (!this.isBrowser()) return of([]);
    return this.http.get<any[]>(`${this.api}/api/admin/offers`, { headers: this.adminAuth.authorizationHeaders() }).pipe(
      map(list => (list || []).map(o => this.toOffer(o))),
      catchError(err => {
        console.error('Could not load offers:', err);
        return of([]);
      })
    );
  }

  /** Public: active offers for banners, the cart and checkout. */
  getActiveOffers(): Observable<Offer[]> {
    if (!this.isBrowser()) return of([]);
    return this.http.get<any[]>(`${this.api}/api/offers`).pipe(
      map(list => (list || []).map(o => this.toOffer(o))),
      catchError(() => of([]))
    );
  }

  getOfferById(id: string): Observable<Offer | null> {
    return this.getOffers().pipe(map(list => list.find(o => o.id === id) || null));
  }

  saveOffer(offerData: Partial<Offer>): Observable<Offer | null> {
    const body = {
      title: offerData.title,
      code: (offerData.code || '').toUpperCase().trim(),
      description: offerData.description || '',
      type: offerData.type || 'FLAT_DISCOUNT',
      targetAudience: offerData.targetAudience || 'ALL_CUSTOMERS',
      discountAmount: Number(offerData.discountAmount) || 0,
      minOrderAmount: Number(offerData.minOrderAmount) || 0,
      bannerImageUrl: offerData.bannerImageUrl || '',
      badgeText: offerData.badgeText || '',
      buttonText: offerData.buttonText || 'Shop Now',
      buttonLink: offerData.buttonLink || '/shop',
      highlightColor: offerData.highlightColor || '#00A896',
      bannerHtml: offerData.bannerHtml || '',
      active: offerData.active !== undefined ? offerData.active : true
    };
    const headers = this.adminAuth.authorizationHeaders();
    const request$ = offerData.id
      ? this.http.put<any>(`${this.api}/api/admin/offers/${offerData.id}`, body, { headers })
      : this.http.post<any>(`${this.api}/api/admin/offers`, body, { headers });
    return request$.pipe(
      map(o => this.toOffer(o)),
      catchError(err => {
        console.error('Could not save offer:', err);
        return of(null);
      })
    );
  }

  toggleOfferStatus(id: string): Observable<Offer | null> {
    return this.getOfferById(id).pipe(
      switchMap(current => {
        if (!current) return of(null);
        return this.http.patch<any>(`${this.api}/api/admin/offers/${id}/active`, { active: !current.active }, {
          headers: this.adminAuth.authorizationHeaders()
        }).pipe(
          map(o => this.toOffer(o)),
          catchError(() => of(null))
        );
      })
    );
  }

  deleteOffer(id: string): Observable<boolean> {
    return this.http.delete(`${this.api}/api/admin/offers/${id}`, { headers: this.adminAuth.authorizationHeaders() }).pipe(
      map(() => true),
      catchError(() => of(false))
    );
  }

  /**
   * Asks the server whether a coupon applies to this subtotal (including first-order checks
   * against the customer's real order history).
   */
  validateCouponCode(code: string, subtotal: number): Observable<CouponCheck> {
    if (!code || !code.trim()) {
      return of({ valid: false, discount: 0, isFreeDelivery: false, message: 'Please enter a coupon code.' });
    }
    return this.http.post<any>(`${this.api}/api/offers/validate`, { code: code.trim().toUpperCase(), subtotal }, {
      headers: this.customerAuth.authorizationHeaders()
    }).pipe(
      map(res => ({
        valid: Boolean(res?.valid),
        offer: res?.offer ? this.toOffer(res.offer) : undefined,
        discount: Number(res?.discount || 0),
        isFreeDelivery: Boolean(res?.isFreeDelivery),
        message: res?.message || (res?.valid ? 'Offer applied!' : 'This coupon cannot be applied.')
      })),
      catchError(() => of({
        valid: false,
        discount: 0,
        isFreeDelivery: false,
        message: 'Could not check this coupon right now. Please try again.'
      }))
    );
  }
}
