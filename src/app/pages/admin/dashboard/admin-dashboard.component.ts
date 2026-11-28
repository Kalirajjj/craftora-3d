import { FormsModule } from '@angular/forms';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ProductService } from '../../../services/product.service';
import { ContactMessageService } from '../../../services/contact-message.service';
import { CustomRequestService } from '../../../services/custom-request.service';
import { AdminUserService } from '../../../services/admin-user.service';
import { AdminAuthService } from '../../../services/admin-auth.service';
import { ContactMessage } from '../../../models/contact-message.model';
import { StoreSettingsService, formatBackOnline } from '../../../services/store-settings.service';
import { StoreSetting } from '../../../models/store-setting.model';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.css']
})
export class AdminDashboardComponent implements OnInit {
  private productsApi = inject(ProductService);
  private messagesApi = inject(ContactMessageService);
  private customRequestsApi = inject(CustomRequestService);
  private adminUsersApi = inject(AdminUserService);
  private auth = inject(AdminAuthService);
  private storeSettings = inject(StoreSettingsService);

  /** Store on/off switch (setting STORE_ONLINE). null = not loaded yet. */
  storeOnline: boolean | null = null;
  private storeOnlineSetting: StoreSetting | null = null;
  isSwitchingStore = false;
  /** Confirm popup before switching the store on/off. */
  showStoreConfirm = false;

  /** When the store comes back (shown on the pill), from STORE_BACK_ONLINE_AT. */
  backOnlineAt: Date | null = null;
  /** Popup field (datetime-local value) for "back online at". */
  backOnlineInput = '';

  get backOnlineLabel(): string {
    return formatBackOnline(this.backOnlineAt);
  }

  get backOnlineInputValid(): boolean {
    const d = this.backOnlineInput ? new Date(this.backOnlineInput) : null;
    return !!d && !isNaN(d.getTime()) && d.getTime() > Date.now();
  }

  get backOnlinePreview(): string {
    return this.backOnlineInputValid ? formatBackOnline(new Date(this.backOnlineInput)) : '';
  }

  /** Earliest choice in the date-time picker (now). */
  get minBackOnline(): string {
    return toLocalInput(new Date(Date.now() + 5 * 60000));
  }

  /** Quick picks in the popup. */
  pickBackOnline(kind: 'hours2' | 'tomorrow' | 'dayAfter'): void {
    const d = new Date();
    if (kind === 'hours2') {
      d.setHours(d.getHours() + 2, 0, 0, 0);
    } else {
      d.setDate(d.getDate() + (kind === 'tomorrow' ? 1 : 2));
      d.setHours(10, 0, 0, 0);
    }
    this.backOnlineInput = toLocalInput(d);
  }

  get offlineMessagePreview(): string {
    return this.storeSettings.offlineMessage();
  }
  storeSwitchError = '';

  today = new Date();
  isLoading = true;
  adminUsername = '';

  // Metrics
  productCount = 0;
  unreadMessagesCount = 0;
  totalMessagesCount = 0;
  quoteRequestCount = 0;
  pendingQuotesCount = 0;
  adminUserCount = 0;

  // Recent Inquiries
  recentMessages: ContactMessage[] = [];

  ngOnInit(): void {
    this.adminUsername = this.auth.getUsername() || 'Admin';
    this.loadDashboardData();
    this.loadStoreStatus();
  }

  loadStoreStatus(): void {
    this.storeSettings.getAll().subscribe({
      next: list => {
        this.storeOnlineSetting = (list || []).find(s => s.code === 'STORE_ONLINE') || null;
        const backValue = (list || []).find(s => s.code === 'STORE_BACK_ONLINE_AT')?.value || '';
        const back = backValue ? new Date(backValue) : null;
        this.backOnlineAt = back && !isNaN(back.getTime()) ? back : null;
        const switchedOff = this.storeOnlineSetting ? this.storeOnlineSetting.value === 'false' : false;
        // Past the back-online time the store is open again by itself.
        this.storeOnline = !switchedOff || (!!this.backOnlineAt && this.backOnlineAt.getTime() <= Date.now());
      },
      error: () => {
        this.storeSwitchError = 'Could not load the store status. Rebuild and restart the order service if this keeps happening.';
      }
    });
  }

  /** Online = customers can order. Offline = they can browse and add to cart, but not order. */
  toggleStore(): void {
    if (this.storeOnline === null || this.isSwitchingStore) return;
    this.storeSwitchError = '';
    if (this.storeOnline) this.pickBackOnline('tomorrow'); // sensible default; the owner can change it
    this.showStoreConfirm = true;
  }

  cancelStoreSwitch(): void {
    if (!this.isSwitchingStore) this.showStoreConfirm = false;
  }

  confirmStoreSwitch(): void {
    if (this.storeOnline === null || this.isSwitchingStore) return;
    const goOnline = !this.storeOnline;
    if (!goOnline && !this.backOnlineInputValid) return;
    const backIso = goOnline ? undefined : new Date(this.backOnlineInput).toISOString();
    this.isSwitchingStore = true;
    this.storeSwitchError = '';
    this.storeSettings.setStoreOnline(goOnline, backIso).subscribe({
      next: saved => {
        this.storeOnlineSetting = saved;
        this.storeOnline = saved.value !== 'false';
        this.backOnlineAt = goOnline ? null : new Date(backIso as string);
        this.isSwitchingStore = false;
        this.showStoreConfirm = false;
        this.storeSettings.load(true);
      },
      error: err => {
        this.isSwitchingStore = false;
        this.showStoreConfirm = false;
        this.storeSwitchError = err?.error?.detail || err?.error?.message || 'Could not change the store status. Please try again.';
      }
    });
  }

  loadDashboardData(): void {
    this.isLoading = true;

    forkJoin({
      products: this.productsApi.getProducts().pipe(catchError(() => of([]))),
      messages: this.messagesApi.getAdminMessages('ALL').pipe(catchError(() => of({ messages: [], totalCount: 0, unreadCount: 0, readCount: 0 }))),
      quotes: this.customRequestsApi.getRequests().pipe(catchError(() => of([]))),
      admins: this.adminUsersApi.getAll().pipe(catchError(() => of([])))
    }).subscribe({
      next: ({ products, messages, quotes, admins }) => {
        this.productCount = products.length;

        const allMessages = messages.messages || [];
        this.totalMessagesCount = messages.totalCount ?? allMessages.length;
        this.unreadMessagesCount = messages.unreadCount ?? allMessages.filter(m => !(m.isRead ?? m.read)).length;
        this.recentMessages = allMessages.slice(0, 4);
        this.messagesApi.setUnreadCount(this.unreadMessagesCount);

        this.quoteRequestCount = quotes.length;
        this.pendingQuotesCount = quotes.filter(q => q.status === 'PENDING').length;

        this.adminUserCount = admins.length;
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
      }
    });
  }

  isMessageRead(msg: ContactMessage): boolean {
    return Boolean(msg.isRead ?? msg.read);
  }

  getInitials(name: string): string {
    if (!name) return 'C';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return parts[0].substring(0, 2).toUpperCase();
  }
}

/** Date → value for <input type="datetime-local"> (local time, minutes). */
function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
