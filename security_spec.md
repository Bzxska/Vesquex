# Vesquex Security Specification (Phase 0)

## 1. Data Invariants
1. **Price & Total Authority:** An order's `total` must always equal `subtotal - discountAmount + shippingFee`, and `shippingFee` must match `/storeConfig/main` (`0` when discounted subtotal >= `freeShippingThreshold`, otherwise `flatShippingFee`). Client-supplied free shipping overrides or negative discounts are denied.
2. **Atomic Stock Reservation:** Every new checkout order must atomically set `stockDeducted: true`, include a valid server-bounded `expiresAt` (`request.time < expiresAt <= request.time + 168h`), and decrement stock on live, active, published (`/products/{id}.publishAt <= request.time`) products inside the same Firestore transaction (`getAfter`).
3. **Product Reservation Integrity:** Customers cannot modify product prices, names, or descriptions, and cannot increase inventory. Only a stock decrease strictly coupled via `getAfter(/orders/{lastReservationOrderId})` (`createdAt == request.time`, `status == 'pending_verification'`, `stockDeducted == true`) is permitted.
4. **Order Number Uniqueness:** Every new order must atomically create `/orderNumbers/{orderNumber}` (`allow update: if false`), eliminating number collisions.
5. **Unforgeable Lookup Docs:** `/orderStatus/{lookupId}` is zero-PII and cannot be created by non-admins unless paired atomically with a newly created `/orders/{orderId}` (`orderAfter.createdAt == request.time`, matching `orderNumber` and `total`).
6. **Promo Counter Integrity:** Non-admins cannot arbitrarily write `/promoUsage/{code}` or `/promoUsage/{code}/redemptions/{customerKey}`; counters can only initialize to `1` or increment by `+1` synchronously alongside an order created with `promoCode == code` at `request.time`.
7. **Admin Privilege Boundaries:** Admin operations require a verified email (`request.auth.token.email_verified == true`) matching bootstrapped owner emails or `/admins/{uid}`. Unverified tokens cannot read/write PII or catalog records.
8. **Strict Key & Size Bounds:** All strings, arrays, IDs, and numeric ranges are validated via `isValid*` blueprints before any relational read (`get()`/`exists()`).
9. **Zero-PII Phone-Only Lookup Index:** `/phoneOrders/{phoneHash}` stores only zero-PII order summaries (up to 20) keyed by SHA-256 hash of the normalized 8-digit phone (`allow list: if false`), and non-admin writes must atomically couple to a newly created `/orders/{lastOrderId}` via `getAfter`.

## 2. Adversarial "Dirty Dozen" Payloads
1. **Tampered Free Shipping:** Create `/orders/{id}` with `subtotal: 100000`, `shippingFee: 0`, `total: 100000` when threshold is `500000` -> `PERMISSION_DENIED`.
2. **Total Mismatch:** Create `/orders/{id}` with `subtotal: 265000`, `shippingFee: 10000`, `total: 1` -> `PERMISSION_DENIED`.
3. **Fake Order Status Injection:** Create `/orderStatus/trk_fake` without a matching `/orders/{orderId}` in the same transaction -> `PERMISSION_DENIED`.
4. **Reservation Without Order:** Update `/products/vsq-obsidian-520-hoodie` decrementing `stock` without creating a matching pending order -> `PERMISSION_DENIED`.
5. **Unreleased Scheduled Drop Purchase:** Reserve stock on a product whose `publishAt > request.time` -> `PERMISSION_DENIED`.
6. **Stock Inflation by Customer:** Update `/products/{id}` increasing `stock` from `5` to `999` -> `PERMISSION_DENIED`.
7. **Duplicate Order Number Collision:** Overwrite an existing `/orderNumbers/ZYV-261222-ABCDEF` doc -> `PERMISSION_DENIED`.
8. **Shadow Admin Claim on Order Create:** Create `/orders/{id}` with `status: 'verified'` or `verifiedBy: 'attacker@evil.com'` -> `PERMISSION_DENIED`.
9. **Promo Counter Reset:** Update `/promoUsage/ZYV10` setting `usedCount: 0` when `existing.usedCount == 5` -> `PERMISSION_DENIED`.
10. **PII Cross-Tenant Read:** Read another customer's `/orders/{otherOrderId}` while signed in as non-admin -> `PERMISSION_DENIED`.
11. **Unverified Admin Email Spoof:** Attempt admin write with `email: 'baasankhuu1470@gmail.com'` and `email_verified: false` -> `PERMISSION_DENIED`.
12. **Terminal State Customer Edit:** Customer updates `bankTransferRef` on their own order after `status == 'verified'` -> `PERMISSION_DENIED`.
