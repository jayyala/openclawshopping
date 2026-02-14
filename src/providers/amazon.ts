import axios from "axios";
import type { Product, SearchQuery, SearchResult } from "../types/shopping.js";

export interface AmazonProviderConfig {
  associateTag: string;
  accessKey: string;
  secretKey: string;
  marketplace: string;
}

export class AmazonProvider {
  private config: AmazonProviderConfig;
  private baseUrl = "https://webservices.amazon.com/paapi5";

  constructor(config: AmazonProviderConfig) {
    this.config = config;
  }

  async search(query: SearchQuery): Promise<SearchResult> {
    const params = this.buildSearchParams(query);

    try {
      const response = await axios.post(
        `${this.baseUrl}/searchitems`,
        params,
        {
          headers: this.buildAuthHeaders("SearchItems"),
          timeout: 10_000,
        }
      );

      const items = response.data?.SearchResult?.Items ?? [];
      const products = items.map((item: Record<string, unknown>) =>
        this.mapItemToProduct(item)
      );

      return {
        query: query.query,
        products,
        totalCount: response.data?.SearchResult?.TotalResultCount ?? products.length,
        page: query.page ?? 1,
        hasNextPage: products.length === (query.limit ?? 10),
        searchedAt: new Date(),
      };
    } catch (err) {
      throw new Error(`Amazon search failed: ${(err as Error).message}`);
    }
  }

  async getProduct(asin: string): Promise<Product> {
    try {
      const response = await axios.post(
        `${this.baseUrl}/getitems`,
        { ItemIds: [asin], Resources: this.defaultResources() },
        { headers: this.buildAuthHeaders("GetItems"), timeout: 10_000 }
      );

      const item = response.data?.ItemsResult?.Items?.[0];
      if (!item) throw new Error(`ASIN ${asin} not found`);
      return this.mapItemToProduct(item);
    } catch (err) {
      throw new Error(`Amazon product fetch failed: ${(err as Error).message}`);
    }
  }

  private buildSearchParams(query: SearchQuery): Record<string, unknown> {
    return {
      Keywords: query.query,
      SearchIndex: query.category ?? "All",
      ItemCount: query.limit ?? 10,
      ItemPage: query.page ?? 1,
      MinPrice: query.minPrice ? Math.round(query.minPrice * 100) : undefined,
      MaxPrice: query.maxPrice ? Math.round(query.maxPrice * 100) : undefined,
      SortBy: this.mapSortBy(query.sortBy),
      Resources: this.defaultResources(),
      PartnerTag: this.config.associateTag,
      PartnerType: "Associates",
      Marketplace: this.config.marketplace,
    };
  }

  private mapSortBy(
    sortBy: SearchQuery["sortBy"]
  ): string | undefined {
    const map: Record<NonNullable<SearchQuery["sortBy"]>, string> = {
      price_asc: "Price:LowToHigh",
      price_desc: "Price:HighToLow",
      rating: "AvgCustomerReviews",
      relevance: "Relevance",
      newest: "NewestArrivals",
    };
    return sortBy ? map[sortBy] : undefined;
  }

  private defaultResources(): string[] {
    return [
      "Images.Primary.Large",
      "ItemInfo.Title",
      "ItemInfo.ByLineInfo",
      "Offers.Listings.Price",
      "Offers.Listings.SavingBasis",
      "Offers.Listings.Availability.Type",
      "CustomerReviews.Count",
      "CustomerReviews.StarRating",
    ];
  }

  private buildAuthHeaders(_operation: string): Record<string, string> {
    // Simplified — real implementation uses AWS SigV4
    return {
      "Content-Type": "application/json; charset=utf-8",
      "X-Amz-Target": `com.amazon.paapi5.v1.ProductAdvertisingAPIv1.SearchItems`,
    };
  }

  private mapItemToProduct(item: Record<string, unknown>): Product {
    const info = item["ItemInfo"] as Record<string, unknown> | undefined;
    const title =
      (info?.["Title"] as Record<string, unknown>)?.["DisplayValue"] ??
      "Unknown";

    const offers = item["Offers"] as Record<string, unknown> | undefined;
    const listing = (
      (offers?.["Listings"] as unknown[]) ?? []
    )[0] as Record<string, unknown> | undefined;
    const priceObj = listing?.["Price"] as Record<string, unknown> | undefined;
    const price = (priceObj?.["Amount"] as number) ?? 0;
    const currency = (priceObj?.["Currency"] as string) ?? "USD";

    const savingBasis = listing?.["SavingBasis"] as
      | Record<string, unknown>
      | undefined;
    const originalPrice = savingBasis?.["Amount"] as number | undefined;

    const availability =
      ((listing?.["Availability"] as Record<string, unknown>)?.["Type"] as
        | string
        | undefined) === "Now"
        ? "in_stock"
        : "out_of_stock";

    const reviews = item["CustomerReviews"] as
      | Record<string, unknown>
      | undefined;

    const images = item["Images"] as Record<string, unknown> | undefined;
    const imageUrl = (
      (images?.["Primary"] as Record<string, unknown>)?.["Large"] as
        | Record<string, unknown>
        | undefined
    )?.["URL"] as string | undefined;

    return {
      id: `amazon-${item["ASIN"]}`,
      title: title as string,
      description: "",
      price,
      currency,
      originalPrice,
      discountPercent:
        originalPrice && price
          ? Math.round(((originalPrice - price) / originalPrice) * 100)
          : undefined,
      imageUrl,
      productUrl: item["DetailPageURL"] as string,
      retailer: "amazon",
      category: "General",
      rating: reviews?.["StarRating"] as number | undefined,
      reviewCount: reviews?.["Count"] as number | undefined,
      availability,
      asin: item["ASIN"] as string,
      tags: [],
      fetchedAt: new Date(),
    };
  }
}

// consistency pass
