import { randomUUID } from "crypto";
import type { Order, OrderStatus } from "../types/shopping.js";

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

const STATUS_EMOJIS: Record<OrderStatus, string> = {
  pending: "⏳",
  confirmed: "✅",
  processing: "⚙️",
  shipped: "📦",
  out_for_delivery: "🚚",
  delivered: "🎉",
  cancelled: "❌",
  returned: "↩️",
};

const STATUS_PROGRESSION: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
];

/**
 * Skill: order-tracker
 * Stores and displays order tracking information across retailers.
 */
export class OrderTrackerSkill {
  private orders = new Map<string, Order>();

  addOrder(order: Omit<Order, "id">): Order {
    const newOrder: Order = { ...order, id: randomUUID() };
    this.orders.set(newOrder.id, newOrder);
    return newOrder;
  }

  updateStatus(orderId: string, status: OrderStatus): Order | null {
    const order = this.orders.get(orderId);
    if (!order) return null;

    order.status = status;
    if (status === "delivered") {
      order.deliveredAt = new Date();
    }
    return order;
  }

  updateTracking(
    orderId: string,
    trackingNumber: string,
    trackingUrl?: string
  ): Order | null {
    const order = this.orders.get(orderId);
    if (!order) return null;

    order.trackingNumber = trackingNumber;
    if (trackingUrl) order.trackingUrl = trackingUrl;
    return order;
  }

  getOrder(orderId: string): Order | undefined {
    return this.orders.get(orderId);
  }

  getUserOrders(userId?: string): Order[] {
    const all = [...this.orders.values()];
    // When no userId filter, return all (single-user mode)
    return all.sort(
      (a, b) => b.placedAt.getTime() - a.placedAt.getTime()
    );
  }

  getActiveOrders(): Order[] {
    const terminal: OrderStatus[] = ["delivered", "cancelled", "returned"];
    return this.getUserOrders().filter((o) => !terminal.includes(o.status));
  }

  formatOrderMessage(order: Order): string {
    const emoji = STATUS_EMOJIS[order.status];
    const label = STATUS_LABELS[order.status];
    const progress = this.buildProgressBar(order.status);

    const lines = [
      `${emoji} **Order #${order.orderNumber}** — ${label}`,
      `Retailer: ${order.retailer}`,
      `Placed: ${order.placedAt.toLocaleDateString()}`,
      progress,
    ];

    if (order.trackingNumber) {
      lines.push(`Tracking: \`${order.trackingNumber}\``);
      if (order.trackingUrl) lines.push(`[Track Package](${order.trackingUrl})`);
    }

    if (order.estimatedDelivery) {
      lines.push(
        `Est. delivery: ${order.estimatedDelivery.toLocaleDateString()}`
      );
    }

    if (order.deliveredAt) {
      lines.push(`Delivered: ${order.deliveredAt.toLocaleDateString()}`);
    }

    lines.push("");
    lines.push("**Items:**");
    for (const item of order.items) {
      lines.push(
        `• ${item.product.title} × ${item.quantity} — $${(
          item.priceAtPurchase * item.quantity
        ).toFixed(2)}`
      );
    }
    lines.push(`**Order Total: $${order.total.toFixed(2)} ${order.currency}**`);

    return lines.join("\n");
  }

  formatOrderList(orders: Order[]): string {
    if (orders.length === 0) return "No orders found.";

    return orders
      .map((o) => {
        const emoji = STATUS_EMOJIS[o.status];
        return `${emoji} #${o.orderNumber} — ${o.retailer} — ${STATUS_LABELS[o.status]} — $${o.total.toFixed(2)}`;
      })
      .join("\n");
  }

  private buildProgressBar(status: OrderStatus): string {
    const idx = STATUS_PROGRESSION.indexOf(status);
    if (idx === -1) return "";

    const steps = STATUS_PROGRESSION.map((s, i) => {
      if (i < idx) return `~~${STATUS_LABELS[s]}~~`;
      if (i === idx) return `**${STATUS_LABELS[s]}**`;
      return STATUS_LABELS[s];
    });

    return steps.join(" → ");
  }
}
