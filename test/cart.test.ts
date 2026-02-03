import { describe, it, expect, beforeEach } from "vitest";
import { CartSkill } from "../src/skills/cart.js";
import type { Product } from "../src/types/shopping.js";

const mockProduct = (overrides?: Partial<Product>): Product => ({
  id: "test-1",
  title: "Test Headphones",
  description: "Great headphones",
  price: 49.99,
  currency: "USD",
  productUrl: "https://example.com/test-1",
  retailer: "amazon",
  category: "Electronics",
  availability: "in_stock",
  tags: [],
  fetchedAt: new Date(),
  ...overrides,
});

describe("CartSkill", () => {
  let cart: CartSkill;

  beforeEach(() => {
    cart = new CartSkill();
  });

  it("creates a new cart for a user", () => {
    const c = cart.getOrCreate("user1");
    expect(c.userId).toBe("user1");
    expect(c.items).toHaveLength(0);
  });

  it("reuses existing cart for the same user", () => {
    const c1 = cart.getOrCreate("user1");
    const c2 = cart.getOrCreate("user1");
    expect(c1.id).toBe(c2.id);
  });

  it("adds a product to the cart", () => {
    const product = mockProduct();
    cart.addItem("user1", product, 2);
    const c = cart.getOrCreate("user1");
    expect(c.items).toHaveLength(1);
    expect(c.items[0].quantity).toBe(2);
  });

  it("increments quantity for duplicate products", () => {
    const product = mockProduct();
    cart.addItem("user1", product, 1);
    cart.addItem("user1", product, 3);
    const c = cart.getOrCreate("user1");
    expect(c.items).toHaveLength(1);
    expect(c.items[0].quantity).toBe(4);
  });

  it("removes an item from the cart", () => {
    const p1 = mockProduct({ id: "a" });
    const p2 = mockProduct({ id: "b" });
    cart.addItem("user1", p1);
    cart.addItem("user1", p2);
    cart.removeItem("user1", "a");
    const c = cart.getOrCreate("user1");
    expect(c.items).toHaveLength(1);
    expect(c.items[0].product.id).toBe("b");
  });

  it("updates item quantity", () => {
    const product = mockProduct();
    cart.addItem("user1", product, 5);
    cart.updateQuantity("user1", product.id, 2);
    const c = cart.getOrCreate("user1");
    expect(c.items[0].quantity).toBe(2);
  });

  it("removes item when quantity set to 0", () => {
    const product = mockProduct();
    cart.addItem("user1", product);
    cart.updateQuantity("user1", product.id, 0);
    const c = cart.getOrCreate("user1");
    expect(c.items).toHaveLength(0);
  });

  it("calculates correct subtotal", () => {
    cart.addItem("user1", mockProduct({ id: "a", price: 10.0 }), 2);
    cart.addItem("user1", mockProduct({ id: "b", price: 25.99 }), 1);
    const summary = cart.getSummary("user1", "US");
    expect(summary.subtotal).toBe(45.99);
    expect(summary.itemCount).toBe(3);
  });

  it("applies free shipping over $35 threshold", () => {
    cart.addItem("user1", mockProduct({ id: "a", price: 40.0 }));
    const summary = cart.getSummary("user1");
    expect(summary.estimatedShipping).toBe(0);
  });

  it("charges shipping under $35 threshold", () => {
    cart.addItem("user1", mockProduct({ id: "a", price: 12.0 }));
    const summary = cart.getSummary("user1");
    expect(summary.estimatedShipping).toBe(5.99);
  });

  it("calculates savings for discounted products", () => {
    const product = mockProduct({ price: 30.0, originalPrice: 50.0 });
    cart.addItem("user1", product, 2);
    const summary = cart.getSummary("user1");
    expect(summary.savings).toBe(40.0);
  });

  it("clears the cart", () => {
    cart.addItem("user1", mockProduct({ id: "a" }));
    cart.addItem("user1", mockProduct({ id: "b" }));
    cart.clearCart("user1");
    const c = cart.getOrCreate("user1");
    expect(c.items).toHaveLength(0);
  });
});
