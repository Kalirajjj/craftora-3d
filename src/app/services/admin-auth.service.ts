import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';
import { AppConfigService } from './app-config.service';

/**
 * What's kept in sessionStorage after signing in: a revocable session token, never the password.
 * (Older versions stored "authHeader" = the Basic-encoded password; those entries are ignored.)
 */
interface AdminSession {
  username: string;
  token: string;
  expiresAt: string;
}

@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  private http = inject(HttpClient);
  private config = inject(AppConfigService);
  private get sessionUrl(): string {
    return `${this.config.apiGatewayUrl}/api/admin/session`;
  }
  private readonly storageKey = 'craftora_admin_session';

  readonly isLoggedIn = signal<boolean>(this.hasSession());

  /** Sends the password once; the server answers with a session token used for later requests. */
  login(username: string, password: string): Observable<void> {
    return this.http.post<{ token: string; username: string; expiresAt: string }>(this.sessionUrl, {
      username: username.trim(),
      password
    }).pipe(
      tap(res => {
        this.storeSession({ username: res.username, token: res.token, expiresAt: res.expiresAt });
        this.isLoggedIn.set(true);
      }),
      map(() => undefined)
    );
  }

  isAuthenticated(): boolean {
    return this.isLoggedIn();
  }

  getUsername(): string | null {
    return this.getSession()?.username || null;
  }

  authorizationHeaders(): HttpHeaders {
    const session = this.getSession();
    if (!session) return new HttpHeaders();
    return new HttpHeaders({ Authorization: `Bearer ${session.token}` });
  }

  logout(): void {
    // Revoke the token on the server too, so it can't be reused even if it was copied.
    const session = this.getSession();
    if (session) {
      this.http.delete(this.sessionUrl, { headers: new HttpHeaders({ Authorization: `Bearer ${session.token}` }) })
        .subscribe({ error: () => undefined });
    }
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(this.storageKey);
      }
    } catch {
      /* ignore storage errors */
    }
    this.isLoggedIn.set(false);
  }

  private hasSession(): boolean {
    return this.getSession() !== null;
  }

  private getSession(): AdminSession | null {
    try {
      if (typeof sessionStorage === 'undefined') return null;
      const raw = sessionStorage.getItem(this.storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AdminSession;
      if (!parsed?.token) return null;
      // Expired sessions count as signed out.
      if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private storeSession(session: AdminSession): void {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(this.storageKey, JSON.stringify(session));
      }
    } catch {
      /* ignore storage errors */
    }
  }

}
