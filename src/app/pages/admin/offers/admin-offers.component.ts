import { ListPagerComponent, pageSlice } from '../../../components/list-pager/list-pager.component';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { OfferService } from '../../../services/offer.service';
import { Offer, OfferType, OfferAudience } from '../../../models/offer.model';
import { OfferBannerFrameComponent } from '../../../components/offer-banner-frame/offer-banner-frame.component';

@Component({
  selector: 'app-admin-offers',
  standalone: true,
  imports: [CommonModule, FormsModule, OfferBannerFrameComponent, ListPagerComponent],
  templateUrl: './admin-offers.component.html',
  styleUrls: ['./admin-offers.component.css']
})
export class AdminOffersComponent implements OnInit {
  private offerService = inject(OfferService);

  offers: Offer[] = [];
  /** Offer cards per page in the list. */
  readonly pageSize = 6;
  page = 0;
  isLoading = false;
  isEditing = false;

  get pagedOffers(): Offer[] {
    return pageSlice(this.offers, this.page, this.pageSize);
  }

  get activeCount(): number {
    return this.offers.filter(o => o.active).length;
  }
  successMessage = '';
  errorMessage = '';

  // Form Model
  currentOffer: Partial<Offer> = this.getEmptyOfferModel();
  bannerImagePreview: string = '';
  bannerImageDimensions = '';

  // Preset Banners available for selection
  readonly presetBanners = [
    { label: 'Flat ₹50 Off Magenta/Purple', url: '/images/offers/first-order-50.svg' }
  ];

  ngOnInit(): void {
    this.loadOffers();
  }

  loadOffers(): void {
    this.isLoading = true;
    this.offerService.getOffers().subscribe(data => {
      this.offers = data;
      this.isLoading = false;
    });
  }

  getEmptyOfferModel(): Partial<Offer> {
    return {
      title: '',
      code: '',
      description: '',
      type: 'FLAT_DISCOUNT',
      targetAudience: 'FIRST_TIME_BUYERS',
      discountAmount: 50,
      minOrderAmount: 0,
      bannerImageUrl: '',
      badgeText: '1ST ORDER SPECIAL',
      buttonText: 'Shop Now',
      buttonLink: '/shop',
      active: true,
      highlightColor: '#00A896'
    };
  }

  startCreateNew(): void {
    this.isEditing = true;
    this.currentOffer = this.getEmptyOfferModel();
    this.bannerImagePreview = this.currentOffer.bannerImageUrl || '';
    this.bannerImageDimensions = '1200 × 380 px (Recommended SVG)';
    this.clearNotices();
  }

  applyPreset(presetType: 'FLAT_50_OFF'): void {
    this.isEditing = true;
    this.clearNotices();

    this.currentOffer = {
      title: 'Welcome Gift: Flat ₹50 Off First Purchase',
      code: 'WELCOME50',
      description: 'Get an instant flat ₹50 discount automatically on your very first order of any 3D creation.',
      type: 'FLAT_DISCOUNT',
      targetAudience: 'FIRST_TIME_BUYERS',
      discountAmount: 50,
      minOrderAmount: 0,
      bannerImageUrl: '/images/offers/first-order-50.svg',
      badgeText: 'FLAT ₹50 OFF',
      buttonText: 'Explore Collection',
      buttonLink: '/shop',
      active: true,
      highlightColor: '#FF2E93'
    };
    this.bannerImagePreview = '/images/offers/first-order-50.svg';
    this.bannerImageDimensions = '1200 × 380 px (Preset Vector)';
  }

