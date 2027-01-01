import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderLookupId,
  buildPhoneIgHash,
  buildPhoneLookupId,
  calculateBundleDiscounts,
  calculateCheckoutTotals,
  computeAdminAnalytics,
  computeAdminProfitSummary,
  deriveProductStock,
  exportOrdersToCsv,
  formatShippingAddress,
  generateOrderNumber,
  getBundlePricing,
  getOrderableSizeLimit,
  getProductColorOptions,
  getSizeStock,
  isProductLive,
  isProductSoldOut,
  isSizePreorder,
  isValidInstagramUsername,
  isValidMongolianPhone,
  normalizeInstagramUsername,
  normalizePhone,
  reconcileCartWithProducts,
  resolveProductColorHoverImage,
  resolveProductColorImage,
} from './commerce';
import { DEFAULT_STORE_CONFIG, SEED_PRODUCTS } from '../data/seedData';
import type { CartItem, Order, ProductBundle } from '../types/vesquex';

test('normalizePhone strips +976 prefix and non-digits', () => {
  assert.equal(normalizePhone('+976 9911-2233'), '99112233');
  assert.equal(normalizePhone('97688112233'), '88112233');
  assert.equal(normalizePhone('9911 2233'), '99112233');
  assert.equal(isValidMongolianPhone('+976 9911-2233'), true);
  assert.equal(isValidMongolianPhone('991122'), false);
});

test('buildOrderLookupId produces deterministic trk_ SHA-256 hash and normalizes inputs', async () => {
  const id1 = await buildOrderLookupId('zyv-261214-ab12', '+976 9911-2233');
  const id2 = await buildOrderLookupId('  ZYV-261214-AB12 ', '99112233');
  assert.equal(id1, id2);
  assert.match(id1, /^trk_[a-f0-9]{32}$/);
  await assert.rejects(() => buildOrderLookupId('AB', '99112233'));
  await assert.rejects(() => buildOrderLookupId('ZYV-261214-AB12', '12345'));
});

test('buildPhoneLookupId produces deterministic phn_ SHA-256 hash from 8-digit phone', async () => {
  const p1 = await buildPhoneLookupId('+976 9911-2233');
  const p2 = await buildPhoneLookupId('99112233');
  assert.equal(p1, p2);
  assert.match(p1, /^phn_[a-f0-9]{32}$/);
  await assert.rejects(() => buildPhoneLookupId('12345'));
});

test('generateOrderNumber follows ZYV-YYMMDD-XXXXXX UTC format', () => {
  const fixedDate = new Date('2026-12-14T08:00:00Z');
  const num = generateOrderNumber(fixedDate);
  assert.match(num, /^ZYV-261214-[A-Z0-9]{6}$/);
});

test('isProductLive respects active flag and publishAtMs schedule', () => {
  const now = 1_800_000_000_000;
  assert.equal(isProductLive({ active: false }, now), false);
  assert.equal(isProductLive({ active: true }, now), true);
  assert.equal(isProductLive({ active: true, publishAtMs: now + 60_000 }, now), false);
  assert.equal(isProductLive({ active: true, publishAtMs: now - 1 }, now), true);
});

