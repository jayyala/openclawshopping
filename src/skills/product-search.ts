import type { SearchQuery, SearchResult, RetailerName } from "../types/shopping.js";
import type { AmazonProvider } from "../providers/amazon.js";
import type { EbayProvider } from "../providers/ebay.js";
import type { ShopifyProvider } from "../providers/shopify.js";

export interface SearchProviders {
  amazon?: AmazonProvider;
  ebay?: EbayProvider;
  shopify?: ShopifyProvider;
}

export interface MultiRetailerSearchResult {
  results: Record<RetailerName, SearchResult>;
  merged: SearchResult;
}

/**
 * Skill: product-search
 * Searches one or more retailers and merges results into a single ranked list.
 */
export class ProductSearchSkill {
  constructor(private readonly providers: SearchProviders) {}

  async search(query: SearchQuery): Promise<MultiRetailerSearchResult> {
    const retailers = query.retailers ?? (Object.keys(this.providers) as RetailerName[]);
    const enabled = retailers.filter((r) => r in this.providers);

    const settled = await Promise.allSettled(
      enabled.map(async (retailer) => {
        const result = await this.searchRetailer(retailer, query);
        return { retailer, result };
      })
    );

    const results: Partial<Record<RetailerName, SearchResult>> = {};
    for (const outcome of settled) {
      if (outcome.status === "fulfilled") {
        results[outcome.value.retailer] = outcome.value.result;
      }
    }

    const merged = this.mergeAndRank(results as Record<RetailerName, SearchResult>, query);

    return { results: results as Record<RetailerName, SearchResult>, merged };
  }

  private async searchRetailer(
    retailer: RetailerName,
    query: SearchQuery
  ): Promise<SearchResult> {
    switch (retailer) {
      case "amazon":
        return this.providers.amazon!.search(query);
      case "ebay":
        return this.providers.ebay!.search(query);
      case "shopify":
        return this.providers.shopify!.search(query);
      default:
        throw new Error(`Unsupported retailer: ${retailer}`);
    }
  }

  private mergeAndRank(
    results: Record<RetailerName, SearchResult>,
    query: SearchQuery
  ): SearchResult {
    const allProducts = Object.values(results).flatMap((r) => r.products);

    const sorted = allProducts.slice().sort((a, b) => {
      switch (query.sortBy) {
        case "price_asc":
          return a.price - b.price;
        case "price_desc":
          return b.price - a.price;
        case "rating":
          return (b.rating ?? 0) - (a.rating ?? 0);
        default:
          // relevance: prefer in-stock, then by review count
          if (a.availability === "in_stock" && b.availability !== "in_stock") return -1;
          if (b.availability === "in_stock" && a.availability !== "in_stock") return 1;
          return (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
      }
    });

    const totalCount = Object.values(results).reduce(
      (sum, r) => sum + r.totalCount,
      0
    );

    return {
      query: query.query,
      products: sorted.slice(0, query.limit ?? 10),
      totalCount,
      page: query.page ?? 1,
      hasNextPage: Object.values(results).some((r) => r.hasNextPage),
      searchedAt: new Date(),
    };
  }
}
