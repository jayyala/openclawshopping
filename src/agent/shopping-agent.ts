import type { CartSkill } from "../skills/cart.js";
import type { PriceTrackerSkill } from "../skills/price-tracker.js";
import type { ProductSearchSkill } from "../skills/product-search.js";
import type { OrderTrackerSkill } from "../skills/order-tracker.js";
import type { WishlistSkill } from "../skills/wishlist.js";
import type { ShoppingPreferences } from "../types/shopping.js";

export interface ShoppingAgentConfig {
  llmModel: string;
  llmApiKey: string;
  defaultUserId?: string;
}

export interface AgentSkills {
  search: ProductSearchSkill;
  cart: CartSkill;
  priceTracker: PriceTrackerSkill;
  orderTracker: OrderTrackerSkill;
  wishlist: WishlistSkill;
}

export interface AgentMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

export interface AgentResponse {
  text: string;
  suggestedActions?: string[];
}

const SYSTEM_PROMPT = `You are ShoppingClaw, an expert AI shopping assistant built on the OpenClaw platform.
You help users search for products, manage their cart, track orders, monitor prices, and maintain wishlists.

Available capabilities:
- search: Find products across Amazon, eBay, Shopify stores, and more
- cart: Add, remove, and view items in the shopping cart
- price-tracker: Set price alerts and track price history
- order-tracker: Track order status and shipping
- wishlist: Manage wishlists with priorities and gift annotations

Tone: Be concise, helpful, and specific. Always include prices and availability.
When multiple products match, present the top 3-5 options as a comparison.
Format prices with currency symbols. Use markdown for clarity.

If the user asks to "buy" a product, add it to the cart and confirm — never initiate actual purchases.
`;

/**
 * Core shopping agent that dispatches user intents to the right skill.
 * Wraps the OpenClaw base agent with shopping-specific tool definitions.
 */
export class ShoppingAgent {
  private conversationHistory: AgentMessage[] = [];
  private userPreferences = new Map<string, ShoppingPreferences>();

  constructor(
    private readonly config: ShoppingAgentConfig,
    private readonly skills: AgentSkills
  ) {}

  async handleMessage(
    userId: string,
    message: string
  ): Promise<AgentResponse> {
    this.conversationHistory.push({
      role: "user",
      content: message,
      timestamp: new Date(),
    });

    const intent = this.classifyIntent(message);
    let response: AgentResponse;

    switch (intent.type) {
      case "search":
        response = await this.handleSearch(userId, intent.query ?? message);
        break;
      case "add_to_cart":
        response = await this.handleAddToCart(userId, message);
        break;
      case "view_cart":
        response = this.handleViewCart(userId);
        break;
      case "set_price_alert":
        response = this.handlePriceAlert(userId, message);
        break;
      case "view_orders":
        response = this.handleViewOrders();
        break;
      case "wishlist":
        response = this.handleWishlist(userId, message);
        break;
      default:
        response = await this.handleFreeform(userId, message);
    }

    this.conversationHistory.push({
      role: "assistant",
      content: response.text,
      timestamp: new Date(),
    });

    return response;
  }

