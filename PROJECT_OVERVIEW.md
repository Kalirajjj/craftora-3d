# Craftora 3D — Project Overview

Updated 22 Nov 2026. For review findings and fix history see the Craftora project doc `code-review-2026-11-03.md`.

## What it is
An online shop for 3D-printed products: catalogue, personalised products (customer-entered names, colours, etc.), cart, checkout with Razorpay or Cash on Delivery, order tracking, custom print quotes (STL upload), reviews, coupons, and an admin panel.

## Tech stack
| Part | Technology |
|---|---|
| Storefront + admin | Angular 18.2, TypeScript 5.5, PrimeIcons, Three.js (`craftora-3d`) |
| Storefront server | Express (`server.ts`): serves the built app and sets security headers |
| Backend | 7 Spring Boot 4.1 services, Java 17 (`craftora-backend/microservices`) |
| Database | PostgreSQL, one database per service (local: port 2001) |
| Payments | Razorpay (online) and Cash on Delivery |
| Images | Cloudinary (products), local upload disks (reviews, quotes) |
| Hosting | Render (`craftora-backend/render.yaml`): only the gateway is public |

## Backend services
| Service | Responsibility |
|---|---|
| `api-gateway` | Single public entry point (local: 8080). Routes `/api/**`, checks customer/admin identity, rate limits, adds internal token and security headers. |
| `user-service` | Customer accounts (bcrypt, email verification, hashed session tokens), admin users. |
| `product-service` | Products, categories, reviews, customization fields, Cloudinary images. |
| `cart-service` | Saved carts for signed-in customers, including customization values. |
| `order-service` | Checkout (server-side pricing, coupons, phone, COD), orders, quotes, contact messages, offers, outbox worker. |
| `payment-service` | Razorpay orders, signature checks, webhook, refunds, reconciliation. |
| `inventory-service` | Stock levels, reservations with expiry, commit/release/restock. New products get a default stock (100) on first order. |

Services trust only requests carrying the internal token (`INTERNAL_SERVICE_SECRET`) and fail to start without real secrets. Schema changes use `ddl-auto=update` plus small startup updaters (no Flyway yet).

## Storefront routes
| Route | Page |
|---|---|
| `/` | Home: hero, categories, featured products, real customer reviews |
| `/shop` | Catalogue with filters |
| `/product/:id` | Product page (id or slug), customization popup |
| `/cart`, `/checkout` | Cart and checkout (COD or Razorpay) |
| `/track-order` | Customer's orders (signed in) |
| `/custom-order`, `/track-quote` | Custom print request and quote tracking |
| `/account/:mode`, `/account` | Sign in / register / reset, and account page |
| `/wishlist`, `/about`, `/contact` | Wishlist, about, contact form |
| `/admin/**` | Dashboard, orders, products (with stock and customization), categories, offers, quote requests, messages, admin users |

## Key flows
- **Pricing:** the server prices every order from the product catalogue; the browser's prices are never trusted. Product page price = charged price.
- **Customization:** admin defines fields per product (text box, text area, dropdown; required; max length; "show only when"). Customers fill them in on Buy Now / Add to Cart, per item when quantity > 1. Values are checked again by order-service and shown in admin Orders.
- **Checkout:** idempotent; reserves stock, then either confirms COD immediately or opens Razorpay. Failed attempts can't be replayed.
- **Coupons:** server-side; first-order coupons need sign-in and are refused if the account or the phone number already has an order.
- **Auth:** customers use session tokens from user-service; admin uses HTTP Basic (rate-limited). The gateway passes identity to services as headers and strips spoofed ones.

## Running locally
1. **Settings:** copy `craftora-backend/infrastructure/docker/.env.example` to `.env` and fill in the database users, `INTERNAL_SERVICE_SECRET`, `PAYMENT_WEBHOOK_SECRET` (24+ characters each), `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (test keys from the Razorpay dashboard), and the Cloudinary keys.
2. **Backend:** from `craftora-backend`, build with `build-all.ps1`, then run `start-microservices.ps1` (stop with `stop-microservices.ps1`). Logs go to `craftora-backend/logs`.
3. **Frontend:** from `craftora-3d`, run `npm ci` once, then `npm start` (http://localhost:4200). The API address and Razorpay public key come from `public/runtime-config.json`.
4. **Tests:** backend `mvnw test` in each service (needs PostgreSQL); frontend `npm test`.

## Known open items
- No Flyway migrations (`ddl-auto=update`).
- Admin login is HTTP Basic; customer token is stored in localStorage.
- `npm audit` reports vulnerabilities that haven't been reviewed.
- Two product-service tests depend on locally seeded products.
- Some tables were created by the `postgres` user; if a service logs "must be owner of table", change the table owner to that service's database user.
