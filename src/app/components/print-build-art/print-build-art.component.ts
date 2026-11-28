import { ChangeDetectionStrategy, Component, HostBinding, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Decorative "3D print in progress" panel for the sign-in screens: a vase is printed layer by layer,
 * each layer drawn in the opposite direction (like a real slicer's zig-zag toolpath), with the
 * nozzle rising as it goes. Plays once; people who prefer reduced motion see the finished print.
 */
@Component({
  selector: 'app-print-build-art',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bed">
      <div class="stage" [style.--layers]="layers.length">
        <div class="print">
          <span class="layer" *ngFor="let w of layers; let i = index"
                [style.--i]="i" [style.--w]="w"
                [class.rtl]="i % 2 === 1"></span>
        </div>
        <span class="nozzle" aria-hidden="true"><span class="tip"></span></span>
        <span class="plate" aria-hidden="true"></span>
      </div>
      <div class="caption">
        <span class="badge" *ngIf="badge"><i class="pi pi-shield" aria-hidden="true"></i>{{ badge }}</span>
        <h2>{{ heading }}</h2>
        <p>{{ text }}</p>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; height: 100%; }
    .bed {
      --ink: #0e2a30; --ink-2: #133a42; --filament: #00a896; --filament-hi: #3fe0cc; --filament-lo: #027a6f; --amber: #f2b544;
      --layer-h: 11px; --step: .11s;
      position: relative; height: 100%; min-height: 220px; border-radius: 28px; overflow: hidden;
      display: grid; grid-template-rows: 1fr auto; padding: clamp(1.5rem, 4vw, 3rem);
      color: #e6f4f2;
      background:
        radial-gradient(circle, rgba(63,224,204,.16) 1px, transparent 1.5px) 0 0 / 22px 22px,
        radial-gradient(120% 80% at 50% 110%, var(--ink-2), var(--ink) 60%);
    }
    .stage { position: relative; display: grid; place-items: end center; padding-bottom: 18px; }
    .print { display: flex; flex-direction: column-reverse; align-items: center; }
    .layer {
      display: block; height: var(--layer-h); width: calc(var(--w) * 2.8px);
      background: linear-gradient(to bottom, var(--filament-hi), var(--filament) 55%, var(--filament-lo));
      box-shadow: inset 0 -1px 0 rgba(0,0,0,.28), 0 0 18px rgba(0,168,150,.12);
      border-radius: 3px; transform-origin: left center; transform: scaleX(0);
      animation: lay .34s cubic-bezier(.3,.7,.3,1) forwards; animation-delay: calc(var(--i) * var(--step) + .2s);
    }
    .layer.rtl { transform-origin: right center; }
    .nozzle {
      position: absolute; left: 50%; bottom: 18px; width: 34px; height: 30px; margin-left: -17px;
      background: linear-gradient(#d7e0e2, #9fb0b4); clip-path: polygon(0 0, 100% 0, 100% 55%, 62% 55%, 50% 100%, 38% 55%, 0 55%);
      animation:
        rise calc(var(--layers) * var(--step)) steps(var(--layers)) .2s forwards,
        sweep calc(var(--step) * 2) ease-in-out .2s calc(var(--layers) / 2) alternate,
        park .6s ease calc(var(--layers) * var(--step) + .35s) forwards;
    }
    .tip { position: absolute; left: 50%; bottom: -3px; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%;
      background: var(--amber); box-shadow: 0 0 12px 3px rgba(242,181,68,.55); animation: cool .6s ease calc(var(--layers) * var(--step) + .35s) forwards; }
    .plate { position: absolute; left: 12%; right: 12%; bottom: 8px; height: 10px; border-radius: 6px;
      background: linear-gradient(#24525a, #183c43); box-shadow: 0 10px 30px rgba(0,0,0,.35); }
    .caption { max-width: 34ch; }
    .badge { display: inline-flex; align-items: center; gap: .45rem; margin-top: 1.25rem; padding: .35rem .75rem; border-radius: 999px;
      font-size: .78rem; font-weight: 700; color: var(--filament-hi); background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.12); }
    :host(.studio) .plate { background: linear-gradient(#3a3d44, #24262b); }
    /* Studio (admin) look: graphite bed, amber filament, so admin sign-in never looks like the customer page. */
    :host(.studio) .bed {
      --ink: #15171b; --ink-2: #2a2d33; --filament: #e9a23b; --filament-hi: #ffd07a; --filament-lo: #a8681a;
      color: #f3ede4;
      background:
        repeating-linear-gradient(0deg, rgba(255,208,122,.06) 0 1px, transparent 1px 28px),
        repeating-linear-gradient(90deg, rgba(255,208,122,.06) 0 1px, transparent 1px 28px),
        radial-gradient(120% 80% at 50% 110%, var(--ink-2), var(--ink) 60%);
    }
    .caption h2 { margin: 1.5rem 0 .4rem; font-size: clamp(1.25rem, 2vw, 1.6rem); font-weight: 800; letter-spacing: -.01em; line-height: 1.2; color: #fff; }
    .caption p { margin: 0; font-size: .95rem; line-height: 1.55; color: rgba(230,244,242,.78); }

    @keyframes lay { to { transform: scaleX(1); } }
    @keyframes rise { to { transform: translateY(calc(var(--layers) * var(--layer-h) * -1)); } }
    @keyframes sweep { from { margin-left: -60px; } to { margin-left: 26px; } }
    @keyframes park { to { transform: translateY(calc(var(--layers) * var(--layer-h) * -1 - 26px)); margin-left: -17px; } }
    @keyframes cool { to { background: #8a9a9e; box-shadow: none; } }

    @media (max-width: 900px) {
      .bed { --layer-h: 5px; min-height: 0; grid-template-rows: auto; grid-template-columns: auto 1fr; align-items: center; gap: 1.25rem; padding: 1.25rem 1.5rem; }
      .layer { width: calc(var(--w) * 1.1px); }
      .nozzle { width: 22px; height: 20px; margin-left: -11px; }
      .caption h2 { margin-top: 0; font-size: 1.1rem; }
      .caption p { font-size: .85rem; }
    }
    @media (prefers-reduced-motion: reduce) {
      .layer { animation: none; transform: scaleX(1); }
      .nozzle { animation: none; transform: translateY(calc(var(--layers) * var(--layer-h) * -1 - 26px)); }
      .tip { animation: none; background: #8a9a9e; box-shadow: none; }
    }
  `]
})
export class PrintBuildArtComponent {
  /** 'studio' switches to the admin colours (graphite and amber). */
  @Input() variant: 'store' | 'studio' = 'store';
  /** Optional small label above the heading, e.g. "Staff only". */
  @Input() badge = '';
  @HostBinding('class.studio') get studio() { return this.variant === 'studio'; }
  @Input() heading = 'Made layer by layer, for you.';
  @Input() text = 'Sign in to follow your prints, reorder favourites and keep your custom quotes in one place.';

  /** Vase profile: width of each layer (bottom to top), in units of 2.8px (1.1px on phones). */
  readonly layers = [44, 52, 60, 68, 76, 82, 86, 88, 88, 86, 82, 76, 68, 60, 52, 46, 42, 40, 40, 42, 46, 50];
}
