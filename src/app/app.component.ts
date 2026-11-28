import { Component, OnInit, inject, signal } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { FooterComponent } from './components/footer/footer.component';
import { CustomerAuthService } from './services/customer-auth.service';
import { CartService } from './services/cart.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {
  private readonly customerAuth = inject(CustomerAuthService);
  private readonly cart = inject(CartService);
  private readonly router = inject(Router);
  /** Thin progress bar shown while a page is loading (pages load on demand). */
  readonly navigating = signal(false);

  ngOnInit(): void {
    if (this.customerAuth.isSignedIn()) this.cart.loadSavedCart();
    let timer: ReturnType<typeof setTimeout> | undefined;
    this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        // Only show the bar if loading takes noticeable time, so fast page changes don't flicker.
        timer = setTimeout(() => this.navigating.set(true), 150);
      } else if (event instanceof NavigationEnd || event instanceof NavigationCancel || event instanceof NavigationError) {
        clearTimeout(timer);
        this.navigating.set(false);
      }
    });
  }
}
