import { ChangeDetectionStrategy, Component, Input, OnChanges, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/**
 * Shows an admin-designed HTML offer banner.
 *
 * The HTML runs in a sandboxed iframe WITHOUT "allow-scripts", so <script> tags, onclick=... and
 * javascript: links never run, even if an admin account were misused. HTML and CSS (including
 * <style> blocks) render exactly as written. Links open in the main window (<base target="_top">).
 * Images must come from this site or Cloudinary (the site's security policy blocks other hosts).
 */
@Component({
  selector: 'app-offer-banner-frame',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <iframe
      class="offer-banner-frame"
      [srcdoc]="doc"
      sandbox="allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
      [title]="label || 'Offer banner'"
      loading="lazy"
      referrerpolicy="no-referrer"></iframe>
  `,
  styles: [`
    :host { display: block; width: 100%; height: 100%; }
    .offer-banner-frame { display: block; width: 100%; height: 100%; border: 0; background: transparent; }
  `]
})
export class OfferBannerFrameComponent implements OnChanges {
  private sanitizer = inject(DomSanitizer);

  /** The banner's HTML (may include a <style> block). */
  @Input() html = '';
  /** Accessible name for the frame, e.g. the offer title. */
  @Input() label = '';

  doc: SafeHtml = '';

  ngOnChanges(): void {
    // Safe to trust: the sandbox (no allow-scripts) is what keeps this content harmless.
    this.doc = this.sanitizer.bypassSecurityTrustHtml(OfferBannerFrameComponent.wrap(this.html || ''));
  }

  static wrap(html: string): string {
    return `<!doctype html><html><head><meta charset="utf-8"><base target="_top">
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; overflow: hidden; }
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  img { max-width: 100%; }
  a { color: inherit; }
</style></head><body>${html}</body></html>`;
  }
}
