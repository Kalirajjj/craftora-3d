import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import {
  Order,
  OrderStatus,
  PaymentStatus,
  OrderTimelineEvent,
  CartItem,
  CheckoutRequest,
  CheckoutResponse,
  PaymentVerificationRequest,
  PaymentVerificationResponse
} from '../models/order.model';
import { CustomerAuthService, CustomerProfile } from './customer-auth.service';
import { AdminAuthService } from './admin-auth.service';
import { AppConfigService } from './app-config.service';
import { getOptimizedImageUrl } from '../utils/cloudinary.util';

/** Old browser-only order store. Removed on startup so stale demo orders disappear. */
const LEGACY_STORAGE_KEY = 'craftora_orders';

type ActionResult = { success: boolean; order?: Order; message?: string };

/**
 * Orders always come from the backend. Nothing is stored or faked in the browser:
 * cancellations, status changes, courier details and refunds are all saved on the server.
 */
@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private platformId = inject(PLATFORM_ID);
  private http = inject(HttpClient);
  private customerAuth = inject(CustomerAuthService);
  private adminAuth = inject(AdminAuthService);
  private config = inject(AppConfigService);

  private get api(): string {
    return this.config.apiGatewayUrl;
  }

  constructor() {
    if (this.isBrowser()) {
      try {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        /* storage unavailable */
      }
    }
  }

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  // ---------------------------------------------------------------------------
  // Checkout & payment
  // ---------------------------------------------------------------------------

  checkout(request: CheckoutRequest, idempotencyKey: string): Observable<CheckoutResponse> {
    const headers = this.customerAuth.authorizationHeaders()
      .set('Idempotency-Key', idempotencyKey.trim());
    return this.http.post<CheckoutResponse>(`${this.api}/api/orders/checkout`, request, { headers });
  }

  verifyPayment(request: PaymentVerificationRequest): Observable<PaymentVerificationResponse> {
    return this.http.post<PaymentVerificationResponse>(`${this.api}/api/payments/verify`, request, {
      headers: this.customerAuth.authorizationHeaders()
    });
  }

  getPaymentStatus(orderId: number | string): Observable<{ orderId: number; status: string; paymentOrderId?: string; paymentId?: string; amount?: number; currency?: string }> {
    return this.http.get<any>(`${this.api}/api/payments/order/${orderId}/status`, {
      headers: this.customerAuth.authorizationHeaders()
    });
  }

  getPaymentConfig(): Observable<{ keyId: string; provider: string }> {
    return this.http.get<{ keyId: string; provider: string }>(`${this.api}/api/payments/config`);
  }

  // ---------------------------------------------------------------------------
  // Reading orders
  // ---------------------------------------------------------------------------

  getAllOrders(): Observable<Order[]> {
    if (!this.isBrowser() || !this.adminAuth.isAuthenticated()) return of([]);
    return this.http.get<any[]>(`${this.api}/api/admin/orders`, {
      headers: this.adminAuth.authorizationHeaders()
    }).pipe(
      // Errors are passed on so the admin sees "couldn't load" instead of a misleading "no orders".
      map(list => (Array.isArray(list) ? list : []).map(o => this.mapBackendOrderToFrontend(o)))
    );
  }

  getRecentOrders(): Observable<Order[]> {
    return this.getAllOrders();
  }

  getCustomerOrders(customer: CustomerProfile | null): Observable<Order[]> {
    if (!this.isBrowser() || !customer || !this.customerAuth.isSignedIn()) return of([]);
    return this.http.get<any[]>(`${this.api}/api/customer/orders`, {
      headers: this.customerAuth.authorizationHeaders()
    }).pipe(
      // Errors are passed on so the page can say "couldn't load" instead of "you have no orders".
      map(list => (Array.isArray(list) ? list : []).map(o => this.mapBackendOrderToFrontend(o)))
    );
  }

  getOrderById(orderId: string): Observable<Order | null> {
    if (!orderId || !this.isBrowser()) return of(null);
    const cleanId = orderId.trim().replace(/^#/, '');
    if (!/^\d+$/.test(cleanId)) return of(null);

    const headers = this.adminAuth.isAuthenticated()
      ? this.adminAuth.authorizationHeaders()
      : this.customerAuth.authorizationHeaders();
    if (!this.adminAuth.isAuthenticated() && !this.customerAuth.isSignedIn()) return of(null);

    return this.http.get<any>(`${this.api}/api/orders/${cleanId}`, { headers }).pipe(
      map(o => this.mapBackendOrderToFrontend(o)),
      catchError(() => of(null))
    );
  }

  // ---------------------------------------------------------------------------
  // Changing orders (all saved on the server)
  // ---------------------------------------------------------------------------

  /** Mirrors the server rule: customers can cancel until production starts. */
  canCustomerCancel(status: OrderStatus): { allowed: boolean; reasonMessage?: string } {
    if (status === 'Pending' || status === 'Confirmed') {
      return { allowed: true };
    }
    if (status === 'Printing') {
      return { allowed: false, reasonMessage: 'This order can no longer be cancelled because production has started.' };
    }
    if (status === 'Shipped') {
      return { allowed: false, reasonMessage: 'This order can no longer be cancelled because it has already been shipped.' };
    }
    if (status === 'Delivered') {
      return { allowed: false, reasonMessage: 'This order has been delivered and cannot be cancelled.' };
    }
    if (status === 'Cancelled' || status === 'Expired' || status === 'Payment Failed') {
      return { allowed: false, reasonMessage: 'This order is already closed.' };
    }
    return { allowed: false, reasonMessage: 'Order cannot be cancelled at this time.' };
  }

  cancelOrder(orderId: string, cancelledBy: 'Customer' | 'Admin', reason?: string): Observable<ActionResult> {
    const id = String(orderId).trim().replace(/^#/, '');
    if (cancelledBy === 'Admin') {
      return this.adminPatch(`${this.api}/api/admin/orders/${id}/status`, { orderStatus: 'CANCELLED', note: reason || '' }, 'Order cancelled');
    }
    return this.http.post<any>(`${this.api}/api/customer/orders/${id}/cancel`, { reason: reason || '' }, {
      headers: this.customerAuth.authorizationHeaders()
    }).pipe(
      map(o => ({ success: true, order: this.mapBackendOrderToFrontend(o), message: 'Order successfully cancelled' })),
      catchError(err => of({ success: false, message: this.errorMessage(err, 'Failed to cancel order') }))
    );
  }

  /** Admin moves an order through production: Printing, Shipped, Delivered (or Cancelled). */
  updateOrderStatus(orderId: string, newStatus: OrderStatus, _changedBy: string = 'Admin', note?: string): Observable<ActionResult> {
    const backendStatus = this.toBackendStatus(newStatus);
    if (!backendStatus) {
      return of({
        success: false,
        message: 'Only Printing, Shipped, Delivered or Cancelled can be set by hand. Payment statuses update automatically.'
      });
    }
    const id = String(orderId).trim().replace(/^#/, '');
    return this.adminPatch(`${this.api}/api/admin/orders/${id}/status`, { orderStatus: backendStatus, note: note || '' }, `Status updated to ${newStatus}`);
  }

  updateOrderLogistics(
    orderId: string,
    logistics: { courierPartner?: string; trackingNumber?: string; estimatedDelivery?: string; shippingMethod?: string }
  ): Observable<{ success: boolean; order?: Order; message?: string }> {
    const id = String(orderId).trim().replace(/^#/, '');
    return this.adminPatch(`${this.api}/api/admin/orders/${id}/logistics`, logistics, 'Shipping details saved');
  }

  /**
   * Refunds a cancelled paid order through Razorpay. Only 'Refund Processed' is supported:
   * the server performs the real refund and records Razorpay's refund id.
   */
  updatePaymentStatus(orderId: string, paymentStatus: PaymentStatus, _transactionId?: string): Observable<ActionResult> {
    if (paymentStatus !== 'Refund Processed') {
      return of({ success: false, message: 'Payment statuses update automatically.' });
    }
    const id = String(orderId).trim().replace(/^#/, '');
    return this.http.post<any>(`${this.api}/api/admin/orders/${id}/refund`, {}, {
      headers: this.adminAuth.authorizationHeaders()
    }).pipe(
      map(o => ({ success: true, order: this.mapBackendOrderToFrontend(o), message: 'Refund issued through Razorpay' })),
      catchError(err => of({ success: false, message: this.errorMessage(err, 'Refund failed') }))
    );
  }

  private adminPatch(url: string, body: unknown, okMessage: string): Observable<ActionResult> {
    return this.http.patch<any>(url, body, { headers: this.adminAuth.authorizationHeaders() }).pipe(
      map(o => ({ success: true, order: this.mapBackendOrderToFrontend(o), message: okMessage })),
      catchError(err => of({ success: false, message: this.errorMessage(err, 'Update failed') }))
    );
  }

  private errorMessage(err: any, fallback: string): string {
    return err?.error?.message || err?.error?.error || (typeof err?.error === 'string' ? err.error : '') || err?.message || fallback;
  }

  // ---------------------------------------------------------------------------
  // Mapping between the backend's statuses and the labels the UI shows
  // ---------------------------------------------------------------------------

  private toBackendStatus(status: OrderStatus): string | null {
    switch (String(status).toUpperCase()) {
      case 'PRINTING': return 'PRINTING';
      case 'SHIPPED': return 'SHIPPED';
      case 'DELIVERED': return 'DELIVERED';
      case 'CANCELLED': return 'CANCELLED';
      default: return null;
    }
  }

  private toDisplayStatus(raw: string): OrderStatus {
    switch ((raw || '').toUpperCase()) {
      case 'CONFIRMED': return 'Confirmed';
      case 'PRINTING': return 'Printing';
      case 'SHIPPED': return 'Shipped';
      case 'DELIVERED': return 'Delivered';
      case 'CANCELLED':
      case 'UNFULFILLABLE_REFUND_REQUIRED': return 'Cancelled';
      case 'PAYMENT_FAILED': return 'Payment Failed';
      case 'EXPIRED': return 'Expired';
      default: return 'Pending'; // PENDING, INVENTORY_RESERVED, PAYMENT_PENDING, PAYMENT_PROCESSING
    }
  }

  private toDisplayPaymentStatus(raw: string): PaymentStatus {
    switch ((raw || '').toUpperCase()) {
      case 'PAID': return 'Paid';
      case 'COD_PENDING': return 'COD';
      case 'REFUND_PENDING': return 'Refund Pending';
      case 'REFUNDED': return 'Refund Processed';
      case 'FAILED':
      case 'CANCELLED':
      case 'EXPIRED': return 'Cancelled';
      default: return 'Pending';
    }
  }

  private mapBackendOrderToFrontend(backendOrder: any): Order {
    const items: CartItem[] = (backendOrder?.items || []).map((bi: any) => {
      const prodId = Number(bi.productId);
      // Image saved on the order item at checkout (placeholder only for very old orders)
      const image = this.absoluteImage(bi.productImage) || '/images/products/astronaut.svg';
      return {
        product: {
          id: prodId,
          name: bi.productName || `Product #${prodId}`,
          price: Number(bi.unitPrice || 0),
          description: '',
          image,
          imageUrl: image,
          images: []
        },
        quantity: bi.quantity || 1,
        selectedColor: bi.selectedColor || 'Default',
        ...(Array.isArray(bi.customization) && bi.customization.length ? { customization: bi.customization } : {}),
        ...(bi.giftWrap ? { giftWrap: true } : {})
      } as CartItem;
    });

    const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
    const rawStatus = String(backendOrder?.orderStatus || 'PENDING');
    const status = this.toDisplayStatus(rawStatus);

    let cancellationReason: string | undefined = backendOrder?.cancellationReason || undefined;
    if (!cancellationReason && rawStatus.toUpperCase() === 'UNFULFILLABLE_REFUND_REQUIRED') {
      cancellationReason = 'An item went out of stock before payment completed. A refund is due.';
    }

    const order: Order = {
      id: String(backendOrder?.id),
      items,
      customer: {
        fullName: backendOrder?.customerName || 'Customer',
        email: backendOrder?.customerEmail || '',
        phone: backendOrder?.customerPhone || '',
        address: backendOrder?.shippingAddress || '',
        city: '',
        state: '',
        pincode: ''
      },
      subtotal,
      deliveryFee: Number(backendOrder?.deliveryFee || 0),
      discount: Number(backendOrder?.discountAmount || 0) || undefined,
      appliedCoupon: backendOrder?.couponCode || undefined,
      giftWrapCount: Number(backendOrder?.giftWrapCount || 0) || undefined,
      giftWrapFee: Number(backendOrder?.giftWrapFee || 0) || undefined,
      total: Number(backendOrder?.totalAmount || 0),
      status,
      paymentStatus: this.toDisplayPaymentStatus(backendOrder?.paymentStatus),
      paymentOrderId: backendOrder?.paymentOrderId || undefined,
      transactionId: backendOrder?.paymentTransactionId || undefined,
      refundId: backendOrder?.refundId || undefined,
      shippingMethod: backendOrder?.shippingMethod === 'EXPRESS' ? 'Express Delivery' : (backendOrder?.shippingMethod ? 'Standard Delivery' : undefined),
      courierPartner: backendOrder?.courierPartner || undefined,
      trackingNumber: backendOrder?.trackingNumber || undefined,
      estimatedDelivery: backendOrder?.estimatedDelivery || undefined,
      cancellationReason,
      cancelledBy: backendOrder?.cancelledBy === 'Admin' ? 'Admin' : (backendOrder?.cancelledBy === 'Customer' ? 'Customer' : undefined),
      cancelledAt: backendOrder?.cancelledAt || undefined,
      createdAt: backendOrder?.createdAt || new Date().toISOString()
    };
    order.timeline = this.buildTimeline(order, backendOrder?.updatedAt);
    return order;
  }

  /** Product images may be stored as /uploads/... paths served by the API gateway. */
  private absoluteImage(url?: string): string | undefined {
    if (!url) return undefined;
    if (/^https?:\/\//i.test(url) || url.startsWith('/images/')) return getOptimizedImageUrl(url, 160);
    return this.api + (url.startsWith('/') ? url : '/' + url);
  }

  /** Builds the tracking timeline from the order's real status (no invented events). */
  private buildTimeline(order: Order, updatedAt?: string): OrderTimelineEvent[] {
    const last = updatedAt || order.createdAt;
    const list: OrderTimelineEvent[] = [
      { status: 'Pending', title: 'Order Placed', description: 'Order received.', timestamp: order.createdAt, actor: 'Customer' }
    ];
    const reached = (s: OrderStatus) => ['Confirmed', 'Printing', 'Shipped', 'Delivered'].indexOf(order.status) >= ['Confirmed', 'Printing', 'Shipped', 'Delivered'].indexOf(s);
    const inProgress = ['Confirmed', 'Printing', 'Shipped', 'Delivered'].includes(order.status);

    if (inProgress || order.paymentStatus === 'Refund Pending' || order.paymentStatus === 'Refund Processed') {
      if (order.paymentStatus !== 'Pending') {
        list.push({ status: 'Confirmed', title: 'Payment Confirmed', description: 'Payment received. Queued for production.', timestamp: last, actor: 'System' });
      }
    }
    if (inProgress && reached('Printing')) {
      list.push({ status: 'Printing', title: '3D Printing Started', description: 'Your order is being printed.', timestamp: last, actor: 'Admin' });
    }
    if (inProgress && reached('Shipped')) {
      list.push({
        status: 'Shipped',
        title: 'Dispatched',
        description: order.courierPartner
          ? `Handed over to ${order.courierPartner}${order.trackingNumber ? ' (tracking ' + order.trackingNumber + ')' : ''}.`
          : 'Handed over to the courier.',
        timestamp: last,
        actor: 'Admin'
      });
    }
    if (order.status === 'Delivered') {
      list.push({ status: 'Delivered', title: 'Order Delivered', description: 'Package delivered.', timestamp: last, actor: 'System' });
    }
    if (order.status === 'Cancelled') {
      list.push({
        status: 'Cancelled',
        title: order.cancelledBy === 'Admin' ? 'Cancelled by Craftora' : (order.cancelledBy === 'Customer' ? 'Cancelled by Customer' : 'Order Cancelled'),
        description: order.cancellationReason || 'Order cancelled.',
        timestamp: order.cancelledAt || last,
        actor: order.cancelledBy || 'System',
        reason: order.cancellationReason
      });
    }
    if (order.status === 'Payment Failed') {
      list.push({ status: 'Payment Failed', title: 'Payment Failed', description: 'The payment did not go through. No money was taken.', timestamp: last, actor: 'System' });
    }
    if (order.status === 'Expired') {
      list.push({ status: 'Expired', title: 'Payment Window Expired', description: 'Payment was not completed in time.', timestamp: last, actor: 'System' });
    }
    if (order.paymentStatus === 'Refund Processed') {
      list.push({
        status: order.status,
        title: 'Refund Processed',
        description: `Refunded to the original payment method${order.refundId ? ' (ref ' + order.refundId + ')' : ''}.`,
        timestamp: last,
        actor: 'System'
      });
    }
    return list;
  }
}
