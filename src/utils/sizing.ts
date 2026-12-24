import type {
  AppLanguage,
  BottomSizeRow,
  CustomSizeChartRow,
  Product,
  StoreSizeCharts,
  TopSizeRow,
} from '../types/vesquex';
import { getSizeStock } from './commerce';

export interface SizingRecommendation {
  outOfRange: boolean;
  recommendedSize: string;
  matchedRow?: TopSizeRow | BottomSizeRow | CustomSizeChartRow;
  chartType: 'tops' | 'tees' | 'bottoms' | 'accessories' | 'custom';
  availableStock: number;
  note: string;
}

export function parseNumericRange(rangeStr?: unknown): [number, number] | null {
  if (typeof rangeStr !== 'string') return null;
  const trimmed = rangeStr.trim();
  if (!trimmed) return null;
  const matches = trimmed.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length === 0) return null;
  const nums = matches.map(Number).filter(Number.isFinite);
  if (nums.length === 0) return null;
  if (nums.length === 1) return [nums[0], nums[0]];
  return [Math.min(nums[0], nums[1]), Math.max(nums[0], nums[1])];
}

export function normalizeCustomSizeChartData(
  columns?: string[],
  rows?: CustomSizeChartRow[],
): { columns: string[]; rows: CustomSizeChartRow[] } {
  const safeCols = Array.isArray(columns) ? columns.map((c) => (typeof c === 'string' ? c : '')) : [];
  const safeRows = Array.isArray(rows) ? rows : [];

  // Detect legacy custom tables where Height/Weight were stored inside `columns` & `values`
  const needsLegacyExtract = safeRows.some(
    (r) => typeof r?.heightRange !== 'string' || typeof r?.weightRange !== 'string',
  );
  const heightColIdx = needsLegacyExtract
    ? safeCols.findIndex((c) => /өндөр|height/i.test(c))
    : -1;
  const weightColIdx = needsLegacyExtract
    ? safeCols.findIndex((c, idx) => idx !== heightColIdx && /жин|weight/i.test(c))
    : -1;

  const dropIndices = new Set<number>();
  if (heightColIdx >= 0) dropIndices.add(heightColIdx);
  if (weightColIdx >= 0) dropIndices.add(weightColIdx);

  const normalizedColumns =
    dropIndices.size > 0 ? safeCols.filter((_, idx) => !dropIndices.has(idx)) : safeCols;

  const normalizedRows: CustomSizeChartRow[] = safeRows.map((raw) => {
    const rawValues = Array.isArray(raw?.values)
      ? raw.values.map((v) => (typeof v === 'string' ? v : ''))
      : [];
    const heightRange =
      typeof raw?.heightRange === 'string'
        ? raw.heightRange
        : heightColIdx >= 0
          ? rawValues[heightColIdx] ?? ''
          : '';
    const weightRange =
      typeof raw?.weightRange === 'string'
        ? raw.weightRange
        : weightColIdx >= 0
          ? rawValues[weightColIdx] ?? ''
          : '';
    const values =
      dropIndices.size > 0
        ? rawValues.filter((_, idx) => !dropIndices.has(idx))
        : rawValues;

    return {
      size: typeof raw?.size === 'string' ? raw.size : '',
      heightRange,
      weightRange,
      values,
    };
  });

  return { columns: normalizedColumns, rows: normalizedRows };
}

export function resolveChartModeForProduct(
  product: Pick<Product, 'garmentType' | 'category' | 'customSizeChart'>,
): 'tops' | 'tees' | 'bottoms' | 'accessories' | 'custom' {
  if (product.customSizeChart) {
    if (product.customSizeChart.mode === 'custom') return 'custom';
    if (product.customSizeChart.mode === 'bottoms') return 'bottoms';
    if (product.customSizeChart.mode === 'accessories') return 'accessories';
    return product.garmentType === 'tee' ? 'tees' : 'tops';
  }
  if (product.garmentType === 'cap' || product.garmentType === 'beanie') {
    return 'accessories';
  }
  if (product.garmentType === 'cargo') {
    return 'bottoms';
  }
  if (product.garmentType === 'tee') {
    return 'tees';
  }
  return 'tops';
}

export interface EffectiveSizeChartData {
  mode: 'tops' | 'tees' | 'bottoms' | 'accessories' | 'custom';
  topRows: TopSizeRow[];
  bottomRows: BottomSizeRow[];
  accessorySizeLabel: string;
  accessoryRange: string;
  accessoryNote: string;
  customColumns?: string[];
  customRows?: CustomSizeChartRow[];
}

