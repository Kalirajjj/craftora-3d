import { Component, OnInit, OnDestroy, inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductService } from '../../services/product.service';
import { Product } from '../../models/product.model';
import { Category } from '../../models/category.model';
import { ProductCardComponent } from '../../components/product-card/product-card.component';
import { Hero3dComponent } from '../../components/hero-3d/hero-3d.component';
import { OfferBannerFrameComponent } from '../../components/offer-banner-frame/offer-banner-frame.component';
import { OfferService } from '../../services/offer.service';
import { StoreSettingsService } from '../../services/store-settings.service';
import { Offer } from '../../models/offer.model';
import { ReviewService } from '../../services/review.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, ProductCardComponent, Hero3dComponent, OfferBannerFrameComponent],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit, OnDestroy {
  private productService = inject(ProductService);
  private offerService = inject(OfferService);
  /** FREE_DELIVERY amount for the delivery ribbon (Admin → Store settings). */
  readonly storeSettings = inject(StoreSettingsService);
  private reviewService = inject(ReviewService);
  private platformId = inject(PLATFORM_ID);

  featuredProducts: Product[] = [];
  /** Real, approved customer reviews (the section is hidden until there are some). */
  customerReviews: { name: string; quote: string; stars: number; productName: string; verified: boolean }[] = [];
  categories: Category[] = [];
  activeOffers: Offer[] = [];
  displayOffers: Offer[] = [];
  isLoading = true;
  copiedCode: string | null = null;

  // Auto-scroll Carousel State
  currentOfferIndex = 0;
  /** The carousel only slides (and repeats cards to loop) when there are 3+ offers. */
  get canSlide(): boolean { return this.activeOffers.length > 2; }
  noTransition = false;
  private isTransitioning = false;
  private loopLength = 0;
  private autoSlideTimer: any = null;

  private isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  get activeOfferIndex(): number {
    if (!this.activeOffers.length) return 0;
    return this.currentOfferIndex % this.activeOffers.length;
  }

  ngOnInit(): void {
    this.storeSettings.load();
    // 1. Safe load of active promotional offers for home banner strip
    this.offerService.getActiveOffers().subscribe({
      next: (offers) => {
        this.activeOffers = offers || [];
        this.setupDisplayOffers();
        if (this.canSlide) {
          this.startAutoSlide();
        }
      },
      error: (err) => console.error('Error loading offers:', err)
    });

    // 2. Safe load of featured products
    this.productService.getFeaturedProducts().subscribe({
      next: (products) => {
        this.featuredProducts = products || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading featured products:', err);
        this.isLoading = false;
      }
    });

    // 2b. Real customer reviews: the best approved review from up to 3 top-rated products
    this.loadCustomerReviews();

    // 3. Safe load of categories
    this.productService.getCategories().subscribe({
      next: (cats) => {
        this.categories = cats || [];
      },
      error: (err) => {
        console.error('Error loading categories:', err);
      }
    });
  }

  /**
   * Size of each tile in the "Shop by Category" mosaic (4 columns on desktop). The first category
   * is a large feature tile; the rest fill the space beside it and the rows below, and the last
   * row stretches so the mosaic never ends with gaps.
   */
  categoryTileSize(index: number): 'feature' | 'wide' | 'full' | 'single' {
    const n = this.categories.length;
    if (n === 1) return 'full';
    if (n === 2) return 'wide';
    if (index === 0) return 'feature';
    const rest = n - 1;
    if (index <= 4) {
      // The 2 x 2 block beside the feature tile.
      if (rest === 2) return 'wide';
      if (rest === 3) return index === 3 ? 'wide' : 'single';
      return 'single';
    }
    const below = rest - 4;
    const leftover = below % 4;
    const position = index - 5;
    const lastRowStart = below - leftover;
    if (leftover === 0 || position < lastRowStart) return 'single';
    if (leftover === 1) return 'full';
    if (leftover === 2) return 'wide';
    return position === lastRowStart ? 'wide' : 'single';
  }

  setupDisplayOffers(): void {
    if (!this.activeOffers || this.activeOffers.length === 0) {
      this.displayOffers = [];
      this.loopLength = 0;
      return;
    }

    // One or two offers: show each exactly once, no looping copies.
    if (!this.canSlide) {
      this.displayOffers = [...this.activeOffers];
      this.loopLength = 0;
      this.currentOfferIndex = 0;
      return;
    }

    // Ensure base has at least 3 offers so 2.5 cards can always be displayed
    let base = [...this.activeOffers];
    while (base.length < 3) {
      base = [...base, ...this.activeOffers];
    }

    this.loopLength = base.length;
    // Repeat base array 3 times for seamless wrapping
    this.displayOffers = [...base, ...base, ...base];
  }

  ngOnDestroy(): void {
    this.stopAutoSlide();
  }

  startAutoSlide(): void {
    if (!this.isBrowser()) return;
    this.stopAutoSlide();
    this.autoSlideTimer = setInterval(() => {
      this.nextOffer();
    }, 2000);
  }

  stopAutoSlide(): void {
    if (this.autoSlideTimer) {
      clearInterval(this.autoSlideTimer);
      this.autoSlideTimer = null;
    }
  }

  restartTimer(): void {
    this.stopAutoSlide();
    this.startAutoSlide();
  }

  nextOffer(): void {
    if (this.loopLength <= 1 || this.isTransitioning) return;
    this.isTransitioning = true;
    this.currentOfferIndex++;

    if (this.currentOfferIndex === this.loopLength) {
      setTimeout(() => {
        this.noTransition = true;
        this.currentOfferIndex = 0;
        setTimeout(() => {
          this.noTransition = false;
          this.isTransitioning = false;
        }, 50);
      }, 650);
    } else {
      setTimeout(() => {
        this.isTransitioning = false;
      }, 650);
    }
  }

  prevOffer(): void {
    if (this.loopLength <= 1 || this.isTransitioning) return;
    this.isTransitioning = true;

    if (this.currentOfferIndex === 0) {
      this.noTransition = true;
      this.currentOfferIndex = this.loopLength;
      setTimeout(() => {
        this.noTransition = false;
        this.currentOfferIndex = this.loopLength - 1;
        setTimeout(() => {
          this.isTransitioning = false;
        }, 650);
      }, 50);
    } else {
      this.currentOfferIndex--;
      setTimeout(() => {
        this.isTransitioning = false;
      }, 650);
    }
  }

  goToOffer(index: number): void {
    if (this.isTransitioning) return;
    this.currentOfferIndex = index % this.loopLength;
    this.restartTimer();
  }

  copyOfferCode(code: string, event: Event): void {
    event.stopPropagation();
    event.preventDefault();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code);
    }
    this.copiedCode = code;
    setTimeout(() => {
      if (this.copiedCode === code) {
        this.copiedCode = null;
      }
    }, 2500);
  }
  private loadCustomerReviews(): void {
    this.productService.getProducts().subscribe({
      next: products => {
        const reviewed = products
          .filter(p => (p.reviewCount || 0) > 0)
          .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviewCount || 0) - (a.reviewCount || 0))
          .slice(0, 3);
        if (!reviewed.length) return;
        forkJoin(reviewed.map(p => this.reviewService.getReviews(String(p.id), { limit: 1, sortBy: 'highest' })))
          .subscribe(responses => {
            this.customerReviews = responses
              .map((res, i) => ({ review: res.reviews[0], product: reviewed[i] }))
              .filter(x => x.review && x.review.rating >= 4 && x.review.comment?.trim())
              .map(x => ({
                name: x.review.customerName || 'Customer',
                quote: x.review.comment.trim(),
                stars: x.review.rating,
                productName: x.product.name,
                verified: x.review.verifiedPurchase
              }));
          });
      },
      error: () => { /* no reviews section if products can't load */ }
    });
  }
}
