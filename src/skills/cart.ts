import { randomUUID } from "crypto";
import type {
  Cart,
  CartItem,
  CartSummary,
  Product,
} from "../types/shopping.js";

const TAX_RATES: Record<string, number> = {
  US: 0.08,
  CA: 0.13,
  GB: 0.20,
  AU: 0.10,
  DE: 0.19,
};

/**
 * Skill: cart
 * In-memory cart management. Swap the store for a DB adapter in production.
 */
export class CartSkill {
  private carts = new Map<string, Cart>();

  getOrCreate(userId: string): Cart {
    const existing = [...this.carts.values()].find(
      (c) => c.userId === userId
    );
    if (existing) return existing;

    const cart: Cart = {
      id: randomUUID(),
      userId,
      items: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.carts.set(cart.id, cart);
    return cart;
  }

  addItem(userId: string, product: Product, quantity = 1, notes?: string): Cart {
    const cart = this.getOrCreate(userId);

    const existing = cart.items.find(
      (i) => i.product.id === product.id
    );

    if (existing) {
      existing.quantity += quantity;
    } else {
      const item: CartItem = {
        product,
        quantity,
        addedAt: new Date(),
        notes,
      };
      cart.items.push(item);
    }

    cart.updatedAt = new Date();
    return cart;
  }

  removeItem(userId: string, productId: string): Cart {
    const cart = this.getOrCreate(userId);
    cart.items = cart.items.filter((i) => i.product.id !== productId);
    cart.updatedAt = new Date();
    return cart;
  }

  updateQuantity(userId: string, productId: string, quantity: number): Cart {
    if (quantity <= 0) return this.removeItem(userId, productId);

    const cart = this.getOrCreate(userId);
    const item = cart.items.find((i) => i.product.id === productId);
    if (item) {
      item.quantity = quantity;
      cart.updatedAt = new Date();
    }
    return cart;
  }

  clearCart(userId: string): Cart {
    const cart = this.getOrCreate(userId);
    cart.items = [];
    cart.updatedAt = new Date();
    return cart;
  }

  getSummary(userId: string, countryCode = "US"): CartSummary {
    const cart = this.getOrCreate(userId);

    const subtotal = cart.items.reduce(
      (sum, item) => sum + item.product.price * item.quantity,
      0
    );

    const savings = cart.items.reduce((sum, item) => {
      if (item.product.originalPrice) {
        return (
          sum +
          (item.product.originalPrice - item.product.price) * item.quantity
        );
      }
      return sum;
    }, 0);

    const currency = cart.items[0]?.product.currency ?? "USD";
    const taxRate = TAX_RATES[countryCode] ?? 0;
    const estimatedTax = Math.round(subtotal * taxRate * 100) / 100;
    const estimatedShipping = this.estimateShipping(cart);

    return {
      itemCount: cart.items.reduce((sum, i) => sum + i.quantity, 0),
      subtotal: Math.round(subtotal * 100) / 100,
      currency,
      estimatedTax,
      estimatedShipping,
      total: Math.round((subtotal + estimatedTax + estimatedShipping) * 100) / 100,
      savings: Math.round(savings * 100) / 100,
    };
  }

  formatForMessage(userId: string): string {
    const cart = this.getOrCreate(userId);
    const summary = this.getSummary(userId);

    if (cart.items.length === 0) {
      return "Your cart is empty.";
    }

    const lines: string[] = ["**Your Cart**", ""];
    for (const item of cart.items) {
      const total = (item.product.price * item.quantity).toFixed(2);
      lines.push(
        `• ${item.product.title} × ${item.quantity} — $${total} ${item.product.currency}`
      );
      if (item.notes) lines.push(`  _${item.notes}_`);
    }

    lines.push("");
    lines.push(`Subtotal: $${summary.subtotal.toFixed(2)} ${summary.currency}`);
    if (summary.savings && summary.savings > 0)
      lines.push(`You save: $${summary.savings.toFixed(2)}`);
    if (summary.estimatedTax)
      lines.push(`Est. tax: $${summary.estimatedTax.toFixed(2)}`);
    if (summary.estimatedShipping !== undefined)
      lines.push(
        summary.estimatedShipping === 0
          ? "Shipping: FREE"
          : `Est. shipping: $${summary.estimatedShipping.toFixed(2)}`
      );
    lines.push(`**Total: $${summary.total?.toFixed(2)} ${summary.currency}**`);

    return lines.join("\n");
  }

  private estimateShipping(cart: Cart): number {
    if (cart.items.length === 0) return 0;
    const subtotal = cart.items.reduce(
      (sum, i) => sum + i.product.price * i.quantity,
      0
    );
    // Free shipping threshold at $35
    return subtotal >= 35 ? 0 : 5.99;
  }
}
