import { CustomizationValue, Product } from './product.model';

export interface CartItem {
  product: Product;
  quantity: number;
  selectedColor: string;
  /** Personalisation the customer entered (e.g. the name to print). */
  customization?: CustomizationValue[];
  /** Customer ticked "Gift wrap" for this product row (each unit is wrapped). */
  giftWrap?: boolean;
}

export interface CustomerInfo {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

export type OrderStatus = 
  | 'Pending' 
  | 'Confirmed' 
  | 'Printing' 
  | 'Shipped' 
  | 'Delivered' 
  | 'Cancelled'
  | 'Payment Failed'
  | 'Expired'
  | 'PENDING'
  | 'INVENTORY_RESERVED'
  | 'PAYMENT_PENDING'
  | 'PAYMENT_PROCESSING'
  | 'CONFIRMED'
  | 'PAYMENT_FAILED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'UNFULFILLABLE_REFUND_REQUIRED';

export type PaymentStatus = 
  | 'Paid' 
  | 'Prepaid' 
  | 'Pending' 
  | 'COD' 
  | 'Refund Pending' 
  | 'Refund Processed' 
  | 'Cancelled'
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'REFUND_PENDING'
  | 'REFUNDED'
  | 'COD_PENDING';

export interface CheckoutItemRequest {
  productId: number;
  quantity: number;
  selectedColor?: string;
  customization?: CustomizationValue[];
  /** Gift wrap this product row. */
  giftWrap?: boolean;
}

export interface CheckoutRequest {
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  /** Delivery contact number for the courier. */
  customerPhone: string;
  /** STANDARD or EXPRESS. The server calculates the shipping fee. */
  shippingMethod: 'STANDARD' | 'EXPRESS';
  /** Optional coupon code. The server calculates the discount. */
  couponCode?: string;
  /** ONLINE (Razorpay) or COD (Cash / UPI on Delivery). */
  paymentMethod?: 'ONLINE' | 'COD';
  /** Prices are never sent: the server looks them up from the product catalogue. */
  items: CheckoutItemRequest[];
  /** Delivery state; the server allows COD only for the COD_STATES store setting. */
  shippingState?: string;
}

export interface CheckoutResponse {
  orderId: number;
  orderStatus: string;
  paymentStatus: string;
  totalAmount: number;
  currency: string;
  paymentOrderId: string;
  reservationIds: number[];
  customerEmail: string;
  keyId?: string;
}

export interface PaymentVerificationRequest {
  orderId: number;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  razorpaySignature: string;
}

export interface PaymentVerificationResponse {
  success: boolean;
  orderId: number;
  paymentId: string;
  paymentOrderId: string;
  status: string;
  orderStatus: string;
  amount: number;
  currency: string;
}

export interface OrderTimelineEvent {
  status: OrderStatus;
  title: string;
  description?: string;
  timestamp: string;
  actor: 'Customer' | 'Admin' | 'System';
  reason?: string;
}

export interface Order {
  id: string;
  customerId?: number;
  items: CartItem[];
  customer: CustomerInfo;
  subtotal: number;
  deliveryFee: number;
  discount?: number;
  appliedCoupon?: string;
  /** Items gift wrapped and the charge for it. */
  giftWrapCount?: number;
  giftWrapFee?: number;
  total: number;
  refundId?: string;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: string;
  transactionId?: string;
  paymentOrderId?: string;
  createdAt: string;
  shippingMethod?: string;
  courierPartner?: string;
  trackingNumber?: string;
  estimatedDelivery?: string;
  cancellationReason?: string;
  cancelledBy?: 'Customer' | 'Admin';
  cancelledAt?: string;
  previousStatus?: OrderStatus;
  timeline?: OrderTimelineEvent[];
}

export interface CustomOrderRequest {
  id?: number;
  referenceCode?: string;
  name: string;
  email: string;
  phone: string;
  productType: string;
  description: string;
  preferredColor: string;
  quantity: number;
  requiredDate: string;
  additionalNotes?: string;
  fileName?: string;
  attachmentName?: string;
  status?: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  attachmentUrl?: string;
  createdAt?: string;
  deleted?: boolean;
  deletedAt?: string;
}

export interface QuoteTrackingResult {
  referenceCode: string;
  productType: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  createdAt: string;
  requiredDate: string | null;
}
