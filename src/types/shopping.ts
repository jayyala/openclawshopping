export interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: string;
  originalPrice?: number;
  discountPercent?: number;
  imageUrl?: string;
  productUrl: string;
  retailer: RetailerName;
  category: string;
  rating?: number;
  reviewCount?: number;
  availability: "in_stock" | "out_of_stock" | "limited";
  asin?: string; // Amazon-specific
  sku?: string;
  tags: string[];
  fetchedAt: Date;
}

export type RetailerName =
  | "amazon"
  | "ebay"
  | "walmart"
  | "target"
  | "shopify"
  | "etsy"
  | "bestbuy"
  | "generic";

export interface CartItem {
  product: Product;
  quantity: number;
  addedAt: Date;
  notes?: string;
}

export interface Cart {
  id: string;
  userId: string;
  items: CartItem[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CartSummary {
  itemCount: number;
  subtotal: number;
  currency: string;
  estimatedTax?: number;
  estimatedShipping?: number;
  total?: number;
  savings?: number;
}

export interface PriceAlert {
  id: string;
  userId: string;
  product: Product;
  targetPrice: number;
  currentPrice: number;
  currency: string;
  notifyChannels: string[];
  active: boolean;
  createdAt: Date;
  triggeredAt?: Date;
}

export interface PriceHistory {
  productId: string;
  retailer: RetailerName;
  entries: PriceHistoryEntry[];
}

export interface PriceHistoryEntry {
  price: number;
  currency: string;
  timestamp: Date;
}

export interface Order {
  id: string;
  retailer: RetailerName;
  orderNumber: string;
  status: OrderStatus;
  items: OrderItem[];
  placedAt: Date;
  estimatedDelivery?: Date;
  deliveredAt?: Date;
  trackingNumber?: string;
  trackingUrl?: string;
  shippingAddress: Address;
  total: number;
  currency: string;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "out_for_delivery"
  | "delivered"
  | "cancelled"
  | "returned";

export interface OrderItem {
  product: Product;
  quantity: number;
  priceAtPurchase: number;
}

export interface Address {
  name: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface WishlistItem {
  product: Product;
  addedAt: Date;
  priority: "low" | "medium" | "high";
  notes?: string;
  giftFor?: string;
}

export interface Wishlist {
  id: string;
  userId: string;
  name: string;
  items: WishlistItem[];
  isPublic: boolean;
  shareUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SearchQuery {
  query: string;
  retailers?: RetailerName[];
  minPrice?: number;
  maxPrice?: number;
  category?: string;
  sortBy?: "price_asc" | "price_desc" | "rating" | "relevance" | "newest";
  limit?: number;
  page?: number;
}

export interface SearchResult {
  query: string;
  products: Product[];
  totalCount: number;
  page: number;
  hasNextPage: boolean;
  searchedAt: Date;
}

export interface DealAlert {
  id: string;
  product: Product;
  previousPrice: number;
  currentPrice: number;
  savingsAmount: number;
  savingsPercent: number;
  dealQuality: "good" | "great" | "exceptional";
  expiresAt?: Date;
  detectedAt: Date;
}

export interface ShoppingPreferences {
  userId: string;
  preferredRetailers: RetailerName[];
  defaultCurrency: string;
  priceAlertThreshold: number; // percentage drop to trigger alert
  enableDealAlerts: boolean;
  notifyChannels: string[];
  budgetLimits?: Record<string, number>; // category -> max price
}