test('bundle pricing and auto-apply discount handle complete, partial, multi-set, overlapping, and inactive bundles', () => {
  const now = 1_800_000_000_000;
  const hoodie = SEED_PRODUCTS[0]; // 265,000
  const jacket = SEED_PRODUCTS[1]; // 485,000
  const cargo = SEED_PRODUCTS[2];  // 295,000

  const mainBundle: ProductBundle = {
    id: 'bnd-fit-1',
    name: 'Obsidian Full Set',
    productIds: [hoodie.id, cargo.id], // retail 560,000
    bundlePrice: 480000, // savings 80,000
    active: true,
  };
  const smallerOverlap: ProductBundle = {
    id: 'bnd-fit-2',
    name: 'Hoodie + Jacket Combo',
    productIds: [hoodie.id, jacket.id], // retail 750,000
    bundlePrice: 700000, // savings 50,000 (smaller than 80,000)
    active: true,
  };
  const inactiveBundle: ProductBundle = {
    id: 'bnd-inactive',
    name: 'Off Bundle',
    productIds: [hoodie.id, cargo.id],
    bundlePrice: 100000,
    active: false,
  };
  const badPriceBundle: ProductBundle = {
    id: 'bnd-overpriced',
    name: 'No Savings Bundle',
    productIds: [hoodie.id, cargo.id],
    bundlePrice: 600000,
    active: true,
  };

  assert.equal(getBundlePricing(mainBundle, SEED_PRODUCTS, now).savings, 80000);
  assert.equal(getBundlePricing(inactiveBundle, SEED_PRODUCTS, now).valid, false);
  assert.equal(getBundlePricing(badPriceBundle, SEED_PRODUCTS, now).valid, false);

  // Partial bag: only hoodie -> 0 discount, partial hint points to cargo
  const partialRes = calculateBundleDiscounts(
    [{ productId: hoodie.id, quantity: 1, unitPrice: hoodie.price }],
    [mainBundle, inactiveBundle, badPriceBundle],
    SEED_PRODUCTS,
    now,
  );
  assert.equal(partialRes.discountAmount, 0);
  assert.equal(partialRes.appliedBundles.length, 0);
  assert.equal(partialRes.partialBundles.length, 1);
  assert.deepEqual(partialRes.partialBundles[0].missingProductIds, [cargo.id]);

  // Complete bag: hoodie + cargo -> 80,000 off; discounted subtotal = 480,000 (< 500,000 => shipping applies)
  const exactRes = calculateBundleDiscounts(
    [
      { productId: hoodie.id, quantity: 1, unitPrice: hoodie.price },
      { productId: cargo.id, quantity: 1, unitPrice: cargo.price },
    ],
    [mainBundle, inactiveBundle, badPriceBundle],
    SEED_PRODUCTS,
    now,
  );
  assert.equal(exactRes.discountAmount, 80000);
  assert.equal(exactRes.appliedBundles.length, 1);
  assert.equal(exactRes.appliedBundles[0].count, 1);
  const totals = calculateCheckoutTotals(560000, exactRes.discountAmount, DEFAULT_STORE_CONFIG);
  assert.equal(totals.discountedSubtotal, 480000);
  assert.equal(totals.shippingFee, 10000);
  assert.equal(totals.total, 490000);

  // 2x complete sets (even across mixed sizes/colors) -> 2x discount
  const multiSet = calculateBundleDiscounts(
    [
      { productId: hoodie.id, quantity: 1, unitPrice: hoodie.price },
      { productId: hoodie.id, quantity: 1, unitPrice: hoodie.price },
      { productId: cargo.id, quantity: 2, unitPrice: cargo.price },
    ],
    [mainBundle],
    SEED_PRODUCTS,
    now,
  );
  assert.equal(multiSet.discountAmount, 160000);
  assert.equal(multiSet.appliedBundles[0].count, 2);

  // Overlapping bundles never double-count the single hoodie unit (picks higher savings: 80,000)
  const overlapRes = calculateBundleDiscounts(
    [
      { productId: hoodie.id, quantity: 1, unitPrice: hoodie.price },
      { productId: cargo.id, quantity: 1, unitPrice: cargo.price },
      { productId: jacket.id, quantity: 1, unitPrice: jacket.price },
    ],
    [smallerOverlap, mainBundle],
    SEED_PRODUCTS,
    now,
  );
  assert.equal(overlapRes.discountAmount, 80000);
  assert.equal(overlapRes.appliedBundles.length, 1);
  assert.equal(overlapRes.appliedBundles[0].id, mainBundle.id);
  assert.equal(overlapRes.partialBundles.length, 1);
  assert.equal(overlapRes.partialBundles[0].bundle.id, smallerOverlap.id);
});

