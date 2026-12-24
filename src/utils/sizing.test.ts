import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRecommendedSize } from './sizing';
import { DEFAULT_STORE_CONFIG, SEED_PRODUCTS } from '../data/seedData';
import type { Product } from '../types/vesquex';

test('sizing calculator recommends accurate size for tops using 0.42 height weight', () => {
  const hoodie = SEED_PRODUCTS[0]; // sizes S, M, L, XL
  const res = calculateRecommendedSize(175, 70, hoodie, DEFAULT_STORE_CONFIG.sizeCharts);
  assert.equal(res.outOfRange, false);
  assert.equal(res.recommendedSize, 'M');
  assert.equal(res.chartType, 'tops');
});

test('sizing calculator uses 0.25 height weight for bottoms (heavier weight pulls size up)', () => {
  const cargo = SEED_PRODUCTS[2]; // garmentType: cargo
  // Height 168 (index 0: S 160-172) + Weight 84 (index 2: L 74-88)
  // 0*0.25 + 2*0.75 = 1.5 -> Math.round(1.5) = 2 -> L
  const res = calculateRecommendedSize(168, 84, cargo, DEFAULT_STORE_CONFIG.sizeCharts);
  assert.equal(res.outOfRange, false);
  assert.equal(res.recommendedSize, 'L');
  assert.equal(res.chartType, 'bottoms');
});

test('sizing calculator returns Захиалгаар when height or weight is out of envelope', () => {
  const hoodie = SEED_PRODUCTS[0];
  const tooTall = calculateRecommendedSize(215, 85, hoodie, DEFAULT_STORE_CONFIG.sizeCharts);
  assert.equal(tooTall.outOfRange, true);
  assert.equal(tooTall.recommendedSize, 'Захиалгаар');

  const tooLight = calculateRecommendedSize(170, 35, hoodie, DEFAULT_STORE_CONFIG.sizeCharts);
  assert.equal(tooLight.outOfRange, true);
  assert.equal(tooLight.recommendedSize, 'Захиалгаар');
});

test('sizing calculator detects chart gaps and resolves customSizeChart first', () => {
  const customProduct: Product = {
    ...SEED_PRODUCTS[0],
    id: 'custom-gap-test',
    customSizeChart: {
      mode: 'tops',
      tops: [
        { size: 'S', heightRange: '160-165', weightRange: '50-58', chestCm: '110', shoulderCm: '50', lengthCm: '66', sleeveCm: '58' },
        { size: 'L', heightRange: '175-185', weightRange: '72-85', chestCm: '126', shoulderCm: '58', lengthCm: '73', sleeveCm: '62' },
      ],
    },
  };
  // Height 170 falls in gap between 165 and 175
  const gapRes = calculateRecommendedSize(170, 75, customProduct, DEFAULT_STORE_CONFIG.sizeCharts);
  assert.equal(gapRes.outOfRange, true);
  assert.equal(gapRes.recommendedSize, 'Захиалгаар');

  const hitRes = calculateRecommendedSize(178, 76, customProduct, DEFAULT_STORE_CONFIG.sizeCharts);
  assert.equal(hitRes.outOfRange, false);
  assert.equal(hitRes.recommendedSize, 'L');
});

test('sizing calculator resolves accessories directly to universal size', () => {
  const cap = SEED_PRODUCTS[4];
  const res = calculateRecommendedSize(175, 70, cap, DEFAULT_STORE_CONFIG.sizeCharts);
  assert.equal(res.outOfRange, false);
  assert.equal(res.chartType, 'accessories');
  assert.equal(res.recommendedSize, 'OS');
});

test('sizing calculator handles legacy custom charts with undefined heightRange/weightRange without crashing', () => {
  const legacyCustomProduct = {
    ...SEED_PRODUCTS[0],
    id: 'legacy-custom-test',
    customSizeChart: {
      mode: 'custom',
      columns: ['Өндөр (см)', 'Жин (кг)', 'Цээж (см)'],
      rows: [
        { size: 'M', values: ['170-180', '65-78', '120'] },
        { size: 'L', values: ['180-190', '78-92', '128'] },
      ],
    },
  } as unknown as Product;

  const res = calculateRecommendedSize(175, 72, legacyCustomProduct, DEFAULT_STORE_CONFIG.sizeCharts);
  assert.equal(res.outOfRange, false);
  assert.equal(res.chartType, 'custom');
  assert.equal(res.recommendedSize, 'M');

  const emptyLegacyProduct = {
    ...SEED_PRODUCTS[0],
    id: 'empty-legacy-custom-test',
    customSizeChart: {
      mode: 'custom',
      columns: ['Цээж (см)'],
      rows: [{ size: 'M', values: ['120'] }],
    },
  } as unknown as Product;

  const emptyRes = calculateRecommendedSize(175, 72, emptyLegacyProduct, DEFAULT_STORE_CONFIG.sizeCharts);
  assert.equal(emptyRes.outOfRange, true);
  assert.equal(emptyRes.recommendedSize, 'Захиалгаар');
});