  private classifyIntent(message: string): {
    type: string;
    query?: string;
    price?: number;
  } {
    const lower = message.toLowerCase();

    if (/\b(search|find|look for|show me|what('s| is) the)\b/.test(lower)) {
      return { type: "search", query: message };
    }
    if (/\b(add|buy|get|purchase|put)\b.*\b(cart|basket)\b/.test(lower)) {
      return { type: "add_to_cart" };
    }
    if (/\b(cart|basket|bag)\b/.test(lower) && !/add|buy|put/.test(lower)) {
      return { type: "view_cart" };
    }
    if (/\b(alert|notify|track price|price drop|let me know)\b/.test(lower)) {
      return { type: "set_price_alert" };
    }
    if (/\b(order|delivery|shipped|tracking)\b/.test(lower)) {
      return { type: "view_orders" };
    }
    if (/\b(wishlist|wish list|save for later|gift)\b/.test(lower)) {
      return { type: "wishlist" };
    }

    return { type: "freeform" };
  }

  private async handleSearch(
    _userId: string,
    query: string
  ): Promise<AgentResponse> {
    const result = await this.skills.search.search({
      query,
      limit: 5,
      sortBy: "relevance",
    });

    if (result.merged.products.length === 0) {
      return {
        text: `No products found for "${query}". Try a different search term.`,
        suggestedActions: ["Search for something else"],
      };
    }

    const lines = [
      `Found **${result.merged.totalCount}** results for _"${query}"_. Here are the top picks:\n`,
    ];

    result.merged.products.forEach((p, i) => {
      const discount =
        p.discountPercent ? ` ~~$${p.originalPrice?.toFixed(2)}~~ (-${p.discountPercent}%)` : "";
      lines.push(
        `**${i + 1}. ${p.title}**`,
        `   ${p.retailer} · $${p.price.toFixed(2)} ${p.currency}${discount}`,
        p.rating ? `   ⭐ ${p.rating}/5 (${p.reviewCount?.toLocaleString()} reviews)` : "",
        `   Availability: ${p.availability === "in_stock" ? "✅ In Stock" : p.availability === "limited" ? "⚠️ Limited" : "❌ Out of Stock"}`,
        `   [View product](${p.productUrl})`,
        ""
      );
    });

    return {
      text: lines.filter(Boolean).join("\n"),
      suggestedActions: [
        "Add #1 to cart",
        "Set price alert for #1",
        "Compare prices",
        "Search for something else",
      ],
    };
  }

  private async handleAddToCart(
    userId: string,
    _message: string
  ): Promise<AgentResponse> {
    // In a real implementation, extract product from context or prompt the LLM
    const cart = this.skills.cart.getOrCreate(userId);
    return {
      text:
        cart.items.length > 0
          ? this.skills.cart.formatForMessage(userId)
          : "Which product would you like to add to your cart? Try searching first.",
      suggestedActions: ["View cart", "Continue shopping", "Checkout"],
    };
  }

  private handleViewCart(userId: string): AgentResponse {
    return {
      text: this.skills.cart.formatForMessage(userId),
      suggestedActions: ["Checkout", "Clear cart", "Continue shopping"],
    };
  }

  private handlePriceAlert(
    _userId: string,
    _message: string
  ): AgentResponse {
    return {
      text: "To set a price alert, first search for a product and tell me the target price. For example: \"Set an alert for AirPods Pro when they drop below $200\"",
      suggestedActions: ["Search for a product"],
    };
  }

  private handleViewOrders(): AgentResponse {
    const orders = this.skills.orderTracker.getActiveOrders();
    if (orders.length === 0) {
      return {
        text: "No active orders at the moment.",
        suggestedActions: ["View order history", "Start shopping"],
      };
    }

    return {
      text:
        "**Active Orders**\n\n" +
        this.skills.orderTracker.formatOrderList(orders),
      suggestedActions: orders.map((o) => `Track order #${o.orderNumber}`),
    };
  }

  private handleWishlist(userId: string, message: string): AgentResponse {
    const wishlist = this.skills.wishlist.getOrCreateDefault(userId);
    const lower = message.toLowerCase();

    if (lower.includes("show") || lower.includes("view") || lower.includes("see")) {
      return {
        text: this.skills.wishlist.formatWishlistMessage(wishlist),
        suggestedActions: ["Add item", "Share wishlist", "Move item to cart"],
      };
    }

    return {
      text: this.skills.wishlist.formatWishlistMessage(wishlist),
      suggestedActions: [
        "Add item to wishlist",
        "Share wishlist",
        "Set priority",
      ],
    };
  }

  private async handleFreeform(
    userId: string,
    message: string
  ): Promise<AgentResponse> {
    // Fallback to treating it as a search query
    return this.handleSearch(userId, message);
  }

  clearHistory(): void {
    this.conversationHistory = [];
  }

  getSystemPrompt(): string {
    return SYSTEM_PROMPT;
  }
}