test('reconcileCartWithProducts syncs prices, clamps stock, and flags sold-out items', () => {
  const baseProduct = SEED_PRODUCTS[0];
  const staleCart: CartItem[] = [
    {
      productId: baseProduct.id,
      sku: baseProduct.sku,
      name: 'Old Name',
      category: baseProduct.category,
      size: 'M',
      unitPrice: baseProduct.price - 20000,
      quantity: 99,
      imageUrl: baseProduct.imageUrl,
      garmentType: baseProduct.garmentType,
      motifType: baseProduct.motifType,
    },
    {
      productId: 'non-existent-id',
      sku: 'NONE',
      name: 'Deleted Tee',
      category: 'Tees',
      size: 'L',
      unitPrice: 120000,
      quantity: 1,
      imageUrl: baseProduct.imageUrl,
      garmentType: 'tee',
      motifType: 'spike',
    },
  ];
  const res = reconcileCartWithProducts(staleCart, SEED_PRODUCTS, Date.now(), 'en');
  assert.equal(res.changed, true);
  assert.equal(res.items[0].unitPrice, baseProduct.price);
  assert.equal(res.items[0].quantity, baseProduct.sizeStock?.M ?? 0);
  assert.deepEqual(res.blockedItemKeys, ['non-existent-id::L']);
  assert.ok(res.notices.length >= 2);
});

test('deriveProductStock sums sizeStock cleanly', () => {
  assert.equal(
    deriveProductStock({ sizes: ['S', 'M'], stock: 99, sizeStock: { S: 2, M: 5 } }),
    7,
  );
});

test('formatShippingAddress combines Mongolian hierarchy under 300 chars', () => {
  const addr = formatShippingAddress({
    region: 'Улаанбаатар',
    subdivision: 'Хан-Уул дүүрэг',
    unit: '15-р хороо',
    building: '45',
    apartment: '12',
    extraNote: 'Орцны код 1234',
  });
  assert.equal(addr, 'Улаанбаатар, Хан-Уул дүүрэг, 15-р хороо, 45 байр, 12 тоот, Орцны код 1234');
  assert.ok(addr.length <= 300);
});

test('exportOrdersToCsv emits 18 RFC-4180 columns including Instagram handle', () => {
  const sampleOrder: Order = {
    id: 'ord_1_abcd',
    orderNumber: 'ZYV-261214-AA11',
    userId: 'guest',
    customerName: 'Bat-Erdene "Bataa"',
    customerEmail: 'bataa@example.mn',
    customerPhone: '99112233',
    instagramUsername: 'vesquex.mn',
    shippingAddress: 'Улаанбаатар, Сүхбаатар дүүрэг, 1-р хороо',
    city: 'Улаанбаатар',
    postalCode: '00000',
    items: [
      {
        productId: 'vsq-obsidian-520-hoodie',
        sku: 'VSQ-HD-001',
        name: 'Obsidian 520gsm Boxy Hoodie',
        category: 'Hoodies',
        size: 'L',
        unitPrice: 265000,
        quantity: 2,
      },
    ],
    itemsCount: 2,
    subtotal: 530000,
    shippingFee: 0,
    total: 530000,
    paymentMethod: 'bank_transfer',
    bankTransferRef: 'Bat-Erdene 99112233',
    senderBankName: 'Хаан Банк (Khan Bank)',
    senderAccountName: 'Bat-Erdene',
    status: 'verified',
    createdAtMs: Date.UTC(2026, 11, 14, 10, 0, 0),
    updatedAtMs: Date.UTC(2026, 11, 14, 11, 0, 0),
  };

  const csv = exportOrdersToCsv([sampleOrder]);
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[0].split(',').length, 18);
  assert.ok(lines[1].includes('""Bataa""'));
  assert.ok(lines[1].includes('@vesquex.mn'));
});

test('normalizeInstagramUsername, isValidInstagramUsername, and buildPhoneIgHash validate handles', async () => {
  assert.equal(normalizeInstagramUsername('  @Vesquex.MN_01 '), 'vesquex.mn_01');
  assert.equal(isValidInstagramUsername('@vesquex.mn_01'), true);
  assert.equal(isValidInstagramUsername('   '), false);
  assert.equal(isValidInstagramUsername('bad handle'), false);
  assert.equal(isValidInstagramUsername('https://instagram.com/user'), false);
  assert.equal(isValidInstagramUsername('a'.repeat(31)), false);
  const h1 = await buildPhoneIgHash('+976 9911-2233', '@Vesquex.MN');
  const h2 = await buildPhoneIgHash('99112233', 'vesquex.mn');
  assert.ok(h1 && h1.startsWith('ig_'));
  assert.equal(h1, h2);
  assert.equal(await buildPhoneIgHash('99112233', ''), null);
});

