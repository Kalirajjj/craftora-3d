import { Routes } from '@angular/router';
import { adminGuard } from './guards/admin.guard';
import { AdminComponent } from './pages/admin/admin.component';
import { customerGuard } from './guards/customer.guard';

export const routes: Routes = [
  { path: '', title: 'Craftora 3D | Custom 3D-Printed Décor & Gifts', loadComponent: () => import('./pages/home/home.component').then(m => m.HomeComponent) },
  { path: 'shop', title: 'Shop | Craftora 3D', loadComponent: () => import('./pages/shop/shop.component').then(m => m.ShopComponent) },
  { path: 'product/:id', title: 'Product | Craftora 3D', loadComponent: () => import('./pages/product-details/product-details.component').then(m => m.ProductDetailsComponent) },
  { path: 'custom-order', title: 'Custom 3D Print Request | Craftora 3D', loadComponent: () => import('./pages/custom-order/custom-order.component').then(m => m.CustomOrderComponent) },
  { path: 'track-quote', title: 'Track Your Quote | Craftora 3D', loadComponent: () => import('./pages/track-quote/track-quote.component').then(m => m.TrackQuoteComponent) },
  { path: 'track-order', title: 'Track Your Order | Craftora 3D', loadComponent: () => import('./pages/track-order/track-order.component').then(m => m.TrackOrderComponent) },
  { path: 'account/:mode', title: 'Sign In | Craftora 3D', loadComponent: () => import('./pages/account/account-access.component').then(m => m.AccountAccessComponent) },
  { path: 'account', title: 'My Account | Craftora 3D', canActivate: [customerGuard], loadComponent: () => import('./pages/account/customer-account.component').then(m => m.CustomerAccountComponent) },
  { path: 'about', title: 'About Us | Craftora 3D', loadComponent: () => import('./pages/about/about.component').then(m => m.AboutComponent) },
  { path: 'contact', title: 'Contact | Craftora 3D', loadComponent: () => import('./pages/contact/contact.component').then(m => m.ContactComponent) },
  { path: 'cart', title: 'Your Cart | Craftora 3D', loadComponent: () => import('./pages/cart/cart.component').then(m => m.CartComponent) },
  { path: 'wishlist', title: 'Wishlist | Craftora 3D', loadComponent: () => import('./pages/wishlist/wishlist.component').then(m => m.WishlistComponent) },
  { path: 'checkout', title: 'Checkout | Craftora 3D', loadComponent: () => import('./pages/checkout/checkout.component').then(m => m.CheckoutComponent) },
  { path: 'privacy-policy', title: 'Privacy Policy | Craftora 3D', data: { policy: 'privacy' }, loadComponent: () => import('./pages/policy/policy-page.component').then(m => m.PolicyPageComponent) },
  { path: 'terms', title: 'Terms & Conditions | Craftora 3D', data: { policy: 'terms' }, loadComponent: () => import('./pages/policy/policy-page.component').then(m => m.PolicyPageComponent) },
  { path: 'refund-policy', title: 'Refund & Cancellation Policy | Craftora 3D', data: { policy: 'refund' }, loadComponent: () => import('./pages/policy/policy-page.component').then(m => m.PolicyPageComponent) },
  { path: 'shipping-policy', title: 'Shipping & Delivery Policy | Craftora 3D', data: { policy: 'shipping' }, loadComponent: () => import('./pages/policy/policy-page.component').then(m => m.PolicyPageComponent) },
  { path: 'admin/login', title: 'Admin Login | Craftora 3D', loadComponent: () => import('./pages/admin/auth/login/admin-login.component').then(m => m.AdminLoginComponent) },
  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [adminGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', title: 'Dashboard | Craftora Admin', loadComponent: () => import('./pages/admin/dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent) },
      { path: 'orders', title: 'Orders | Craftora Admin', loadComponent: () => import('./pages/admin/orders/admin-orders.component').then(m => m.AdminOrdersComponent) },
      { path: 'products/new', title: 'New Product | Craftora Admin', loadComponent: () => import('./pages/admin/products/create/admin-product-create.component').then(m => m.AdminProductCreateComponent) },
      { path: 'products/:id/edit', title: 'Edit Product | Craftora Admin', loadComponent: () => import('./pages/admin/products/create/admin-product-create.component').then(m => m.AdminProductCreateComponent) },
      { path: 'products', title: 'Products | Craftora Admin', loadComponent: () => import('./pages/admin/products/list/admin-product-list.component').then(m => m.AdminProductListComponent) },
      { path: 'categories', title: 'Categories | Craftora Admin', loadComponent: () => import('./pages/admin/categories/admin-categories.component').then(m => m.AdminCategoriesComponent) },
      { path: 'settings', title: 'Store Settings | Craftora Admin', loadComponent: () => import('./pages/admin/settings/admin-settings.component').then(m => m.AdminSettingsComponent) },
      { path: 'offers', title: 'Offers | Craftora Admin', loadComponent: () => import('./pages/admin/offers/admin-offers.component').then(m => m.AdminOffersComponent) },
      { path: 'requests', title: 'Quote Requests | Craftora Admin', loadComponent: () => import('./pages/admin/requests/admin-requests.component').then(m => m.AdminRequestsComponent) },
      { path: 'messages', title: 'Messages | Craftora Admin', loadComponent: () => import('./pages/admin/messages/admin-messages.component').then(m => m.AdminMessagesComponent) },
      { path: 'users/new', title: 'Admin Users | Craftora Admin', loadComponent: () => import('./pages/admin/users/create/admin-user-create.component').then(m => m.AdminUserCreateComponent) }
    ]
  },
  { path: '**', redirectTo: '' }
];
