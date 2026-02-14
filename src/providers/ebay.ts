import axios from "axios";
import type { Product, SearchQuery, SearchResult } from "../types/shopping.js";

export interface EbayProviderConfig {
  clientId: string;
  clientSecret: string;
  environment: "production" | "sandbox";
}

export class EbayProvider {
  private config: EbayProviderConfig;
  private accessToken?: string;
  private tokenExpiresAt?: Date;

  private get baseUrl(): string {
    return this.config.environment === "sandbox"
      ? "https://api.sandbox.ebay.com"
      : "https://api.ebay.com";
  }

  constructor(config: EbayProviderConfig) {
    this.config = config;
  }

  async search(query: SearchQuery): Promise<SearchResult> {
    const token = await this.getAccessToken();
    const params = this.buildSearchParams(query);

    try {
      const response = await axios.get(
        `${this.baseUrl}/buy/browse/v1/item_summary/search`,
        {
          params,
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
          },
          timeout: 10_000,
        }
      );

      const items = response.data?.itemSummaries ?? [];
      const products = items.map((item: Record<string, unknown>) =>
        this.mapItemToProduct(item)
      );

      return {
        query: query.query,
        products,
        totalCount: response.data?.total ?? products.length,
        page: query.page ?? 1,
        hasNextPage: !!response.data?.next,
        searchedAt: new Date(),
      };
    } catch (err) {
      throw new Error(`eBay search failed: ${(err as Error).message}`);
    }
  }

  async getProduct(itemId: string): Promise<Product> {
    const token = await this.getAccessToken();

    try {
      const response = await axios.get(
        `${this.baseUrl}/buy/browse/v1/item/${itemId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
          },
          timeout: 10_000,
        }
      );

      return this.mapItemToProduct(response.data);
    } catch (err) {
      throw new Error(`eBay product fetch failed: ${(err as Error).message}`);
    }
  }

  private buildSearchParams(
    query: SearchQuery
  ): Record<string, string | number> {
    const params: Record<string, string | number> = {
      q: query.query,
      limit: query.limit ?? 10,
      offset: ((query.page ?? 1) - 1) * (query.limit ?? 10),
    };

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      const filter: string[] = [];
      if (query.minPrice !== undefined)
        filter.push(`price:[${query.minPrice}]`);
      if (query.maxPrice !== undefined)
        filter.push(`price:[..${query.maxPrice}]`);
      params["filter"] = filter.join(",");
    }

    const sortMap: Record<NonNullable<SearchQuery["sortBy"]>, string> = {
      price_asc: "price",
      price_desc: "-price",
      rating: "bestMatch",
      relevance: "bestMatch",
      newest: "newlyListed",
    };
    if (query.sortBy) params["sort"] = sortMap[query.sortBy];

    return params;
  }

  private async getAccessToken(): Promise<string> {
    if (this.accessToken && this.tokenExpiresAt && this.tokenExpiresAt > new Date()) {
      return this.accessToken;
    }

    const credentials = Buffer.from(
      `${this.config.clientId}:${this.config.clientSecret}`
    ).toString("base64");

    const response = await axios.post(
      `${this.baseUrl}/identity/v1/oauth2/token`,
      "grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope",
      {
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    this.accessToken = response.data.access_token;
    this.tokenExpiresAt = new Date(
      Date.now() + response.data.expires_in * 1000
    );
    return this.accessToken!;
  }

  private mapItemToProduct(item: Record<string, unknown>): Product {
    const priceObj = item["price"] as Record<string, unknown> | undefined;
    const price = parseFloat((priceObj?.["value"] as string) ?? "0");
    const currency = (priceObj?.["currency"] as string) ?? "USD";

    const images = item["thumbnailImages"] as
      | Array<Record<string, unknown>>
      | undefined;
    const imageUrl = images?.[0]?.["imageUrl"] as string | undefined;

    return {
      id: `ebay-${item["itemId"]}`,
      title: item["title"] as string,
      description: (item["shortDescription"] as string) ?? "",
      price,
      currency,
      imageUrl,
      productUrl: item["itemWebUrl"] as string,
      retailer: "ebay",
      category: (item["categories"] as Array<Record<string, unknown>>)?.[0]?.["categoryName"] as string ?? "General",
      availability:
        (item["availabilities"] as string[] | undefined)?.includes("IN_STOCK")
          ? "in_stock"
          : "out_of_stock",
      tags: (item["topRatedBuyingExperience"] as boolean) ? ["top-rated"] : [],
      fetchedAt: new Date(),
    };
  }
}

// consistency pass