test('computeAdminAnalytics excludes cancelled orders from revenue and identifies low stock <= 3', () => {
  const now = Date.UTC(2026, 11, 14, 12, 0, 0);
  const orders: Order[] = [
    {
      id: 'ord_1',
      orderNumber: 'ZYV-261214-0001',
      userId: 'u1',
      customerName: 'Customer A',
      customerEmail: 'a@test.mn',
      customerPhone: '99110001',
      shippingAddress: 'UB',
      city: 'Улаанбаатар',
      postalCode: '00000',
      items: [{ productId: 'vsq-obsidian-520-hoodie', sku: 'VSQ-HD-001', name: 'Hoodie', category: 'Hoodies', size: 'M', unitPrice: 265000, quantity: 1 }],
      itemsCount: 1,
      subtotal: 265000,
      shippingFee: 10000,
      total: 275000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'A 99110001',
      senderBankName: 'Khan',
      senderAccountName: 'A',
      status: 'verified',
      createdAtMs: now - 3600000,
      updatedAtMs: now - 1800000,
    },
    {
      id: 'ord_2',
      orderNumber: 'ZYV-261214-0002',
      userId: 'u2',
      customerName: 'Customer B',
      customerEmail: 'b@test.mn',
      customerPhone: '99110002',
      shippingAddress: 'UB',
      city: 'Улаанбаатар',
      postalCode: '00000',
      items: [{ productId: 'vsq-steppe-3l-shell-jacket', sku: 'VSQ-JK-002', name: 'Shell', category: 'Outerwear', size: 'L', unitPrice: 485000, quantity: 1 }],
      itemsCount: 1,
      subtotal: 485000,
      shippingFee: 10000,
      total: 495000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'B 99110002',
      senderBankName: 'Golomt',
      senderAccountName: 'B',
      status: 'cancelled',
      createdAtMs: now - 7200000,
      updatedAtMs: now - 3600000,
    },
  ];

  const analytics = computeAdminAnalytics(orders, SEED_PRODUCTS, '7d', now);
  assert.equal(analytics.grossRevenue.current, 275000);
  assert.equal(analytics.verifiedRevenue.current, 275000);
  assert.equal(analytics.countsByStatus.cancelled, 1);
  assert.equal(analytics.cancellationRate, 50);
  assert.ok(analytics.lowStockAlerts.every((row) => row.stock <= 3));
  assert.ok(analytics.lowStockAlerts.length > 0);
});

