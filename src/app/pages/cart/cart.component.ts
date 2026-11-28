import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { OfferService } from '../../services/offer.service';
import { StoreSettingsService } from '../../services/store-settings.service';
import { Offer } from '../../models/offer.model';
import { CartItem } from '../../models/order.model';
import { CustomizationValue, customizationLabel } from '../../models/product.model';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './cart.component.html',
  styleUrls: ['./cart.component.css']
})
export class CartComponent implements OnInit {
  cartService = inject(CartService);
  private offerService = inject(OfferService);
  /** Store offline: checkout is paused, the cart still works. */
  readonly storeSettings = inject(StoreSettingsService);

  couponInput: string = '';
  availableOffers: Offer[] = [];

  ngOnInit(): void {
    this.storeSettings.load(true);
    this.offerService.getActiveOffers().subscribe(offers => {
      this.availableOffers = offers || [];
    });
  }

  increase(item: CartItem): void {
    this.cartService.updateQuantity(item.product.id, item.selectedColor, 1, item.customization);
  }

  decrease(item: CartItem): void {
    this.cartService.updateQuantity(item.product.id, item.selectedColor, -1, item.customization);
  }

  remove(item: CartItem): void {
    this.cartService.removeFromCart(item.product.id, item.selectedColor, item.customization);
  }

  labelFor(value: CustomizationValue): string {
    return customizationLabel(value);
  }

  trackLine(item: CartItem): string {
    return item.product.id + '-' + item.selectedColor + '-' + (item.customization || []).map(c => (c.unit || '') + c.label + '=' + c.value).join('|');
  }

  applyCoupon(code?: string): void {
    const codeToApply = code || this.couponInput;
    if (!codeToApply || !codeToApply.trim()) return;
    this.couponInput = codeToApply.trim().toUpperCase();
    this.cartService.applyCoupon(this.couponInput);
  }

  removeCoupon(): void {
    this.cartService.removeCoupon();
    this.couponInput = '';
  }
}
