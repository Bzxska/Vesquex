import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules enforces Eight Pillars and Dirty Dozen security invariants', () => {
  // Pillar 0: Default-deny safety net at top
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);

  // Pillar 3: Path variable hardening & strict blueprints
  assert.ok(rulesText.includes('function isValidId(id)'));
  assert.ok(rulesText.includes('function isValidProduct(data)'));
  assert.ok(rulesText.includes('function isValidOrder(data)'));
  assert.ok(rulesText.includes('function isValidOrderStatus(data)'));
  assert.ok(rulesText.includes('function isValidPhoneOrders(data)'));
  assert.ok(rulesText.includes('function isValidOrderNumberLock(data)'));
  assert.ok(rulesText.includes('function isValidPromoUsage(data)'));
  assert.ok(rulesText.includes('function isValidPromoRedemption(data)'));
  assert.ok(rulesText.includes('function isValidProductCost(data)'));
  assert.ok(rulesText.includes('function isValidProductMedia(data)'));

  // All blueprint collections are explicitly matched
  for (const col of [
    'match /products/{productId}',
    'match /orders/{orderId}',
    'match /orderStatus/{lookupId}',
    'match /phoneOrders/{phoneHash}',
    'match /orderNumbers/{orderNumber}',
    'match /promoUsage/{promoCode}',
    'match /redemptions/{customerKey}',
    'match /storeConfig/main',
    'match /admins/{adminId}',
    'match /productCosts/{productId}',
    'match /productMedia/{productId}',
  ]) {
    assert.ok(rulesText.includes(col), `Missing collection rule block: ${col}`);
  }

  // Dirty Dozen checks:
  // #1 & #2: Shipping threshold & arithmetic total invariant
  assert.ok(rulesText.includes('data.total == data.subtotal - discount + data.shippingFee'));
  assert.ok(rulesText.includes('matchesStoreShippingAndFirstLine(orderId, incoming())'));

  // #3: orderStatus & phoneOrders non-admin create must tie atomically via getAfter to orders/{orderId}
  assert.ok(rulesText.includes('getAfter(/databases/$(database)/documents/orders/$(incoming().orderId))'));
  assert.ok(rulesText.includes('function isCustomerPhoneOrdersSync()'));

  // #4, #5, #6: Product reservation requires stock decrease + publishAt <= request.time + getAfter order lock
  assert.ok(rulesText.includes("(!('publishAt' in existing()) || existing().publishAt <= request.time)"));
  assert.ok(rulesText.includes('incoming().stock < existing().stock'));
  assert.ok(rulesText.includes('orderAfter.stockDeducted == true'));

  // #7: OrderNumber collision lock forbids updates
  assert.ok(rulesText.includes('existsAfter(/databases/$(database)/documents/orderNumbers/$(incoming().orderNumber))'));
  assert.ok(rulesText.includes('allow update: if false;'));

  // #8 & #9: Promo discount cannot be applied without promoCode & promoUsage increments atomically
  assert.ok(rulesText.includes("(!('discountAmount' in data) || data.discountAmount == 0 || 'promoCode' in data)"));
  assert.ok(rulesText.includes('incoming().usedCount == existing().usedCount + 1'));

  // #11: Email spoofing guard
  assert.ok(rulesText.includes('request.auth.token.email_verified == true'));

  // #12: Terminal status customer update lock
  assert.ok(rulesText.includes("existing().status == 'pending_verification'"));

  // Product color variants & Order item color validation
  assert.ok(rulesText.includes("'colors'"));
  assert.ok(rulesText.includes('data.colors.size() <= 12'));
  assert.ok(rulesText.includes("data.colors[0].hex.matches('^#[0-9a-fA-F]{3,8}$')"));
  assert.ok(rulesText.includes("'hoverImageUrl'"));
  assert.ok(rulesText.includes("'unlimitedStock'"));
  assert.ok(rulesText.includes('isUnlimited && incoming().stock == existing().stock'));
  assert.ok(rulesText.includes("'allowPreorder'"));
  assert.ok(rulesText.includes('isPreorderAllowed && incoming().stock <= existing().stock && incoming().stock >= 0'));
  assert.ok(rulesText.includes("(!('color' in data.items[0])"));

  // Admin & viewer private product cost price read rules (admin-only writes)
  assert.match(
    rulesText,
    /match \/productCosts\/\{productId\} \{\s*allow get: if isValidId\(productId\) && hasAdminAccess\(\);\s*allow list: if hasAdminAccess\(\);/,
  );
  assert.match(
    rulesText,
    /match \/productCosts\/\{productId\} \{[\s\S]*allow create:[\s\S]*isAdmin\(\);[\s\S]*allow update:[\s\S]*isAdmin\(\);[\s\S]*allow delete: if isValidId\(productId\) && isAdmin\(\);/,
  );

  // Lazy product media collection: direct get only, no list, admin-only writes
  assert.ok(rulesText.includes("'hasExternalMedia'"));
  assert.ok(rulesText.includes("'catalogVersion'"));
  assert.match(
    rulesText,
    /match \/productMedia\/\{productId\} \{\s*allow get: if isValidId\(productId\);\s*allow list: if false;/,
  );
  assert.match(
    rulesText,
    /match \/productMedia\/\{productId\} \{[\s\S]*allow create:[\s\S]*isValidProductMedia\(incoming\(\)\)[\s\S]*isAdmin\(\);[\s\S]*allow update:[\s\S]*isValidProductMedia\(incoming\(\)\)[\s\S]*isAdmin\(\);[\s\S]*allow delete: if isValidId\(productId\) && isAdmin\(\);/,
  );
});
