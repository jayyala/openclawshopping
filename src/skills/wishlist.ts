import { randomUUID } from "crypto";
import type {
  Wishlist,
  WishlistItem,
  Product,
} from "../types/shopping.js";

const PRIORITY_EMOJIS = {
  high: "🔴",
  medium: "🟡",
  low: "🟢",
};

/**
 * Skill: wishlist
 * Manage named wishlists with priorities, notes, and shareable links.
 */
export class WishlistSkill {
  private wishlists = new Map<string, Wishlist>();

  createWishlist(userId: string, name: string, isPublic = false): Wishlist {
    const wishlist: Wishlist = {
      id: randomUUID(),
      userId,
      name,
      items: [],
      isPublic,
      shareUrl: isPublic
        ? `https://openclaw.shopping/wish/${randomUUID()}`
        : undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.wishlists.set(wishlist.id, wishlist);
    return wishlist;
  }

  getOrCreateDefault(userId: string): Wishlist {
    const existing = [...this.wishlists.values()].find(
      (w) => w.userId === userId && w.name === "My Wishlist"
    );
    return existing ?? this.createWishlist(userId, "My Wishlist");
  }

  getUserWishlists(userId: string): Wishlist[] {
    return [...this.wishlists.values()].filter((w) => w.userId === userId);
  }

  getWishlist(wishlistId: string): Wishlist | undefined {
    return this.wishlists.get(wishlistId);
  }

  addItem(
    wishlistId: string,
    product: Product,
    options?: {
      priority?: WishlistItem["priority"];
      notes?: string;
      giftFor?: string;
    }
  ): Wishlist | null {
    const wishlist = this.wishlists.get(wishlistId);
    if (!wishlist) return null;

    const existing = wishlist.items.find((i) => i.product.id === product.id);
    if (existing) return wishlist; // Already in list

    const item: WishlistItem = {
      product,
      addedAt: new Date(),
      priority: options?.priority ?? "medium",
      notes: options?.notes,
      giftFor: options?.giftFor,
    };
    wishlist.items.push(item);
    wishlist.updatedAt = new Date();
    return wishlist;
  }

  removeItem(wishlistId: string, productId: string): Wishlist | null {
    const wishlist = this.wishlists.get(wishlistId);
    if (!wishlist) return null;

    wishlist.items = wishlist.items.filter((i) => i.product.id !== productId);
    wishlist.updatedAt = new Date();
    return wishlist;
  }

  updatePriority(
    wishlistId: string,
    productId: string,
    priority: WishlistItem["priority"]
  ): Wishlist | null {
    const wishlist = this.wishlists.get(wishlistId);
    if (!wishlist) return null;

    const item = wishlist.items.find((i) => i.product.id === productId);
    if (item) {
      item.priority = priority;
      wishlist.updatedAt = new Date();
    }
    return wishlist;
  }

  makePublic(wishlistId: string): Wishlist | null {
    const wishlist = this.wishlists.get(wishlistId);
    if (!wishlist) return null;

    wishlist.isPublic = true;
    wishlist.shareUrl = `https://openclaw.shopping/wish/${randomUUID()}`;
    wishlist.updatedAt = new Date();
    return wishlist;
  }

  formatWishlistMessage(wishlist: Wishlist): string {
    if (wishlist.items.length === 0) {
      return `**${wishlist.name}** is empty. Say "add [product] to my wishlist" to get started.`;
    }

    const sorted = wishlist.items
      .slice()
      .sort((a, b) => {
        const order = { high: 0, medium: 1, low: 2 };
        return order[a.priority] - order[b.priority];
      });

    const lines = [`**${wishlist.name}** (${wishlist.items.length} items)`, ""];
    for (const item of sorted) {
      const emoji = PRIORITY_EMOJIS[item.priority];
      lines.push(
        `${emoji} ${item.product.title} — $${item.product.price.toFixed(2)} ${item.product.currency}`
      );
      if (item.giftFor) lines.push(`   Gift for: ${item.giftFor}`);
      if (item.notes) lines.push(`   Note: ${item.notes}`);
    }

    if (wishlist.shareUrl) {
      lines.push("");
      lines.push(`[Share this list](${wishlist.shareUrl})`);
    }

    return lines.join("\n");
  }
}