export function getEffectiveSizeChartData(
  product: Pick<Product, 'garmentType' | 'category' | 'customSizeChart'>,
  globalCharts: StoreSizeCharts,
): EffectiveSizeChartData {
  const mode = resolveChartModeForProduct(product);
  const topRows =
    product.customSizeChart?.tops?.length
      ? product.customSizeChart.tops
      : mode === 'tees'
        ? globalCharts.tees
        : globalCharts.tops;
  const bottomRows =
    product.customSizeChart?.bottoms?.length
      ? product.customSizeChart.bottoms
      : globalCharts.bottoms;
  const normalizedCustom = product.customSizeChart
    ? normalizeCustomSizeChartData(
        product.customSizeChart.columns,
        product.customSizeChart.rows,
      )
    : undefined;

  return {
    mode,
    topRows,
    bottomRows,
    accessorySizeLabel:
      product.customSizeChart?.accessorySizeLabel || globalCharts.accessorySizeLabel,
    accessoryRange:
      product.customSizeChart?.accessoryRange || globalCharts.accessoryRange,
    accessoryNote:
      product.customSizeChart?.accessoryNote || globalCharts.accessoryNote,
    customColumns: normalizedCustom?.columns,
    customRows: normalizedCustom?.rows,
  };
}

export function calculateRecommendedSize(
  heightCm: number,
  weightKg: number,
  product: Product,
  globalCharts: StoreSizeCharts,
  lang: AppLanguage = 'mn',
): SizingRecommendation {
  const mode = resolveChartModeForProduct(product);
  const customLabel = lang === 'en' ? 'Custom' : 'Захиалгаар';

  // Accessories are one-size / universal
  if (mode === 'accessories') {
    const primarySize = product.sizes[0] || 'OS';
    const stock = getSizeStock(product, primarySize);
    const label =
      product.customSizeChart?.accessorySizeLabel ||
      globalCharts.accessorySizeLabel ||
      primarySize;
    const note =
      product.customSizeChart?.accessoryNote ||
      globalCharts.accessoryNote ||
      (lang === 'en'
        ? 'Universal adjustable sizing.'
        : 'Бүх толгойд таарах тохируулгатай.');
    return {
      outOfRange: false,
      recommendedSize: primarySize,
      chartType: 'accessories',
      availableStock: stock,
      note: `${label} — ${note}`,
    };
  }

  const normalizedCustomRows =
    mode === 'custom'
      ? normalizeCustomSizeChartData(
          product.customSizeChart?.columns,
          product.customSizeChart?.rows,
        ).rows
      : [];

  const rawRows: (TopSizeRow | BottomSizeRow | CustomSizeChartRow)[] =
    mode === 'bottoms'
      ? product.customSizeChart?.bottoms?.length
        ? product.customSizeChart.bottoms
        : globalCharts.bottoms
      : mode === 'custom'
        ? normalizedCustomRows
        : product.customSizeChart?.tops?.length
          ? product.customSizeChart.tops
          : mode === 'tees'
            ? globalCharts.tees
            : globalCharts.tops;

  if (!rawRows || rawRows.length === 0) {
    return {
      outOfRange: true,
      recommendedSize: customLabel,
      chartType: mode,
      availableStock: 0,
      note:
        lang === 'en'
          ? 'Custom tailoring required (no size rows configured).'
          : 'Хэмжээний хүснэгт тохируулагдаагүй тул захиалгаар хийнэ.',
    };
  }

  // Parse all row envelopes
  const parsed = rawRows
    .map((row, index) => {
      const h = parseNumericRange(row.heightRange);
      const w = parseNumericRange(row.weightRange);
      if (!h || !w) return null;
      return {
        index,
        row,
        hMin: h[0],
        hMax: h[1],
        hMid: (h[0] + h[1]) / 2,
        wMin: w[0],
        wMax: w[1],
        wMid: (w[0] + w[1]) / 2,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (parsed.length === 0) {
    return {
      outOfRange: true,
      recommendedSize: customLabel,
      chartType: mode,
      availableStock: 0,
      note:
        lang === 'en'
          ? 'Custom tailoring required (insufficient chart data).'
          : 'Хэмжээний өгөгдөл хангалтгүй тул захиалгаар хийнэ.',
    };
  }

  const globalHMin = Math.min(...parsed.map((p) => p.hMin));
  const globalHMax = Math.max(...parsed.map((p) => p.hMax));
  const globalWMin = Math.min(...parsed.map((p) => p.wMin));
  const globalWMax = Math.max(...parsed.map((p) => p.wMax));

  // Check overall min/max envelope
  if (
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    heightCm < globalHMin ||
    heightCm > globalHMax ||
    weightKg < globalWMin ||
    weightKg > globalWMax
  ) {
    return {
      outOfRange: true,
      recommendedSize: customLabel,
      chartType: mode,
      availableStock: 0,
      note:
        lang === 'en'
          ? `Measurements fall outside standard studio bounds (${globalHMin}–${globalHMax} cm, ${globalWMin}–${globalWMax} kg). Custom tailoring recommended.`
          : `Стандарт хэмжээний хязгаар (${globalHMin}–${globalHMax} см, ${globalWMin}–${globalWMax} кг)-аас хэтэрсэн тул тусгай захиалгаар урлана.`,
    };
  }

  // Check for chart gaps (must fall inside at least one row's height range AND at least one row's weight range)
  const heightMatches = parsed.filter((p) => heightCm >= p.hMin && heightCm <= p.hMax);
  const weightMatches = parsed.filter((p) => weightKg >= p.wMin && weightKg <= p.wMax);

  if (heightMatches.length === 0 || weightMatches.length === 0) {
    return {
      outOfRange: true,
      recommendedSize: customLabel,
      chartType: mode,
      availableStock: 0,
      note:
        lang === 'en'
          ? 'Input falls between standard chart rows — Custom tailoring recommended.'
          : 'Оруулсан өндөр, жин стандарт хэмжээний завсарт таарч байгаа тул Захиалгаар хийлгэхийг зөвлөж байна.',
    };
  }

  // Compute fractional row index for height and weight independently
  const computeAxisIndex = (value: number, axis: 'h' | 'w'): number => {
    const covering = parsed.filter((p) =>
      axis === 'h' ? value >= p.hMin && value <= p.hMax : value >= p.wMin && value <= p.wMax,
    );
    if (covering.length === 1) {
      return covering[0].index;
    }
    let best = covering[0];
    let bestDist = Infinity;
    for (const c of covering) {
      const mid = axis === 'h' ? c.hMid : c.wMid;
      const dist = Math.abs(value - mid);
      if (dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    return best.index;
  };

  const heightIdx = computeAxisIndex(heightCm, 'h');
  const weightIdx = computeAxisIndex(weightKg, 'w');

  // Strict prompt weight ratios: 0.42 height weight for tops/tees, 0.25 for bottoms
  const heightWeight = mode === 'bottoms' ? 0.25 : 0.42;
  const weightWeight = 1 - heightWeight;
  const weightedIndex = Math.round(heightIdx * heightWeight + weightIdx * weightWeight);
  const clampedIdx = Math.max(0, Math.min(parsed.length - 1, weightedIndex));

  // Map to available product sizes (prefer exact size in product.sizes; else nearest available in product.sizes)
  const targetEntry = parsed[clampedIdx];
  let matchedEntry = targetEntry;

  if (!product.sizes.includes(targetEntry.row.size)) {
    const validEntries = parsed.filter((p) => product.sizes.includes(p.row.size));
    if (validEntries.length === 0) {
      return {
        outOfRange: true,
        recommendedSize: customLabel,
        chartType: mode,
        availableStock: 0,
        note:
          lang === 'en'
            ? 'No standard size matches available product sizes — Custom required.'
            : 'Энэ загварт тохирох бэлэн хэмжээ байхгүй тул захиалгаар хийнэ.',
      };
    }
    matchedEntry = validEntries.reduce((best, cur) =>
      Math.abs(cur.index - clampedIdx) < Math.abs(best.index - clampedIdx) ? cur : best,
    );
  }

  const stock = getSizeStock(product, matchedEntry.row.size);

  return {
    outOfRange: false,
    recommendedSize: matchedEntry.row.size,
    matchedRow: matchedEntry.row,
    chartType: mode,
    availableStock: stock,
    note:
      lang === 'en'
        ? stock > 0
          ? `Best studio fit for ${heightCm} cm / ${weightKg} kg (${stock} in stock).`
          : `Best studio fit for ${heightCm} cm / ${weightKg} kg (Currently sold out).`
        : stock > 0
          ? `${heightCm} см / ${weightKg} кг биеийн харьцаанд ${matchedEntry.row.size} хэмжээ хамгийн тохиромжтой (${stock} ширхэг бэлэн).`
          : `${heightCm} см / ${weightKg} кг биеийн харьцаанд ${matchedEntry.row.size} хэмжээ таарна (Одоогоор дууссан).`,
  };
}
