export type MotifType = 'spike' | 'chain' | 'fluid' | 'reticle' | 'orb' | 'crest';

export type GarmentType = 'hoodie' | 'tee' | 'jacket' | 'cargo' | 'cap' | 'beanie';

export type OrderStatus = 'pending_verification' | 'verified' | 'shipped' | 'cancelled';

export interface TopSizeRow {
  size: string;
  heightRange: string;
  weightRange: string;
  chestCm: string;
  shoulderCm: string;
  lengthCm: string;
  sleeveCm: string;
}

export interface BottomSizeRow {
  size: string;
  heightRange: string;
  weightRange: string;
  waistCm: string;
  lengthCm: string;
  thighCm: string;
}

export interface CustomSizeChartRow {
  size: string;
  heightRange: string;
  weightRange: string;
  values: string[];
}

export interface CustomSizeChart {
  mode: 'tops' | 'bottoms' | 'accessories' | 'custom';
  columns?: string[];
  rows?: CustomSizeChartRow[];
  tops?: TopSizeRow[];
  bottoms?: BottomSizeRow[];
  accessorySizeLabel?: string;
  accessoryRange?: string;
  accessoryNote?: string;
}

export interface ProductColorVariant {
  name: string;
  hex: string;
  imageUrl?: string;
}

export interface Product {
  id: string;
  name: string;
  nameEn?: string;
  sku: string;
  category: string;
  brand?: string;
  price: number;
  compareAtPrice?: number;
  colorName?: string;
  colorHex?: string;
  description: string;
  descriptionEn?: string;
  fabricSpec: string;
  fabricSpecEn?: string;
  motifType: MotifType;
  garmentType: GarmentType;
  sizes: string[];
  colors?: ProductColorVariant[];
  stock: number;
  active: boolean;
  sizeStock?: Record<string, number>;
  unlimitedStock?: boolean;
  allowPreorder?: boolean;
  featured?: boolean;
  displayOrder?: number;
  dropTag?: string;
  dropTagEn?: string;
  imageUrl?: string;
  hoverImageUrl?: string;
  galleryUrls?: string[];
  hasExternalMedia?: boolean;
  customSizeChart?: CustomSizeChart;
  publishAtMs?: number;
  lastReservationOrderId?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface ProductMediaColorImage {
  name: string;
  imageUrl: string;
}

export interface ProductMedia {
  hoverImageUrl?: string;
  galleryUrls?: string[];
  colorImages?: ProductMediaColorImage[];
  updatedAtMs?: number;
}

export interface ProductCostRecord {
  productId: string;
  costPrice: number;
  updatedAtMs?: number;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  size: string;
  color?: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  instagramUsername?: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  items: OrderItem[];
  itemsCount: number;
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: 'bank_transfer';
  bankTransferRef: string;
  senderBankName: string;
  senderAccountName: string;
  status: OrderStatus;
  discountAmount?: number;
  appliedBundles?: AppliedBundleSummary[];
  transferNote?: string;
  stockDeducted?: boolean;
  expiresAtMs?: number;
  adminNotes?: string;
  verifiedBy?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OrderStatusLookup {
  orderId?: string;
  orderNumber: string;
  status: OrderStatus;
  itemsCount: number;
  itemsSummary: string[];
  total: number;
  igHash?: string;
  expiresAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StoreCategory {
  id: string;
  label: string;
  labelEn?: string;
}

export interface ProductBundle {
  id: string;
  name: string;
  description?: string;
  productIds: string[];
  bundlePrice: number;
  active: boolean;
}

export interface AppliedBundleSummary {
  id: string;
  name: string;
  productIds: string[];
  retailTotal: number;
  bundlePrice: number;
  savings: number;
  count: number;
}

export interface StoreSizeCharts {
  tops: TopSizeRow[];
  tees: TopSizeRow[];
  bottoms: BottomSizeRow[];
  accessorySizeLabel: string;
  accessoryRange: string;
  accessoryNote: string;
}

export type TextFontChoice = 'default' | 'display' | 'sans' | 'mono';

export interface TextStyleOverride {
  font?: TextFontChoice;
  scale?: number;
}

export interface TextOffsetOverride {
  x?: number;
  y?: number;
}

export interface StoreConfig {
  bankName: string;
  bankNameEn?: string;
  accountHolder: string;
  accountHolderEn?: string;
  accountNumber: string;
  transferInstructions: string;
  transferInstructionsEn?: string;
  currency: string;
  freeShippingThreshold: number;
  flatShippingFee: number;
  reservationWindowHours?: number;
  categories: StoreCategory[];
  bundles: ProductBundle[];
  sizeCharts: StoreSizeCharts;
  siteContent: Record<string, string>;
  siteContentEn?: Record<string, string>;
  textOffsets?: Record<string, TextOffsetOverride>;
  textStyles?: Record<string, TextStyleOverride>;
  customTexts?: Record<string, unknown>;
  catalogVersion?: number;
  updatedAtMs?: number;
}

export type AdminRole = 'viewer' | 'admin' | 'owner';

export interface AdminRecord {
  uid: string;
  email: string;
  role: AdminRole;
  addedAtMs?: number;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  size: string;
  color?: string;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
  garmentType: GarmentType;
  motifType: MotifType;
}

export type AppRoute = '/' | '/collection' | '/sizing' | '/admin';

export type AppLanguage = 'mn' | 'en';

export type PriceFilter = 'all' | 'under_150' | '150_300' | 'over_300';

export type AddedWindowFilter = 'all' | '7d' | '30d' | 'older';
