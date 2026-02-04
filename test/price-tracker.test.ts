import { describe, it, expect, beforeEach } from "vitest";
import { PriceTrackerSkill } from "../src/skills/price-tracker.js";
import type { Product } from "../src/types/shopping.js";

const mockProduct = (price: number, id = "prod-1"): Product => ({
  id,
  title: "Test Product",
  description: "",
  price,
  currency: "USD",
  productUrl: "https://example.com/p/1",
  retailer: "amazon",
  category: "Electronics",
  availability: "in_stock",
  tags: [],
  fetchedAt: new Date(),
});

describe("PriceTrackerSkill", () => {
  let tracker: PriceTrackerSkill;

  beforeEach(() => {
    tracker = new PriceTrackerSkill({
      defaultAlertThresholdPercent: 10,
      historyRetentionDays: 90,
    });
  });

  it("records price history", () => {
    tracker.recordPrice(mockProduct(100));
    tracker.recordPrice(mockProduct(95));
    const hist = tracker.getHistory("prod-1", "amazon");
    expect(hist).toBeDefined();
    expect(hist!.entries).toHaveLength(2);
  });

  it("creates a price alert", () => {
    const product = mockProduct(100);
    const alert = tracker.setAlert("user1", product, 80, ["telegram"]);
    expect(alert.targetPrice).toBe(80);
    expect(alert.active).toBe(true);
    expect(tracker.getAlerts("user1")).toHaveLength(1);
  });

  it("triggers alert when price drops to target", () => {
    const product = mockProduct(100);
    tracker.setAlert("user1", product, 80, ["telegram"]);
    tracker.recordPrice(mockProduct(79.99));
    const alerts = tracker.getAlerts("user1");
    // Alert is deactivated after trigger
    expect(alerts).toHaveLength(0);
  });

  it("does not trigger alert above target price", () => {
    const product = mockProduct(100);
    tracker.setAlert("user1", product, 80, ["telegram"]);
    tracker.recordPrice(mockProduct(85));
    expect(tracker.getAlerts("user1")).toHaveLength(1);
  });

  it("removes an alert", () => {
    const product = mockProduct(100);
    const alert = tracker.setAlert("user1", product, 80, []);
    tracker.removeAlert(alert.id);
    expect(tracker.getAlerts("user1")).toHaveLength(0);
  });

  it("detects a good deal when price drops ≥10%", () => {
    // Seed history with a higher price
    for (let i = 0; i < 3; i++) {
      tracker.recordPrice(mockProduct(100));
    }
    const deal = tracker.detectDeal(mockProduct(85));
    expect(deal).not.toBeNull();
    expect(deal!.dealQuality).toBe("good");
    expect(deal!.savingsPercent).toBe(15);
  });

  it("detects a great deal when price drops ≥20%", () => {
    for (let i = 0; i < 3; i++) tracker.recordPrice(mockProduct(100));
    const deal = tracker.detectDeal(mockProduct(75));
    expect(deal!.dealQuality).toBe("great");
  });

  it("detects an exceptional deal when price drops ≥40%", () => {
    for (let i = 0; i < 3; i++) tracker.recordPrice(mockProduct(100));
    const deal = tracker.detectDeal(mockProduct(55));
    expect(deal!.dealQuality).toBe("exceptional");
  });

  it("returns null when price is at or above historical high", () => {
    for (let i = 0; i < 3; i++) tracker.recordPrice(mockProduct(80));
    const deal = tracker.detectDeal(mockProduct(100));
    expect(deal).toBeNull();
  });
});