test('computeAdminProfitSummary deducts cost & discounts, excludes cancelled, and tracks missing costs', () => {
  const now = Date.UTC(2026, 11, 14, 12, 0, 0);
  const prodA = SEED_PRODUCTS[0];
  const prodB = SEED_PRODUCTS[1];
  const orders: Order[] = [
    {
      id: 'ord_p1',
      orderNumber: 'ZYV-261214-P001',
      userId: 'u1',
      customerName: 'A',
      customerEmail: 'a@test.mn',
      customerPhone: '99110001',
      shippingAddress: 'UB',
      city: 'Улаанбаатар',
      postalCode: '00000',
      items: [
        {
          productId: prodA.id,
          sku: prodA.sku,
          name: prodA.name,
          category: prodA.category,
          size: 'L',
          unitPrice: 200000,
          quantity: 2,
        },
      ],
      itemsCount: 2,
      subtotal: 400000,
      discountAmount: 40000,
      shippingFee: 10000,
      total: 370000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'A 99110001',
      senderBankName: 'Khan',
      senderAccountName: 'A',
      status: 'verified',
      createdAtMs: now - 3600000,
      updatedAtMs: now - 1800000,
    },
    {
      id: 'ord_p2',
      orderNumber: 'ZYV-261214-P002',
      userId: 'u2',
      customerName: 'B',
      customerEmail: 'b@test.mn',
      customerPhone: '99110002',
      shippingAddress: 'UB',
      city: 'Улаанбаатар',
      postalCode: '00000',
      items: [
        {
          productId: prodB.id,
          sku: prodB.sku,
          name: prodB.name,
          category: prodB.category,
          size: 'M',
          unitPrice: 300000,
          quantity: 1,
        },
      ],
      itemsCount: 1,
      subtotal: 300000,
      shippingFee: 10000,
      total: 310000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'B 99110002',
      senderBankName: 'Golomt',
      senderAccountName: 'B',
      status: 'pending_verification',
      createdAtMs: now - 1800000,
      updatedAtMs: now - 1800000,
    },
    {
      id: 'ord_p3',
      orderNumber: 'ZYV-261214-P003',
      userId: 'u3',
      customerName: 'C',
      customerEmail: 'c@test.mn',
      customerPhone: '99110003',
      shippingAddress: 'UB',
      city: 'Улаанбаатар',
      postalCode: '00000',
      items: [
        {
          productId: prodA.id,
          sku: prodA.sku,
          name: prodA.name,
          category: prodA.category,
          size: 'M',
          unitPrice: 200000,
          quantity: 1,
        },
      ],
      itemsCount: 1,
      subtotal: 200000,
      shippingFee: 10000,
      total: 210000,
      paymentMethod: 'bank_transfer',
      bankTransferRef: 'C 99110003',
      senderBankName: 'TDB',
      senderAccountName: 'C',
      status: 'cancelled',
      createdAtMs: now - 900000,
      updatedAtMs: now - 900000,
    },
  ];

  // Set cost ONLY on prodA so prodB is flagged as missing cost
  const productCosts = { [prodA.id]: 110000 };
  const summary = computeAdminProfitSummary(orders, [prodA, prodB], productCosts, '7d', now);

  assert.equal(summary.merchandiseRevenue, 700000);
  assert.equal(summary.totalDiscounts, 40000);
  assert.equal(summary.netRevenue, 660000);
  assert.equal(summary.totalCost, 220000); // 2 * 110000 + 0 (prodB missing cost)
  assert.equal(summary.netProfit, 440000);
  assert.equal(summary.verifiedProfit, 140000); // (400000 - 40000) - 220000
  assert.equal(summary.pendingProfit, 300000); // 300000 - 0
  assert.equal(summary.missingCostOrderItemCount, 1);
  assert.deepEqual(summary.missingCostProductIds, [prodB.id]);
  assert.equal(summary.nonCancelledOrdersCount, 2);
  assert.equal(summary.orderRows.length, 2);
});

test('resolveProductColorImage and resolveProductColorHoverImage return variant photos and single product hover photo', () => {
  const sample = {
    imageUrl: 'https://example.com/main.jpg',
    hoverImageUrl: 'https://example.com/product-hover.jpg',
    galleryUrls: ['https://example.com/worn-default.jpg'],
    colors: [
      {
        name: 'Black',
        hex: '#000000',
        imageUrl: 'https://example.com/black.jpg',
      },
      {
        name: 'Ash',
        hex: '#999999',
        imageUrl: 'https://example.com/ash.jpg',
      },
      {
        name: 'Bone',
        hex: '#eeeeee',
      },
    ],
  };

  assert.equal(resolveProductColorImage(sample, 'Black'), 'https://example.com/black.jpg');
  assert.equal(resolveProductColorHoverImage(sample, 'Black'), 'https://example.com/product-hover.jpg');
  assert.equal(resolveProductColorImage(sample, 'Ash'), 'https://example.com/ash.jpg');
  assert.equal(resolveProductColorHoverImage(sample, 'Ash'), 'https://example.com/product-hover.jpg');
  assert.equal(resolveProductColorImage(sample, 'Bone'), 'https://example.com/main.jpg');
  assert.equal(resolveProductColorHoverImage(sample, 'Bone'), 'https://example.com/product-hover.jpg');
  assert.equal(
    resolveProductColorHoverImage({ imageUrl: 'https://example.com/main.jpg', colors: [] }),
    undefined,
  );
  assert.equal(
    resolveProductColorHoverImage({
      imageUrl: 'https://example.com/main.jpg',
      galleryUrls: ['https://example.com/legacy-hover.jpg'],
      colors: [],
    }),
    'https://example.com/legacy-hover.jpg',
  );
});

