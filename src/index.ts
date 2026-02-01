import "dotenv/config";
import { ShoppingAgent } from "./agent/shopping-agent.js";
import { CartSkill } from "./skills/cart.js";
import { PriceTrackerSkill } from "./skills/price-tracker.js";
import { ProductSearchSkill } from "./skills/product-search.js";
import { OrderTrackerSkill } from "./skills/order-tracker.js";
import { WishlistSkill } from "./skills/wishlist.js";
import { AmazonProvider } from "./providers/amazon.js";
import { EbayProvider } from "./providers/ebay.js";
import { ShopifyProvider } from "./providers/shopify.js";

export { ShoppingAgent } from "./agent/shopping-agent.js";
export { CartSkill } from "./skills/cart.js";
export { PriceTrackerSkill } from "./skills/price-tracker.js";
export { ProductSearchSkill } from "./skills/product-search.js";
export { OrderTrackerSkill } from "./skills/order-tracker.js";
export { WishlistSkill } from "./skills/wishlist.js";
export { AmazonProvider } from "./providers/amazon.js";
export { EbayProvider } from "./providers/ebay.js";
export { ShopifyProvider } from "./providers/shopify.js";
export * from "./types/shopping.js";

/**
 * Convenience factory — builds a fully wired ShoppingAgent from env vars.
 */
export function createShoppingAgent(overrides?: {
  llmModel?: string;
}): ShoppingAgent {
  const providers: ConstructorParameters<typeof ProductSearchSkill>[0] = {};

  if (process.env.AMAZON_ASSOCIATE_TAG) {
    providers.amazon = new AmazonProvider({
      associateTag: process.env.AMAZON_ASSOCIATE_TAG!,
      accessKey: process.env.AMAZON_ACCESS_KEY!,
      secretKey: process.env.AMAZON_SECRET_KEY!,
      marketplace: process.env.AMAZON_MARKETPLACE ?? "www.amazon.com",
    });
  }

  if (process.env.EBAY_CLIENT_ID) {
    providers.ebay = new EbayProvider({
      clientId: process.env.EBAY_CLIENT_ID!,
      clientSecret: process.env.EBAY_CLIENT_SECRET!,
      environment:
        (process.env.EBAY_ENVIRONMENT as "production" | "sandbox") ??
        "production",
    });
  }

  if (process.env.SHOPIFY_STORE_DOMAIN) {
    providers.shopify = new ShopifyProvider({
      storeDomain: process.env.SHOPIFY_STORE_DOMAIN!,
      storefrontAccessToken: process.env.SHOPIFY_STOREFRONT_TOKEN!,
    });
  }

  const searchSkill = new ProductSearchSkill(providers);
  const cartSkill = new CartSkill();
  const priceTrackerSkill = new PriceTrackerSkill({
    defaultAlertThresholdPercent: Number(
      process.env.PRICE_ALERT_THRESHOLD ?? 10
    ),
    historyRetentionDays: Number(process.env.PRICE_HISTORY_DAYS ?? 90),
  });
  const orderTrackerSkill = new OrderTrackerSkill();
  const wishlistSkill = new WishlistSkill();

  return new ShoppingAgent(
    {
      llmModel: overrides?.llmModel ?? process.env.LLM_MODEL ?? "claude-opus-4-6",
      llmApiKey: process.env.LLM_API_KEY!,
    },
    {
      search: searchSkill,
      cart: cartSkill,
      priceTracker: priceTrackerSkill,
      orderTracker: orderTrackerSkill,
      wishlist: wishlistSkill,
    }
  );
}
