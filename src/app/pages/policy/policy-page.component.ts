import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StoreSettingsService } from '../../services/store-settings.service';

type PolicyKind = 'privacy' | 'terms' | 'refund' | 'shipping';

/**
 * Privacy, Terms, Refund & Cancellation and Shipping policy pages.
 * Business name, contact details, place, delivery amounts and day limits come from
 * Admin → Store settings, so the pages never show an out-of-date value.
 */
@Component({
  selector: 'app-policy-page',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './policy-page.component.html',
  styleUrls: ['./policy-page.component.css']
})
export class PolicyPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  readonly s = inject(StoreSettingsService);

  readonly updated = '25 November 2026';
  policy: PolicyKind = 'privacy';

  readonly links: { kind: PolicyKind; path: string; label: string }[] = [
    { kind: 'privacy', path: '/privacy-policy', label: 'Privacy' },
    { kind: 'terms', path: '/terms', label: 'Terms' },
    { kind: 'refund', path: '/refund-policy', label: 'Refund & Cancellation' },
    { kind: 'shipping', path: '/shipping-policy', label: 'Shipping & Delivery' }
  ];

  ngOnInit(): void {
    this.s.load();
    this.route.data.subscribe(d => (this.policy = (d['policy'] as PolicyKind) || 'privacy'));
  }

  get title(): string {
    return {
      privacy: 'Privacy Policy',
      terms: 'Terms & Conditions',
      refund: 'Refund & Cancellation Policy',
      shipping: 'Shipping & Delivery Policy'
    }[this.policy];
  }
}
