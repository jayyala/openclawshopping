import axios from "axios";
import type { Product, SearchQuery, SearchResult } from "../types/shopping.js";

export interface ShopifyProviderConfig {
  storeDomain: string; // e.g., "mystore.myshopify.com"
  storefrontAccessToken: string;
}

const STOREFRONT_QUERY = /* GraphQL */ `
  query SearchProducts($query: String!, $first: Int!, $after: String, $sortKey: ProductSortKeys, $reverse: Boolean) {
    products(query: $query, first: $first, after: $after, sortKey: $sortKey, reverse: $reverse) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        cursor
        node {
          id
          title
          description
          handle
          productType
          tags
          featuredImage {
            url
            altText
          }
          priceRange {
            minVariantPrice {
              amount
              currencyCode
            }
          }
          compareAtPriceRange {
            minVariantPrice {
              amount
              currencyCode
            }
          }
          totalInventory
          rating: metafield(namespace: "reviews", key: "rating") {
            value
          }
        }
      }
    }
  }
`;

export class ShopifyProvider {
  private config: ShopifyProviderConfig;

  constructor(config: ShopifyProviderConfig) {
    this.config = config;
  }

  async search(query: SearchQuery): Promise<SearchResult> {
    const { sortKey, reverse } = this.mapSortBy(query.sortBy);

    let priceFilter = "";
    if (query.minPrice !== undefined) priceFilter += ` price:>=${query.minPrice}`;
    if (query.maxPrice !== undefined) priceFilter += ` price:<=${query.maxPrice}`;

    try {
      const response = await axios.post(
        `https://${this.config.storeDomain}/api/2024-10/graphql.json`,
        {
          query: STOREFRONT_QUERY,
          variables: {
            query: query.query + priceFilter,
            first: query.limit ?? 10,
            sortKey,
            reverse,
          },
        },
        {
          headers: {
            "X-Shopify-Storefront-Access-Token": this.config.storefrontAccessToken,
            "Content-Type": "application/json",
          },
          timeout: 10_000,
        }
      );

      const edges: Array<{ node: Record<string, unknown> }> =
        response.data?.data?.products?.edges ?? [];
      const pageInfo = response.data?.data?.products?.pageInfo;
      const products = edges.map(({ node }) => this.mapNodeToProduct(node));

      return {
        query: query.query,
        products,
        totalCount: products.length,
        page: query.page ?? 1,
        hasNextPage: pageInfo?.hasNextPage ?? false,
        searchedAt: new Date(),
      };
    } catch (err) {
      throw new Error(`Shopify search failed: ${(err as Error).message}`);
    }
  }

  private mapSortBy(
    sortBy: SearchQuery["sortBy"]
  ): { sortKey: string; reverse: boolean } {
    switch (sortBy) {
      case "price_asc":
        return { sortKey: "PRICE", reverse: false };
      case "price_desc":
        return { sortKey: "PRICE", reverse: true };
      case "newest":
        return { sortKey: "CREATED_AT", reverse: true };
      case "rating":
        return { sortKey: "BEST_SELLING", reverse: false };
      default:
        return { sortKey: "RELEVANCE", reverse: false };
    }
  }

  private mapNodeToProduct(node: Record<string, unknown>): Product {
    const priceRange = node["priceRange"] as Record<string, unknown> | undefined;
    const minPrice = priceRange?.["minVariantPrice"] as Record<string, unknown> | undefined;
    const price = parseFloat((minPrice?.["amount"] as string) ?? "0");
    const currency = (minPrice?.["currencyCode"] as string) ?? "USD";

    const compareAtPriceRange = node["compareAtPriceRange"] as Record<string, unknown> | undefined;
    const compareAtMin = compareAtPriceRange?.["minVariantPrice"] as Record<string, unknown> | undefined;
    const originalPrice = compareAtMin?.["amount"]
      ? parseFloat(compareAtMin["amount"] as string)
      : undefined;

    const featuredImage = node["featuredImage"] as Record<string, unknown> | undefined;

    const handle = node["handle"] as string;
    const productUrl = `https://${this.config.storeDomain}/products/${handle}`;

    const ratingField = node["rating"] as Record<string, unknown> | undefined;
    const rating = ratingField?.["value"]
      ? parseFloat(ratingField["value"] as string)
      : undefined;

    const inventory = node["totalInventory"] as number | undefined;

    return {
      id: `shopify-${(node["id"] as string).split("/").pop()}`,
      title: node["title"] as string,
      description: node["description"] as string,
      price,
      currency,
      originalPrice,
      discountPercent:
        originalPrice && price
          ? Math.round(((originalPrice - price) / originalPrice) * 100)
          : undefined,
      imageUrl: featuredImage?.["url"] as string | undefined,
      productUrl,
      retailer: "shopify",
      category: (node["productType"] as string) || "General",
      rating,
      availability:
        inventory === undefined
          ? "in_stock"
          : inventory > 5
          ? "in_stock"
          : inventory > 0
          ? "limited"
          : "out_of_stock",
      tags: (node["tags"] as string[]) ?? [],
      fetchedAt: new Date(),
    };
  }
}

// consistency pass
