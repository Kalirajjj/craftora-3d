import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AppConfigService } from './app-config.service';

export interface CustomerProfile { id: number; email: string; fullName: string; phone: string | null; verified: boolean; }
export interface CustomerQuote { referenceCode: string; productType: string; description: string; quantity: number; preferredColor: string | null; additionalNotes: string | null; status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'; createdAt: string; requiredDate: string | null; }
export interface CustomerAddress { id: number; label: string; recipientName: string; phone: string; addressLine1: string; addressLine2: string | null; city: string; state: string; pincode: string; defaultAddress: boolean; }

export interface AccountDeletionCheck {
  canDelete: boolean;
  openOrders: { id: number; status: string }[];
  openQuotes: { referenceCode: string; status: string }[];
}

@Injectable({ providedIn: 'root' })
export class CustomerAuthService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);
  private get api(): string {
    return `${this.config.apiGatewayUrl}/api/customer`;
  }
  private readonly tokenKey = 'craftora_customer_token';
  private readonly profileKey = 'craftora_customer_profile';
  readonly token = signal<string | null>(this.read(this.tokenKey));
  readonly customer = signal<CustomerProfile | null>(this.readProfile());
  isSignedIn(): boolean { return Boolean(this.token()); }
  authorizationHeaders(): HttpHeaders { return this.token() ? new HttpHeaders({ Authorization: `Bearer ${this.token()}` }) : new HttpHeaders(); }

  register(payload: { email: string; password?: string; fullName: string; phone: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/auth/register`, payload);
  }
  login(email: string, password: string): Observable<{ token: string; customer: CustomerProfile }> {
    return this.http.post<{ token: string; customer: CustomerProfile }>(`${this.api}/auth/login`, { email, password }).pipe(tap(result => {
      this.token.set(result.token); this.customer.set(result.customer);
      this.store(this.tokenKey, result.token); this.store(this.profileKey, JSON.stringify(result.customer));
    }));
  }
  /** Email link page: name and email of the account the link belongs to. */
  registrationInfo(token: string): Observable<{ fullName: string; email: string }> {
    return this.http.post<{ fullName: string; email: string }>(`${this.api}/auth/registration-info`, { token });
  }
  /** Email link page: set the password, confirm the account and sign in. */
  completeRegistration(token: string, password: string): Observable<{ token: string; customer: CustomerProfile }> {
    return this.http.post<{ token: string; customer: CustomerProfile }>(`${this.api}/auth/complete-registration`, { token, password }).pipe(tap(result => {
      this.token.set(result.token); this.customer.set(result.customer);
      this.store(this.tokenKey, result.token); this.store(this.profileKey, JSON.stringify(result.customer));
    }));
  }
  verify(token: string): Observable<{ message: string }> { return this.http.post<{ message: string }>(`${this.api}/auth/verify`, { token }); }
  resendVerification(email: string): Observable<{ message: string }> { return this.http.post<{ message: string }>(`${this.api}/auth/resend-verification`, { email }); }
  forgotPassword(email: string): Observable<{ message: string }> { return this.http.post<{ message: string }>(`${this.api}/auth/forgot-password`, { email }); }
  resetPassword(token: string, password: string): Observable<{ message: string }> { return this.http.post<{ message: string }>(`${this.api}/auth/reset-password`, { token, password }); }
  getProfile(): Observable<CustomerProfile> { return this.http.get<CustomerProfile>(`${this.api}/profile`, { headers: this.authorizationHeaders() }).pipe(tap(profile => this.setProfile(profile))); }
  updateProfile(fullName: string, phone: string): Observable<CustomerProfile> {
    return this.http.put<CustomerProfile>(`${this.api}/profile`, { fullName, phone }, { headers: this.authorizationHeaders() }).pipe(tap(profile => this.setProfile(profile)));
  }
  getQuotes(): Observable<CustomerQuote[]> { return this.http.get<CustomerQuote[]>(`${this.api}/quotes`, { headers: this.authorizationHeaders() }); }
  getAddresses(): Observable<CustomerAddress[]> { return this.http.get<CustomerAddress[]>(`${this.api}/addresses`, { headers: this.authorizationHeaders() }); }
  addAddress(address: Omit<CustomerAddress, 'id'>): Observable<CustomerAddress> { return this.http.post<CustomerAddress>(`${this.api}/addresses`, address, { headers: this.authorizationHeaders() }); }
  /** Can this customer delete their account? (no order / custom print request in progress) */
  accountDeletionCheck(): Observable<AccountDeletionCheck> {
    return this.http.get<AccountDeletionCheck>(`${this.api}/orders/deletion-check`, { headers: this.authorizationHeaders() });
  }
  /** Permanently deletes the signed-in customer's account. */
  deleteAccount(): Observable<void> {
    return this.http.delete<void>(`${this.api}/account`, { headers: this.authorizationHeaders() });
  }
  deleteAddress(id: number): Observable<void> { return this.http.delete<void>(`${this.api}/addresses/${id}`, { headers: this.authorizationHeaders() }); }
  setDefaultAddress(id: number): Observable<CustomerAddress[]> { return this.http.put<CustomerAddress[]>(`${this.api}/addresses/${id}/default`, {}, { headers: this.authorizationHeaders() }); }
  private readonly logoutListeners: (() => void)[] = [];

  onLogout(listener: () => void): void {
    this.logoutListeners.push(listener);
  }

  logout(): void {
    this.http.post(`${this.api}/auth/logout`, {}, { headers: this.authorizationHeaders() }).subscribe({ error: () => undefined });
    this.token.set(null); this.customer.set(null); this.store(this.tokenKey, null); this.store(this.profileKey, null);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('craftora_saved_addresses');
      }
    } catch { }
    for (const listener of this.logoutListeners) {
      try { listener(); } catch { }
    }
  }
  private setProfile(profile: CustomerProfile): void { this.customer.set(profile); this.store(this.profileKey, JSON.stringify(profile)); }
  private read(key: string): string | null {
    try {
      if (typeof localStorage !== 'undefined') {
        const val = localStorage.getItem(key);
        if (val) return val;
      }
      return typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(key);
    } catch { return null; }
  }
  private readProfile(): CustomerProfile | null { try { const profile = this.read(this.profileKey); return profile ? JSON.parse(profile) as CustomerProfile : null; } catch { return null; } }
  private store(key: string, value: string | null): void {
    try {
      if (typeof localStorage !== 'undefined') {
        if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value);
      }
      if (typeof sessionStorage !== 'undefined') {
        if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value);
      }
    } catch { /* storage can be unavailable in private browsing */ }
  }
}
