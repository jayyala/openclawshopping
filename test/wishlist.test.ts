import { describe, it, expect, beforeEach } from "vitest";
import { WishlistSkill } from "../src/skills/wishlist.js";
import type { Product } from "../src/types/shopping.js";

const mockProduct = (id: string, price = 29.99): Product => ({
  id,
  title: `Product ${id}`,
  description: "",
  price,
  currency: "USD",
  productUrl: `https://example.com/p/${id}`,
  retailer: "ebay",
  category: "General",
  availability: "in_stock",
  tags: [],
  fetchedAt: new Date(),
});

describe("WishlistSkill", () => {
  let wishlistSkill: WishlistSkill;

  beforeEach(() => {
    wishlistSkill = new WishlistSkill();
  });

  it("creates a wishlist", () => {
    const wl = wishlistSkill.createWishlist("user1", "Birthday Gifts");
    expect(wl.name).toBe("Birthday Gifts");
    expect(wl.items).toHaveLength(0);
    expect(wl.isPublic).toBe(false);
  });

  it("creates or reuses the default wishlist", () => {
    const wl1 = wishlistSkill.getOrCreateDefault("user1");
    const wl2 = wishlistSkill.getOrCreateDefault("user1");
    expect(wl1.id).toBe(wl2.id);
    expect(wl1.name).toBe("My Wishlist");
  });

  it("adds an item to a wishlist", () => {
    const wl = wishlistSkill.createWishlist("user1", "Gadgets");
    wishlistSkill.addItem(wl.id, mockProduct("g1"), { priority: "high" });
    const updated = wishlistSkill.getWishlist(wl.id)!;
    expect(updated.items).toHaveLength(1);
    expect(updated.items[0].priority).toBe("high");
  });

  it("does not add duplicate items", () => {
    const wl = wishlistSkill.createWishlist("user1", "Gadgets");
    wishlistSkill.addItem(wl.id, mockProduct("g1"));
    wishlistSkill.addItem(wl.id, mockProduct("g1"));
    const updated = wishlistSkill.getWishlist(wl.id)!;
    expect(updated.items).toHaveLength(1);
  });

  it("removes an item", () => {
    const wl = wishlistSkill.createWishlist("user1", "Gadgets");
    wishlistSkill.addItem(wl.id, mockProduct("g1"));
    wishlistSkill.addItem(wl.id, mockProduct("g2"));
    wishlistSkill.removeItem(wl.id, "g1");
    const updated = wishlistSkill.getWishlist(wl.id)!;
    expect(updated.items).toHaveLength(1);
    expect(updated.items[0].product.id).toBe("g2");
  });

  it("updates item priority", () => {
    const wl = wishlistSkill.createWishlist("user1", "Test");
    wishlistSkill.addItem(wl.id, mockProduct("g1"), { priority: "low" });
    wishlistSkill.updatePriority(wl.id, "g1", "high");
    const updated = wishlistSkill.getWishlist(wl.id)!;
    expect(updated.items[0].priority).toBe("high");
  });

  it("makes a wishlist public and generates a share URL", () => {
    const wl = wishlistSkill.createWishlist("user1", "Public List");
    expect(wl.shareUrl).toBeUndefined();
    const updated = wishlistSkill.makePublic(wl.id)!;
    expect(updated.isPublic).toBe(true);
    expect(updated.shareUrl).toMatch(/^https:\/\/openclaw\.shopping\/wish\//);
  });

  it("lists user wishlists", () => {
    wishlistSkill.createWishlist("user1", "List A");
    wishlistSkill.createWishlist("user1", "List B");
    wishlistSkill.createWishlist("user2", "Other");
    expect(wishlistSkill.getUserWishlists("user1")).toHaveLength(2);
    expect(wishlistSkill.getUserWishlists("user2")).toHaveLength(1);
  });
});
