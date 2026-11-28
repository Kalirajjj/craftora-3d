import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { StoreSetting } from '../models/store-setting.model';
import { AdminAuthService } from './admin-auth.service';
import { AppConfigService } from './app-config.service';
import { isStateInList, readableStateList, stateKeys } from '../utils/indian-states';

/**
 * Store settings from Admin → Store settings. The storefront reads the public ones (free delivery
 * amount, delivery charges); the server uses the same values when it prices an order.
 */
@Injectable({ providedIn: 'root' })
export class StoreSettingsService {
  private http = inject(HttpClient);
  private adminAuth = inject(AdminAuthService);
  private config = inject(AppConfigService);
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Standard delivery is free from this cart subtotal (₹). Setting: FREE_DELIVERY. */
  readonly freeDeliveryMin = signal(299);
  /** Setting: STANDARD_DELIVERY_FEE. */
  readonly standardDeliveryFee = signal(99);
  /** Setting: EXPRESS_DELIVERY_FEE. */
  readonly expressDeliveryFee = signal(199);

  /** Every public setting by code (text values such as CONTACT_EMAIL). Defaults until loaded. */
  private readonly values = signal<Record<string, string>>({
    BUSINESS_NAME: 'Craftora 3D',
    CONTACT_EMAIL: 'craftora3d@gmail.com',
    CONTACT_PHONE: '+91 93614 16827',
    BUSINESS_CITY: 'Chennai',
    BUSINESS_STATE: 'Tamil Nadu',
    DAMAGE_REPORT_DAYS: '3',
    DISPATCH_DAYS: '3',
    COD_STATES: 'Tamil Nadu, Puducherry',
    STORE_ONLINE: 'true',
    STORE_BACK_ONLINE_AT: '',
    GIFT_WRAP_FEE: '25',
    STORE_OFFLINE_MESSAGE: "Sorry, we're not taking orders today. You can still browse and add items to your cart, and place your order when we're back."
  });

  readonly businessName = computed(() => this.text('BUSINESS_NAME'));
  readonly contactEmail = computed(() => this.text('CONTACT_EMAIL'));
  readonly contactPhone = computed(() => this.text('CONTACT_PHONE'));
  /** Phone as digits for tel: and WhatsApp links, e.g. 919361416827. */
  readonly phoneDigits = computed(() => this.contactPhone().replace(/\D/g, ''));
  readonly businessCity = computed(() => this.text('BUSINESS_CITY'));
  readonly businessState = computed(() => this.text('BUSINESS_STATE'));
  readonly damageReportDays = computed(() => Number(this.text('DAMAGE_REPORT_DAYS')) || 3);
  readonly dispatchDays = computed(() => Number(this.text('DISPATCH_DAYS')) || 3);

  /** Gift wrap charge per wrapped item (setting GIFT_WRAP_FEE). */
  readonly giftWrapFee = computed(() => {
    const n = Number(this.text('GIFT_WRAP_FEE'));
    return Number.isFinite(n) && n >= 0 ? n : 25;
  });

  /** False while the owner has paused orders (setting STORE_ONLINE, switched from the admin dashboard). */
  readonly storeOnline = computed(() => {
    if ((this.values()['STORE_ONLINE'] ?? 'true').trim().toLowerCase() !== 'false') return true;
    const back = this.backOnlineAt();
    return !!back && back.getTime() <= Date.now(); // opens again by itself at the back-online time
  });
  /** When the store opens again (setting STORE_BACK_ONLINE_AT), or null. */
  readonly backOnlineAt = computed(() => {
    const v = (this.values()['STORE_BACK_ONLINE_AT'] || '').trim();
    const d = v ? new Date(v) : null;
    return d && !isNaN(d.getTime()) ? d : null;
  });
  /** e.g. "Sat, 29 Nov at 10:00 AM" */
  readonly backOnlineLabel = computed(() => formatBackOnline(this.backOnlineAt()));
  /** Message shown on the home page, cart, product page and checkout while the store is offline. */
  readonly offlineMessage = computed(() => {
    const base = this.text('STORE_OFFLINE_MESSAGE') || "Sorry, we're not taking orders right now.";
    const when = this.backOnlineLabel();
    return when ? `${base} We'll be back on ${when}.` : base;
  });

