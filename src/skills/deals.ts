import type { DealAlert, Product, RetailerName } from "../types/shopping.js";
import type { PriceTrackerSkill } from "./price-tracker.js";
import type { ProductSearchSkill } from "./product-search.js";

export interface DealFeedConfig {
  categories: string[];
  retailers: RetailerName[];
  minDiscountPercent: number;
  maxResults: number;
}

/**
 * Skill: deals
 * Aggregates and surfaces deals by scanning products against price history.
 */
export class DealsSkill {
  constructor(
    private readonly searchSkill: ProductSearchSkill,
    private readonly priceTracker: PriceTrackerSkill
  ) {}

  async fetchDealsFeed(config: DealFeedConfig): Promise<DealAlert[]> {
    const deals: DealAlert[] = [];

    for (const category of config.categories) {
      const result = await this.searchSkill.search({
        query: category,
        retailers: config.retailers,
        sortBy: "price_desc",
        limit: 20,
      });

      for (const product of result.merged.products) {
        this.priceTracker.recordPrice(product);
        const deal = this.priceTracker.detectDeal(product);
        if (deal && deal.savingsPercent >= config.minDiscountPercent) {
          deals.push(deal);
        }
      }
    }

    return deals
      .sort((a, b) => b.savingsPercent - a.savingsPercent)
      .slice(0, config.maxResults);
  }

  async findBestPrice(product: Product): Promise<{
    cheapest: Product;
    comparisonText: string;
  }> {
    const result = await this.searchSkill.search({
      query: product.title,
      sortBy: "price_asc",
      limit: 5,
    });

    const products = result.merged.products.filter(
      (p) => p.availability === "in_stock"
    );

    if (products.length === 0) {
      return {
        cheapest: product,
        comparisonText: "No comparable in-stock products found.",
      };
    }

    const cheapest = products[0];
    const lines = [
      `**Best price for** _${product.title}_:\n`,
      ...products.map(
        (p, i) =>
          `${i === 0 ? "🏆" : `${i + 1}.`} ${p.retailer} — $${p.price.toFixed(2)} ${p.currency}` +
          (p.discountPercent ? ` (-${p.discountPercent}%)` : "")
      ),
    ];

    return {
      cheapest,
      comparisonText: lines.join("\n"),
    };
  }

  formatDealsFeed(deals: DealAlert[]): string {
    if (deals.length === 0) {
      return "No deals found matching your criteria right now. Check back later!";
    }

    const lines = [`**Today's Deals** (${deals.length} found)\n`];
    for (const deal of deals) {
      lines.push(this.priceTracker.formatDealMessage(deal), "");
    }

    return lines.join("\n");
  }
}
