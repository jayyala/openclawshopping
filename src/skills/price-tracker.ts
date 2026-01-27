import { randomUUID } from "crypto";
import type {
  PriceAlert,
  PriceHistory,
  PriceHistoryEntry,
  Product,
  DealAlert,
} from "../types/shopping.js";

export interface PriceTrackerConfig {
  defaultAlertThresholdPercent: number; // e.g. 10 = alert when price drops 10%
  historyRetentionDays: number;
}

/**
 * Skill: price-tracker
 * Tracks price history, manages price-drop alerts, and surfaces deals.
 */
export class PriceTrackerSkill {
  private alerts = new Map<string, PriceAlert>();
  private history = new Map<string, PriceHistory>(); // key: `${retailer}-${productId}`

  constructor(private readonly config: PriceTrackerConfig) {}

  recordPrice(product: Product): void {
    const key = `${product.retailer}-${product.id}`;
    if (!this.history.has(key)) {
      this.history.set(key, {
        productId: product.id,
        retailer: product.retailer,
        entries: [],
      });
    }

    const hist = this.history.get(key)!;
    const entry: PriceHistoryEntry = {
      price: product.price,
      currency: product.currency,
      timestamp: new Date(),
    };

    hist.entries.push(entry);

    // Prune old entries
    const cutoff = new Date(
      Date.now() - this.config.historyRetentionDays * 24 * 60 * 60 * 1000
    );
    hist.entries = hist.entries.filter((e) => e.timestamp >= cutoff);

    // Check if any active alerts are triggered
    this.checkAlerts(product);
  }

  getHistory(productId: string, retailer: string): PriceHistory | undefined {
    return this.history.get(`${retailer}-${productId}`);
  }

  setAlert(
    userId: string,
    product: Product,
    targetPrice: number,
    notifyChannels: string[]
  ): PriceAlert {
    const alert: PriceAlert = {
      id: randomUUID(),
      userId,
      product,
      targetPrice,
      currentPrice: product.price,
      currency: product.currency,
      notifyChannels,
      active: true,
      createdAt: new Date(),
    };

    this.alerts.set(alert.id, alert);
    return alert;
  }

  removeAlert(alertId: string): boolean {
    return this.alerts.delete(alertId);
  }

  getAlerts(userId: string): PriceAlert[] {
    return [...this.alerts.values()].filter(
      (a) => a.userId === userId && a.active
    );
  }

  detectDeal(product: Product): DealAlert | null {
    const key = `${product.retailer}-${product.id}`;
    const hist = this.history.get(key);
    if (!hist || hist.entries.length < 2) return null;

    const sorted = hist.entries
      .slice()
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    // Use 90-day high as baseline
    const windowStart = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const recent = sorted.filter((e) => e.timestamp >= windowStart);
    if (recent.length < 2) return null;

    const historicalHigh = Math.max(...recent.map((e) => e.price));
    const currentPrice = product.price;

    if (currentPrice >= historicalHigh) return null;

    const savingsAmount = historicalHigh - currentPrice;
    const savingsPercent = (savingsAmount / historicalHigh) * 100;

    let dealQuality: DealAlert["dealQuality"];
    if (savingsPercent >= 40) dealQuality = "exceptional";
    else if (savingsPercent >= 20) dealQuality = "great";
    else if (savingsPercent >= 10) dealQuality = "good";
    else return null;

    return {
      id: randomUUID(),
      product,
      previousPrice: historicalHigh,
      currentPrice,
      savingsAmount: Math.round(savingsAmount * 100) / 100,
      savingsPercent: Math.round(savingsPercent * 10) / 10,
      dealQuality,
      detectedAt: new Date(),
    };
  }

  formatAlertMessage(alert: PriceAlert): string {
    return (
      `🔔 **Price Alert Triggered!**\n` +
      `${alert.product.title}\n` +
      `Target: $${alert.targetPrice.toFixed(2)} | Current: $${alert.currentPrice.toFixed(2)} ${alert.currency}\n` +
      `[View Product](${alert.product.productUrl})`
    );
  }

  formatDealMessage(deal: DealAlert): string {
    const emoji =
      deal.dealQuality === "exceptional"
        ? "🔥"
        : deal.dealQuality === "great"
        ? "⚡"
        : "💰";
    return (
      `${emoji} **${deal.dealQuality.toUpperCase()} DEAL**\n` +
      `${deal.product.title}\n` +
      `Was: $${deal.previousPrice.toFixed(2)} → Now: $${deal.currentPrice.toFixed(2)}\n` +
      `Save ${deal.savingsPercent}% ($${deal.savingsAmount.toFixed(2)})\n` +
      `[Shop Now](${deal.product.productUrl})`
    );
  }

  private checkAlerts(product: Product): void {
    for (const alert of this.alerts.values()) {
      if (
        alert.active &&
        alert.product.id === product.id &&
        alert.product.retailer === product.retailer &&
        product.price <= alert.targetPrice
      ) {
        alert.currentPrice = product.price;
        alert.triggeredAt = new Date();
        alert.active = false;
      }
    }
  }
}