  /** States where Cash on Delivery is offered (setting COD_STATES), e.g. "Tamil Nadu and Puducherry". */
  readonly codStatesLabel = computed(() => readableStateList(this.values()['COD_STATES'] ?? ''));
  readonly codEnabled = computed(() => stateKeys(this.values()['COD_STATES'] ?? '').size > 0);

  /** True when Cash on Delivery is offered for this delivery state (any spelling: TN, Tamilnadu…). */
  isCodState(state: string | null | undefined): boolean {
    return isStateInList(state, this.values()['COD_STATES'] ?? '');
  }

  /** Text value of a public setting ('' when unknown). */
  text(code: string): string {
    return (this.values()[code] ?? '').trim();
  }

  private loaded = false;

  private get api(): string {
    return this.config.apiGatewayUrl;
  }

  /** Loads the public settings once per visit (safe to call from many places). */
  load(force = false): void {
    if (!this.isBrowser || (this.loaded && !force)) return;
    this.loaded = true;
    this.http.get<StoreSetting[]>(`${this.api}/api/settings/public`).subscribe({
      next: list => this.applyPublic(list || []),
      error: () => { this.loaded = false; } // keep defaults; try again next time
    });
  }

  private applyPublic(list: StoreSetting[]): void {
    const num = (code: string): number | null => {
      const s = list.find(x => x.code === code);
      const n = s ? Number(s.value) : NaN;
      return Number.isFinite(n) ? n : null;
    };
    const free = num('FREE_DELIVERY');
    const std = num('STANDARD_DELIVERY_FEE');
    const exp = num('EXPRESS_DELIVERY_FEE');
    if (free !== null) this.freeDeliveryMin.set(free);
    if (std !== null) this.standardDeliveryFee.set(std);
    if (exp !== null) this.expressDeliveryFee.set(exp);
    const map = { ...this.values() };
    for (const s of list) {
      if (s?.code && s.value != null && (String(s.value).trim() || s.code === 'COD_STATES' || s.code === 'STORE_BACK_ONLINE_AT')) map[s.code] = String(s.value);
    }
    this.values.set(map);
  }

  // ---- Admin ----

  getAll(): Observable<StoreSetting[]> {
    return this.http.get<StoreSetting[]>(`${this.api}/api/admin/settings`, { headers: this.adminAuth.authorizationHeaders() });
  }

  create(setting: Partial<StoreSetting>): Observable<StoreSetting> {
    return this.http.post<StoreSetting>(`${this.api}/api/admin/settings`, setting, { headers: this.adminAuth.authorizationHeaders() });
  }

  update(code: string, setting: Partial<StoreSetting>): Observable<StoreSetting> {
    return this.http.put<StoreSetting>(`${this.api}/api/admin/settings/${encodeURIComponent(code)}`, setting,
      { headers: this.adminAuth.authorizationHeaders() });
  }

  /** Admin dashboard switch: store online, or offline until backOnlineAt (ISO time, required when going offline). */
  setStoreOnline(online: boolean, backOnlineAt?: string): Observable<StoreSetting> {
    return this.http.put<StoreSetting>(`${this.api}/api/admin/settings/store-online`, { online, backOnlineAt },
      { headers: this.adminAuth.authorizationHeaders() });
  }

  delete(code: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/api/admin/settings/${encodeURIComponent(code)}`,
      { headers: this.adminAuth.authorizationHeaders() });
  }
}

/** "Sat, 29 Nov at 10:00 AM" (adds the year when it isn't this year). */
export function formatBackOnline(d: Date | null): string {
  if (!d) return '';
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const day = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
  return `${day} at ${time}`;
}