test('unlimitedStock reports sizes available with no sold-out state and ignores finite zero stock', () => {
  const unlimited = {
    sizes: ['S', 'M', 'L'],
    stock: 0,
    sizeStock: { S: 0, M: 0, L: 0 },
    unlimitedStock: true,
  };
  assert.equal(isProductSoldOut(unlimited), false);
  assert.equal(getSizeStock(unlimited, 'M'), 99);
  assert.equal(getSizeStock(unlimited, 'XXL'), 0);

  const finiteZero = {
    sizes: ['S', 'M', 'L'],
    stock: 0,
    sizeStock: { S: 0, M: 0, L: 0 },
    unlimitedStock: false,
  };
  assert.equal(isProductSoldOut(finiteZero), true);
  assert.equal(getSizeStock(finiteZero, 'M'), 0);
  assert.equal(getOrderableSizeLimit(finiteZero, 'M'), 0);
  assert.equal(isSizePreorder(finiteZero, 'M'), false);
});

test('allowPreorder preserves real on-hand stock while keeping zero-stock sizes orderable', () => {
  const mixed = {
    ...SEED_PRODUCTS[0],
    sizes: ['S', 'M', 'L'],
    stock: 2,
    sizeStock: { S: 0, M: 2, L: 0 },
    unlimitedStock: false,
    allowPreorder: true,
    active: true,
    publishAtMs: undefined,
  };

  assert.equal(isProductSoldOut(mixed), false);
  assert.equal(getSizeStock(mixed, 'S'), 0);
  assert.equal(getSizeStock(mixed, 'M'), 2);
  assert.equal(getOrderableSizeLimit(mixed, 'S'), 99);
  assert.equal(getOrderableSizeLimit(mixed, 'M'), 99);
  assert.equal(getOrderableSizeLimit(mixed, 'XXL'), 0);
  assert.equal(isSizePreorder(mixed, 'S'), true);
  assert.equal(isSizePreorder(mixed, 'M'), false);
  assert.equal(isSizePreorder(mixed, 'XXL'), false);

  const allZeroPreorder = {
    ...mixed,
    stock: 0,
    sizeStock: { S: 0, M: 0, L: 0 },
  };
  assert.equal(isProductSoldOut(allZeroPreorder), false);
  assert.equal(isSizePreorder(allZeroPreorder, 'M'), true);

  const cart: CartItem[] = [
    {
      productId: allZeroPreorder.id,
      sku: allZeroPreorder.sku,
      name: allZeroPreorder.name,
      category: allZeroPreorder.category,
      size: 'M',
      unitPrice: allZeroPreorder.price,
      quantity: 3,
      garmentType: allZeroPreorder.garmentType,
      motifType: allZeroPreorder.motifType,
    },
  ];
  const reconciled = reconcileCartWithProducts(cart, [allZeroPreorder], Date.now(), 'en');
  assert.equal(reconciled.blockedItemKeys.length, 0);
  assert.equal(reconciled.items[0].quantity, 3);
});

test('getProductColorOptions prepends main photo color and deduplicates extras', () => {
  const product = {
    colorName: 'Obsidian',
    colorHex: '#101014',
    imageUrl: 'https://example.com/main.jpg',
    hoverImageUrl: 'https://example.com/hover.jpg',
    colors: [
      { name: 'obsidian', hex: '#000000', imageUrl: 'https://example.com/dup.jpg' },
      { name: 'Ash', hex: '#999999', imageUrl: 'https://example.com/ash.jpg' },
    ],
  };

  const options = getProductColorOptions(product);
  assert.equal(options.length, 2);
  assert.equal(options[0].name, 'Obsidian');
  assert.equal(options[0].hex, '#101014');
  assert.equal(options[0].imageUrl, 'https://example.com/main.jpg');
  assert.equal(options[1].name, 'Ash');
  assert.equal(resolveProductColorImage(product, 'Obsidian'), 'https://example.com/main.jpg');
  assert.equal(resolveProductColorImage(product, 'Ash'), 'https://example.com/ash.jpg');
});