  editOffer(offer: Offer): void {
    this.isEditing = true;
    this.currentOffer = { ...offer };
    this.bannerImagePreview = offer.bannerImageUrl || '';
    this.bannerImageDimensions = 'Current Active Banner';
    this.clearNotices();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit(): void {
    this.isEditing = false;
    this.currentOffer = this.getEmptyOfferModel();
    this.bannerImagePreview = '';
    this.clearNotices();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];

    // Validate size (max 4MB)
    if (file.size > 4 * 1024 * 1024) {
      this.errorMessage = 'Image size exceeds 4MB. Please upload a compressed image.';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      this.bannerImagePreview = result;
      this.currentOffer.bannerImageUrl = result;

      // Check image natural dimensions
      const img = new Image();
      img.onload = () => {
        this.bannerImageDimensions = `${img.naturalWidth} × ${img.naturalHeight} px`;
        if (img.naturalWidth < 800) {
          this.errorMessage = `Image width is ${img.naturalWidth}px. For best single-row display on the home page, 1200×380 px or higher is recommended.`;
        } else {
          this.errorMessage = '';
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  }

  selectPresetBanner(url: string): void {
    this.currentOffer.bannerImageUrl = url;
    this.bannerImagePreview = url;
    this.bannerImageDimensions = '1200 × 380 px (Preset Vector)';
  }

  toggleActive(offer: Offer): void {
    this.offerService.toggleOfferStatus(offer.id).subscribe(updated => {
      if (updated) {
        offer.active = updated.active;
        this.showSuccess(`Offer "${offer.title}" is now ${offer.active ? 'Active' : 'Inactive'}.`);
      }
    });
  }

  deleteOffer(offer: Offer): void {
    if (!confirm(`Are you sure you want to delete the offer "${offer.title}"?`)) return;

    this.offerService.deleteOffer(offer.id).subscribe(success => {
      if (success) {
        this.offers = this.offers.filter(o => o.id !== offer.id);
        this.showSuccess('Offer deleted successfully.');
        if (this.currentOffer.id === offer.id) {
          this.cancelEdit();
        }
      }
    });
  }

  /** Fills the HTML box with a neat starter design using this offer's title, code and description. */
  /** Banner design chosen in the picker; 'auto' picks one from the offer type. */
  bannerStyle: 'auto' | 'printbed' | 'sale' | 'gift' = 'auto';
  readonly bannerStyles = [
    { value: 'auto', label: 'Match offer type' },
    { value: 'printbed', label: 'Print bed (welcome offers)' },
    { value: 'sale', label: 'Big sale (discounts)' },
    { value: 'gift', label: 'Gift box (festivals, gifts)' }
  ];

  insertStarterBanner(): void {
    if (this.currentOffer.bannerHtml?.trim() && !confirm('Replace the current banner HTML with this design?')) return;
    const o = this.currentOffer;
    const style = this.bannerStyle !== 'auto' ? this.bannerStyle
      : o.type === 'PERCENTAGE_DISCOUNT' ? 'sale'
      : 'printbed';
    const esc = (s: string | undefined) => (s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
    const defaults = { printbed: '#00e5c3', sale: '#ff4f6d', gift: '#d9480f' };
    const amount = Number(o.discountAmount) || 0;
    const minAmt = Number(o.minOrderAmount) || 0;
    const d: BannerData = {
      title: esc(o.title) || 'Flat ₹50 off your first print',
      desc: esc(o.description) || 'Custom 3D-printed décor and gifts, made to order.',
      code: esc(o.code) || 'WELCOME50',
      accent: /^#[0-9a-f]{3,8}$/i.test(o.highlightColor || '') ? o.highlightColor as string : defaults[style],
      big: o.type === 'PERCENTAGE_DISCOUNT' ? `${amount || 10}%` : `₹${amount || 50}`,
      unit: 'off',
      tag: o.targetAudience === 'FIRST_TIME_BUYERS' ? 'First order offer' : 'Limited offer',
      min: minAmt > 0 ? `On orders above ₹${minAmt}` : ''
    };
    const builders = { printbed: printBedBanner, sale: saleBanner, gift: giftBanner };
    this.currentOffer.bannerHtml = builders[style](d);
  }

  saveOffer(): void {
    if (!this.currentOffer.title || !this.currentOffer.code) {
      this.errorMessage = 'Please provide an Offer Title and Coupon Code.';
      return;
    }

    if (!this.currentOffer.bannerHtml?.trim() && !this.currentOffer.bannerImageUrl) {
      this.errorMessage = 'Please design the banner: type your HTML, or pick a design and click "Insert design".';
      return;
    }


    this.offerService.saveOffer(this.currentOffer).subscribe(saved => {
      if (!saved) {
        this.errorMessage = 'Could not save the offer. Check that the coupon code is unique (3-40 letters/numbers) and try again.';
        return;
      }
      this.showSuccess(`Offer "${saved.title}" saved successfully!`);
      this.loadOffers();
      this.isEditing = false;
    });
  }

  private showSuccess(msg: string): void {
    this.successMessage = msg;
    this.errorMessage = '';
    setTimeout(() => this.successMessage = '', 4000);
  }

  private clearNotices(): void {
    this.successMessage = '';
    this.errorMessage = '';
  }
}

/* ---------- Starter banner designs (plain HTML + CSS; the home page shows them in a sandboxed frame) ---------- */

interface BannerData { title: string; desc: string; code: string; accent: string; big: string; unit: string; tag: string; min: string; }

function printBedBanner(d: BannerData): string {
  const layers = [40, 46, 52, 56, 58, 58, 56, 52, 46, 40, 36, 34, 36, 40]
    .map((w, i) => `<i style="--w:${w};--i:${i}"></i>`).join('');
  return `<style>
  .b { --fs: 1; }
  @media (max-width: 470px) { .b { --fs: .88; } }
  @media (max-width: 340px) { .b { --fs: .74; } }
  .b { --a: ${d.accent}; position: relative; height: 100%; overflow: hidden; border-radius: 16px; color: #fff;
    padding: 18px 22px; display: flex; flex-direction: column; justify-content: space-between;
    background:
      radial-gradient(rgba(255,255,255,.07) 1px, transparent 1.4px) 0 0 / 14px 14px,
      radial-gradient(120% 90% at 85% 110%, color-mix(in srgb, var(--a) 38%, transparent), transparent 60%),
      linear-gradient(135deg, #081a22 0%, #0c2f38 60%, #0e4a50 100%); }
  .txt { position: relative; z-index: 1; max-width: 62%; }
  .tag { display: inline-flex; align-items: center; gap: 7px; font: 700 calc(11px * var(--fs))/1 system-ui; letter-spacing: .06em;
    padding: 6px 10px 6px 8px; border-radius: 999px; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.14); }
  .tag::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--a); box-shadow: 0 0 0 3px color-mix(in srgb, var(--a) 30%, transparent); }
  .big { margin: 8px 0 2px; font: 900 calc(40px * var(--fs))/1 system-ui; letter-spacing: -.03em;
    background: linear-gradient(180deg, #fff 30%, var(--a)); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .big small { font-size: calc(18px * var(--fs)); font-weight: 800; letter-spacing: 0; margin-left: 4px; }
  h2 { margin: 0 0 3px; font: 800 calc(16px * var(--fs))/1.25 system-ui; }
  p { margin: 0; font: 400 calc(12.5px * var(--fs))/1.4 system-ui; color: rgba(255,255,255,.75); display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
  .row { position: relative; z-index: 1; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .code { display: inline-flex; border-radius: 10px; overflow: hidden; font: 700 calc(12px * var(--fs))/1 system-ui; border: 1.5px dashed color-mix(in srgb, var(--a) 70%, #fff); }
  .code span { padding: 9px; background: color-mix(in srgb, var(--a) 22%, transparent); color: rgba(255,255,255,.8); letter-spacing: .04em; }
  .code b { padding: 9px 12px; font: 800 calc(13px * var(--fs))/1 ui-monospace, Consolas, monospace; letter-spacing: .08em; }
  .cta { font: 800 calc(13px * var(--fs))/1 system-ui; color: #06232a; background: var(--a); padding: 11px 16px; border-radius: 999px; text-decoration: none;
    box-shadow: 0 6px 18px color-mix(in srgb, var(--a) 40%, transparent); }
  .art { position: absolute; right: 6%; bottom: 14%; width: 34%; height: 76%; display: flex; flex-direction: column-reverse; align-items: center; }
  .plate { position: absolute; bottom: -10px; width: 100%; height: 14px; border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--a) 45%, transparent), transparent); }
  .art i { display: block; height: 7px; width: calc(var(--w) * 1.5px); margin-top: -1px; border-radius: 3px;
    background: linear-gradient(90deg, color-mix(in srgb, var(--a) 55%, #04343a), var(--a) 45%, color-mix(in srgb, var(--a) 55%, #04343a));
    box-shadow: inset 0 -1px 0 rgba(0,0,0,.25); opacity: 0; transform: scaleX(.3); animation: lay .25s ease-out forwards; animation-delay: calc(var(--i) * .16s + .3s); }
  .nozzle { position: absolute; left: 50%; bottom: 0; width: 18px; height: 16px; margin-left: -9px; background: linear-gradient(#e8edf0, #9aa6ad);
    clip-path: polygon(0 0, 100% 0, 100% 55%, 60% 100%, 40% 100%, 0 55%); animation: rise 2.55s linear .3s forwards; }
  .nozzle::after { content: ""; position: absolute; left: 50%; bottom: -3px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: #ffb547; box-shadow: 0 0 8px #ffb547; }
  @keyframes lay { to { opacity: 1; transform: none; } }
  @keyframes rise { to { transform: translateY(-92px); } }
  @media (max-width: 380px) { .art { display: none; } .txt { max-width: 100%; } }
  @media (max-height: 205px) { .big { font-size: calc(34px * var(--fs)); } p { display: none; } }
  @media (prefers-reduced-motion: reduce) { .art i { animation: none; opacity: 1; transform: none; } .nozzle { animation: none; transform: translateY(-92px); } }
</style>
<div class="b">
  <div class="txt">
    <span class="tag">${d.tag}</span>
    <div class="big">${d.big}<small>${d.unit}</small></div>
    <h2>${d.title}</h2>
    <p>${d.desc}${d.min ? ' (' + d.min.toLowerCase() + ')' : ''}</p>
  </div>
  <div class="row">
    <span class="code"><span>CODE</span><b>${d.code}</b></span>
    <a class="cta" href="/shop">Shop now</a>
  </div>
  <div class="art" aria-hidden="true"><div class="plate"></div>${layers}<div class="nozzle"></div></div>
</div>`;
}

function saleBanner(d: BannerData): string {
  return `<style>
  .b { --fs: 1; }
  @media (max-width: 470px) { .b { --fs: .88; } }
  @media (max-width: 340px) { .b { --fs: .74; } }
  .b { --a: ${d.accent}; position: relative; height: 100%; overflow: hidden; border-radius: 16px; color: #fff;
    display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 18px; padding: 16px 22px;
    background:
      repeating-linear-gradient(-45deg, rgba(255,255,255,.06) 0 10px, transparent 10px 22px),
      radial-gradient(90% 120% at 0% 0%, color-mix(in srgb, var(--a) 90%, #fff 10%), transparent 70%),
      linear-gradient(120deg, var(--a), color-mix(in srgb, var(--a) 35%, #24063a)); }
  .num { position: relative; display: flex; align-items: center; gap: 4px; }
  .num strong { font: 900 calc(78px * var(--fs))/.85 system-ui; letter-spacing: -.05em; text-shadow: 0 6px 0 rgba(0,0,0,.18); }
  .num span { writing-mode: vertical-rl; transform: rotate(180deg); font: 900 calc(18px * var(--fs))/1 system-ui; letter-spacing: .14em; opacity: .9; }
  .txt { min-width: 0; padding-right: 34px; }
  .tag { display: inline-block; font: 800 calc(11px * var(--fs))/1 system-ui; letter-spacing: .08em; color: var(--a); background: #fff; padding: 5px 9px; border-radius: 6px; transform: rotate(-2deg); }
  h2 { margin: 8px 0 4px; font: 900 calc(19px * var(--fs))/1.15 system-ui; }
  p { margin: 0 0 12px; font: 500 calc(12.5px * var(--fs))/1.4 system-ui; opacity: .88; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .code { font: 800 calc(13px * var(--fs))/1 ui-monospace, Consolas, monospace; letter-spacing: .08em; padding: 9px 12px; border-radius: 9px; background: rgba(0,0,0,.22); border: 1.5px dashed rgba(255,255,255,.7); }
  .cta { font: 800 calc(13px * var(--fs))/1 system-ui; color: #1d0820; background: #fff; padding: 11px 16px; border-radius: 999px; text-decoration: none; box-shadow: 0 6px 16px rgba(0,0,0,.2); }
  .ribbon { position: absolute; top: 14px; right: -34px; width: 130px; padding: 6px 0; text-align: center; transform: rotate(45deg);
    font: 900 calc(12px * var(--fs))/1 system-ui; letter-spacing: .2em; color: var(--a); background: #fff; box-shadow: 0 4px 10px rgba(0,0,0,.15); }
  .ribbon::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,.9) 50%, transparent 70%);
    transform: translateX(-120%); animation: shine 2.6s ease-in-out 1s 2; }
  @keyframes shine { to { transform: translateX(120%); } }
  @media (max-width: 400px) { .num strong { font-size: calc(50px * var(--fs)); } .num span { font-size: calc(14px * var(--fs)); } .b { gap: 12px; padding: 14px 16px; } .txt { padding-right: 18px; }
    h2 { font-size: calc(15px * var(--fs)); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } p { display: none; } h2 { margin-bottom: 10px; } }
  @media (max-height: 205px) { .num strong { font-size: calc(64px * var(--fs)); } p { display: none; }
    h2 { margin-bottom: 10px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } }
  @media (prefers-reduced-motion: reduce) { .ribbon::after { animation: none; } }
</style>
<div class="b">
  <div class="ribbon" aria-hidden="true">SALE</div>
  <div class="num"><strong>${d.big}</strong><span>${d.unit.toUpperCase()}</span></div>
  <div class="txt">
    <span class="tag">${d.tag}</span>
    <h2>${d.title}</h2>
    <p>${d.min || d.desc}</p>
    <div class="row">
      <span class="code">${d.code}</span>
      <a class="cta" href="/shop">Grab the deal</a>
    </div>
  </div>
</div>`;
}

function giftBanner(d: BannerData): string {
  return `<style>
  .b { --fs: 1; }
  @media (max-width: 470px) { .b { --fs: .88; } }
  @media (max-width: 340px) { .b { --fs: .74; } }
  .b { --a: ${d.accent}; position: relative; height: 100%; overflow: hidden; border-radius: 16px; color: #3a1d10;
    padding: 18px 22px; display: flex; flex-direction: column; justify-content: space-between;
    background:
      radial-gradient(circle at 82% 40%, rgba(255,255,255,.75), transparent 38%),
      linear-gradient(135deg, #ffe9d6 0%, #ffd3b8 55%, #ffc2a8 100%); }
  .txt { position: relative; z-index: 1; max-width: 60%; }
  .tag { display: inline-flex; align-items: center; gap: 6px; font: 800 calc(11px * var(--fs))/1 system-ui; letter-spacing: .05em; color: var(--a);
    padding: 6px 10px; border-radius: 999px; background: rgba(255,255,255,.7); }
  h2 { margin: 10px 0 4px; font: 900 calc(21px * var(--fs))/1.15 Georgia, "Times New Roman", serif; letter-spacing: -.01em; }
  h2 em { font-style: normal; color: var(--a); }
  p { margin: 0; font: 500 calc(12.5px * var(--fs))/1.45 system-ui; color: #6b3d27; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .row { position: relative; z-index: 1; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .code { font: 800 calc(13px * var(--fs))/1 ui-monospace, Consolas, monospace; letter-spacing: .08em; padding: 9px 12px; border-radius: 9px; background: #fff; color: var(--a); border: 1.5px dashed var(--a); }
  .cta { font: 800 calc(13px * var(--fs))/1 system-ui; color: #fff; background: var(--a); padding: 11px 16px; border-radius: 999px; text-decoration: none; box-shadow: 0 6px 16px color-mix(in srgb, var(--a) 35%, transparent); }
  .gift { position: absolute; right: 9%; bottom: 16%; width: 104px; height: 96px; animation: bob 3s ease-in-out infinite; }
  .box { position: absolute; bottom: 0; left: 8px; width: 88px; height: 62px; border-radius: 6px; background: linear-gradient(90deg, #fff 0 40%, #f6efe9); box-shadow: 0 10px 20px rgba(120,50,20,.18); }
  .lid { position: absolute; bottom: 58px; left: 0; width: 104px; height: 22px; border-radius: 6px; background: linear-gradient(90deg, #fff, #f3e9e1); box-shadow: 0 3px 0 rgba(120,50,20,.08); }
  .rv { position: absolute; bottom: 0; left: 46px; width: 12px; height: 80px; background: var(--a); }
  .rh { position: absolute; bottom: 28px; left: 8px; width: 88px; height: 10px; background: var(--a); opacity: .9; }
  .bow { position: absolute; bottom: 76px; width: 30px; height: 22px; border: 6px solid var(--a); border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%; }
  .bow.l { left: 22px; transform: rotate(-20deg); } .bow.r { left: 52px; transform: rotate(20deg); }
  .spark { position: absolute; width: 8px; height: 8px; background: #fff; clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); animation: tw 2.2s ease-in-out infinite; }
  .s1 { top: 4px; left: -16px; } .s2 { top: 26px; right: -14px; animation-delay: .7s; width: 11px; height: 11px; } .s3 { bottom: 10px; left: -22px; animation-delay: 1.4s; }
  @keyframes bob { 50% { transform: translateY(-5px); } }
  @keyframes tw { 0%, 100% { opacity: .2; transform: scale(.6); } 50% { opacity: 1; transform: scale(1); } }
  @media (max-width: 380px) { .gift { display: none; } .txt { max-width: 100%; } }
  @media (max-height: 205px) { h2 { font-size: calc(18px * var(--fs)); margin-top: 8px; } p { -webkit-line-clamp: 1; } .gift { transform: scale(.85); transform-origin: bottom right; animation: none; } }
  @media (prefers-reduced-motion: reduce) { .gift, .spark { animation: none; } }
</style>
<div class="b">
  <div class="txt">
    <span class="tag">Perfect for gifting</span>
    <h2><em>${d.big} ${d.unit}</em> ${d.title}</h2>
    <p>${d.desc}${d.min ? ' ' + d.min + '.' : ''}</p>
  </div>
  <div class="row">
    <span class="code">${d.code}</span>
    <a class="cta" href="/shop">Shop gifts</a>
  </div>
  <div class="gift" aria-hidden="true">
    <div class="box"></div><div class="rh"></div><div class="lid"></div><div class="rv"></div>
    <div class="bow l"></div><div class="bow r"></div>
    <i class="spark s1"></i><i class="spark s2"></i><i class="spark s3"></i>
  </div>
</div>`;
}
