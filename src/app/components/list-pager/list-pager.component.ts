import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * One pager for every admin list (Orders, Products, Categories, Offers, Quote Requests,
 * Messages, Admin Users, Store Settings) so they all look and work the same.
 *
 *   <app-list-pager [total]="items.length" [(page)]="page" label="orders"></app-list-pager>
 *
 * `page` is zero-based. Slice the list with pageSlice(items, page, pageSize).
 * It is shown whenever the list has items, even when everything fits on one page.
 */
@Component({
  selector: 'app-list-pager',
  standalone: true,
  imports: [CommonModule],
  template: `
    <nav class="lp" *ngIf="total > 0" [attr.aria-label]="label + ' pages'">
      <p class="lp-info">
        Showing <strong>{{ start }}–{{ end }}</strong> of <strong>{{ total }}</strong> {{ label }}
      </p>

      <div class="lp-controls">
        <button type="button" class="lp-btn lp-edge" (click)="go(0)" [disabled]="current === 0"
                aria-label="First page" title="First page">
          <i class="pi pi-angle-double-left" aria-hidden="true"></i>
        </button>
        <button type="button" class="lp-btn" (click)="go(current - 1)" [disabled]="current === 0"
                aria-label="Previous page" title="Previous page">
          <i class="pi pi-chevron-left" aria-hidden="true"></i>
        </button>

        <ng-container *ngFor="let p of pages">
          <span *ngIf="p === -1" class="lp-gap" aria-hidden="true">…</span>
          <button *ngIf="p !== -1" type="button" class="lp-btn lp-num" [class.active]="p === current"
                  (click)="go(p)" [attr.aria-current]="p === current ? 'page' : null"
                  [attr.aria-label]="'Page ' + (p + 1)">{{ p + 1 }}</button>
        </ng-container>

        <button type="button" class="lp-btn" (click)="go(current + 1)" [disabled]="current >= totalPages - 1"
                aria-label="Next page" title="Next page">
          <i class="pi pi-chevron-right" aria-hidden="true"></i>
        </button>
        <button type="button" class="lp-btn lp-edge" (click)="go(totalPages - 1)" [disabled]="current >= totalPages - 1"
                aria-label="Last page" title="Last page">
          <i class="pi pi-angle-double-right" aria-hidden="true"></i>
        </button>
      </div>
    </nav>
  `,
  styles: [`
    :host { display: block; }
    .lp {
      display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .75rem 1rem;
      margin-top: 1rem; padding: .7rem .9rem;
      border: 1px solid var(--border-color); border-radius: 14px; background: var(--surface-color);
    }
    .lp-info { margin: 0; color: var(--text-secondary); font-size: .85rem; }
    .lp-info strong { color: var(--text-primary); font-weight: 700; }
    .lp-controls { display: flex; align-items: center; gap: .35rem; }
    .lp-btn {
      min-width: 36px; height: 36px; padding: 0 .55rem; display: inline-grid; place-items: center;
      border: 1px solid var(--border-color); border-radius: 10px; background: var(--surface-color);
      color: var(--text-primary); font: inherit; font-size: .86rem; font-weight: 650; cursor: pointer;
      transition: background .15s ease, border-color .15s ease, color .15s ease, box-shadow .15s ease;
    }
    .lp-btn i { font-size: .8rem; color: #00a999; }
    .lp-btn:hover:not(:disabled):not(.active) { border-color: #00a999; color: #007f73; background: rgba(0, 169, 153, .08); }
    .lp-btn:focus-visible { outline: 2px solid #00a999; outline-offset: 2px; }
    .lp-btn:disabled { opacity: .35; cursor: default; }
    .lp-num.active {
      border-color: transparent; color: #fff; cursor: default;
      background: linear-gradient(135deg, #00b8a0, #00897b);
      box-shadow: 0 4px 12px rgba(0, 169, 153, .35);
    }
    .lp-gap { min-width: 20px; text-align: center; color: var(--text-secondary); }
    @media (max-width: 560px) {
      .lp { justify-content: center; }
      .lp-info { width: 100%; text-align: center; }
      .lp-edge { display: none; }
    }
  `]
})
export class ListPagerComponent {
  @Input() total = 0;
  @Input() pageSize = 10;
  @Input() page = 0;
  /** Plural noun for the items, e.g. "orders". */
  @Input() label = 'items';
  @Output() pageChange = new EventEmitter<number>();

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.total / this.pageSize));
  }

  get current(): number {
    return Math.min(Math.max(0, this.page), this.totalPages - 1);
  }

  get start(): number {
    return this.total ? this.current * this.pageSize + 1 : 0;
  }

  get end(): number {
    return Math.min((this.current + 1) * this.pageSize, this.total);
  }

  /** Page numbers to show, with -1 for "…": 1 … 4 5 6 … 12. */
  get pages(): number[] {
    const n = this.totalPages;
    const c = this.current;
    if (n <= 7) return Array.from({ length: n }, (_, i) => i);
    const set = new Set<number>([0, n - 1, c - 1, c, c + 1]);
    if (c <= 2) [1, 2, 3].forEach(p => set.add(p));
    if (c >= n - 3) [n - 4, n - 3, n - 2].forEach(p => set.add(p));
    const list = [...set].filter(p => p >= 0 && p < n).sort((a, b) => a - b);
    const out: number[] = [];
    list.forEach((p, i) => {
      if (i > 0 && p - list[i - 1] > 1) out.push(-1);
      out.push(p);
    });
    return out;
  }

  go(p: number): void {
    const next = Math.min(Math.max(0, p), this.totalPages - 1);
    if (next !== this.current) {
      this.page = next;
      this.pageChange.emit(next);
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}

/** Items on a zero-based page, clamped so a page past the end shows the last page. */
export function pageSlice<T>(items: T[], page: number, pageSize = 10): T[] {
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const p = Math.min(Math.max(0, page), pages - 1);
  return items.slice(p * pageSize, p * pageSize + pageSize);
}
