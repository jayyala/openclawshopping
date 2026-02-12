# OpenClaw Shopping 🦞🛒

> A fork of [OpenClaw](https://github.com/openclaw/openclaw) extended with a full-featured autonomous shopping assistant — search products, compare prices, manage carts, track orders, and get deal alerts across Amazon, eBay, and Shopify stores — all through the messaging apps you already use.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Configuration](#configuration)
- [Usage](#usage)
  - [Shopping Commands](#shopping-commands)
  - [Channel Setup](#channel-setup)
- [Skills Reference](#skills-reference)
  - [product-search](#product-search)
  - [cart](#cart)
  - [price-tracker](#price-tracker)
  - [order-tracker](#order-tracker)
  - [wishlist](#wishlist)
  - [deals](#deals)
- [Retailer Providers](#retailer-providers)
- [Development](#development)
- [Testing](#testing)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

OpenClaw Shopping layers a complete e-commerce skill-set on top of the OpenClaw autonomous agent platform. Because OpenClaw already handles the hard parts — multi-channel delivery (WhatsApp, Telegram, Slack, Discord, and more), local-first storage, and a modular skill pipeline — this fork focuses purely on shopping intelligence.

You interact with the agent exactly as you would with any OpenClaw bot: send a message on your preferred channel and the agent handles the rest. No browser required, no app to install. Just chat.

```
You → Telegram:  "Find me a mechanical keyboard under $150, Cherry MX red switches"
Bot → Telegram:  ⌨️  Found 127 results. Here are the top 5:

                 1. Keychron Q3 Pro — Amazon · $139.99 USD (-7%)
                    ⭐ 4.7/5 (2,341 reviews) · ✅ In Stock

                 2. Ducky One 3 TKL — eBay · $119.00 USD
                    ⭐ 4.8/5 (876 reviews) · ✅ In Stock

                 3. Vortexgear Race 3 — Shopify · $129.95 USD
                    ⭐ 4.5/5 (412 reviews) · ⚠️ Limited

                 [Add #1 to cart]  [Set price alert]  [Compare all]
```

---

## Features

### 🔍 Multi-Retailer Product Search
- Searches Amazon, eBay, and any Shopify storefront simultaneously
- Merges and ranks results by relevance, price, rating, or recency
- Filters by price range, category, and availability

### 🛒 Cart Management
- Add, remove, and update item quantities via natural language
- Automatic subtotal, estimated tax (by country), and shipping calculation
- Free shipping threshold detection
- Cart persists across sessions

### 💰 Price Tracking & Alerts
- Set price-drop alerts on any tracked product
- Maintains 90-day price history per product per retailer
- Automatically detects **Good** (≥10%), **Great** (≥20%), and **Exceptional** (≥40%) deals
- Sends notifications through whichever channel you prefer

### 📦 Order Tracking
- Add orders from any retailer by order number
- Visual status pipeline: Pending → Confirmed → Processing → Shipped → Out for Delivery → Delivered
- Stores tracking numbers and links in one place
- Active order summaries on demand

### 📋 Wishlist
- Multiple named wishlists per user
- Priority tiers (High / Medium / Low) with emoji indicators
- Gift annotations with recipient names
- Public wishlists with shareable links

### ⚡ Deal Feed
- Proactive deal scanning across configured categories and retailers
- Ranks deals by savings percentage
- Best-price comparisons across retailers for any product

### 💬 Conversational Interface
- Understands plain English — no commands to memorize
- Context-aware follow-up ("Add the first one to my cart")
- Suggested actions after every response to guide the next step

---

## Architecture

```
openclawshopping/
├── src/
│   ├── index.ts                  # Public API + factory function
│   ├── agent/
│   │   └── shopping-agent.ts     # Core agent — intent routing + skill dispatch
│   ├── skills/
│   │   ├── product-search.ts     # Multi-retailer search aggregator
│   │   ├── cart.ts               # Cart state management
│   │   ├── price-tracker.ts      # Price history + alert engine
│   │   ├── order-tracker.ts      # Order status management
│   │   ├── wishlist.ts           # Wishlist CRUD
│   │   └── deals.ts              # Deal feed + best-price comparison
│   ├── providers/
│   │   ├── amazon.ts             # Amazon PA API v5 client
│   │   ├── ebay.ts               # eBay Browse API v1 client
│   │   └── shopify.ts            # Shopify Storefront GraphQL client
│   └── types/
│       └── shopping.ts           # All shared TypeScript interfaces
├── test/
│   ├── cart.test.ts
│   ├── price-tracker.test.ts
│   └── wishlist.test.ts
├── scripts/
│   └── setup.sh                  # Interactive setup wizard
├── .env.example
└── vitest.config.ts
```

The `ShoppingAgent` class is a drop-in OpenClaw skill extension. It classifies incoming messages by intent, routes them to the appropriate skill, and formats the response for delivery by the OpenClaw gateway.

---

## Getting Started

### Prerequisites

| Requirement | Version |
|-------------|---------|
| Node.js     | ≥ 22    |
| pnpm        | ≥ 9     |
| OpenClaw    | ≥ 1.0   |

You will also need API credentials for at least one retailer (see [Configuration](#configuration)).

### Installation

**Option 1 — Automated setup (recommended)**

```bash
git clone https://github.com/yourusername/openclawshopping.git
cd openclawshopping
bash scripts/setup.sh
```

The setup wizard checks your Node version, installs dependencies, copies `.env.example` to `.env`, and runs the initial build.

**Option 2 — Manual**

```bash
git clone https://github.com/yourusername/openclawshopping.git
cd openclawshopping
pnpm install
cp .env.example .env
# Edit .env with your credentials
pnpm build
```

### Configuration

Copy `.env.example` to `.env` and fill in the values for the retailers you want to enable. All retailer sections are optional — the agent will search only enabled retailers.

```bash
cp .env.example .env
```

#### Required

```env
LLM_MODEL=claude-opus-4-6
LLM_API_KEY=your_api_key_here
```

#### Amazon (Product Advertising API v5)

1. Sign up at [Amazon Associates](https://affiliate-program.amazon.com/)
2. Request PA API access from your Associates dashboard
3. Generate Access Key + Secret in AWS IAM

```env
AMAZON_ASSOCIATE_TAG=yourstore-20
AMAZON_ACCESS_KEY=AKIA...
AMAZON_SECRET_KEY=wJal...
AMAZON_MARKETPLACE=www.amazon.com
```

#### eBay (Browse API)

1. Create an app at [developer.ebay.com](https://developer.ebay.com/)
2. Generate a Client ID and Client Secret from the **Production** keys page

```env
EBAY_CLIENT_ID=YourApp-ClientID
EBAY_CLIENT_SECRET=YourApp-ClientSecret
EBAY_ENVIRONMENT=production
```

#### Shopify Storefront

1. In your Shopify Admin, go to **Apps → Develop apps**
2. Create a private app and enable the **Storefront API** with `unauthenticated_read_product_listings` scope
3. Copy the **Storefront access token**

```env
SHOPIFY_STORE_DOMAIN=yourstore.myshopify.com
SHOPIFY_STOREFRONT_TOKEN=your_storefront_token
```

#### Price Tracking

```env
PRICE_ALERT_THRESHOLD=10   # % drop needed to trigger an alert
PRICE_HISTORY_DAYS=90      # How many days of history to retain
```

---

## Usage

### Shopping Commands

The agent understands natural language. Here are common patterns:

| What you want | Example message |
|---|---|
| Search products | `Find wireless earbuds under $80` |
| Search a specific retailer | `Search Amazon for a standing desk` |
| Add to cart | `Add the first one to my cart` |
| View cart | `What's in my cart?` |
| Remove from cart | `Remove the headphones from my cart` |
| Set price alert | `Alert me when AirPods Pro drop below $200` |
| View price alerts | `Show my price alerts` |
| View orders | `What are my active orders?` |
| Track a specific order | `Track order #114-3456789-1234567` |
| View wishlist | `Show my wishlist` |
| Add to wishlist | `Save the blue backpack to my wishlist` |
| Share wishlist | `Make my wishlist public` |
| Find deals | `What are today's best deals in electronics?` |
| Compare prices | `Find the best price for Sony WH-1000XM5` |

### Channel Setup

OpenClaw Shopping inherits all OpenClaw channel integrations. Run the setup wizard in your OpenClaw base installation to connect your preferred messaging platform, then point the gateway at this package.

For Telegram (fastest to set up):

```bash
# In your OpenClaw base config
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
```

For full channel configuration, see the [OpenClaw documentation](https://openclaw.ai/docs/channels).

---

## Skills Reference

### `product-search`

Aggregates search results across configured retailer providers.

```typescript
import { ProductSearchSkill } from "openclawshopping";

const skill = new ProductSearchSkill({ amazon, ebay });
const result = await skill.search({
  query: "noise cancelling headphones",
  retailers: ["amazon", "ebay"],
  maxPrice: 200,
  sortBy: "rating",
  limit: 10,
});
```

**SearchQuery options:**

| Field | Type | Description |
|-------|------|-------------|
| `query` | `string` | Search term |
| `retailers` | `RetailerName[]` | Limit to specific retailers |
| `minPrice` | `number` | Minimum price filter |
| `maxPrice` | `number` | Maximum price filter |
| `category` | `string` | Category filter |
| `sortBy` | `"price_asc" \| "price_desc" \| "rating" \| "relevance" \| "newest"` | Sort order |
| `limit` | `number` | Max results per retailer (default: 10) |
| `page` | `number` | Page number for pagination |

---

### `cart`

Manages per-user shopping cart state.

```typescript
import { CartSkill } from "openclawshopping";

const cart = new CartSkill();

// Add a product
cart.addItem("user123", product, 2);

// Get a formatted message
const message = cart.formatForMessage("user123");

// Get a structured summary
const summary = cart.getSummary("user123", "US");
// { itemCount: 2, subtotal: 99.98, estimatedTax: 8.00, estimatedShipping: 0, total: 107.98 }
```

---

### `price-tracker`

Records price history and manages price-drop alerts.

```typescript
import { PriceTrackerSkill } from "openclawshopping";

const tracker = new PriceTrackerSkill({
  defaultAlertThresholdPercent: 10,
  historyRetentionDays: 90,
});

// Record a price observation
tracker.recordPrice(product);

// Set a price alert
const alert = tracker.setAlert("user123", product, 79.99, ["telegram"]);

// Check for a deal
const deal = tracker.detectDeal(product);
if (deal) {
  console.log(tracker.formatDealMessage(deal));
}
```

---

### `order-tracker`

Stores and displays order tracking across retailers.

```typescript
import { OrderTrackerSkill } from "openclawshopping";

const tracker = new OrderTrackerSkill();

const order = tracker.addOrder({
  retailer: "amazon",
  orderNumber: "114-3456789-1234567",
  status: "shipped",
  items: [...],
  placedAt: new Date("2026-01-20"),
  estimatedDelivery: new Date("2026-01-25"),
  trackingNumber: "1Z999AA10123456784",
  trackingUrl: "https://www.ups.com/track?tracknum=1Z999AA10123456784",
  shippingAddress: { ... },
  total: 149.99,
  currency: "USD",
});

console.log(tracker.formatOrderMessage(order));
```

---

### `wishlist`

Manages named wishlists with priorities and sharing.

```typescript
import { WishlistSkill } from "openclawshopping";

const wl = new WishlistSkill();

const list = wl.createWishlist("user123", "Birthday Gifts", false);
wl.addItem(list.id, product, { priority: "high", giftFor: "Mom" });
wl.makePublic(list.id); // generates shareUrl

console.log(wl.formatWishlistMessage(list));
```

---

### `deals`

Scans products for deals and finds best prices across retailers.

```typescript
import { DealsSkill } from "openclawshopping";

const deals = new DealsSkill(searchSkill, priceTracker);

const feed = await deals.fetchDealsFeed({
  categories: ["electronics", "home appliances"],
  retailers: ["amazon", "ebay"],
  minDiscountPercent: 15,
  maxResults: 10,
});

const { comparisonText } = await deals.findBestPrice(product);
```

---

## Retailer Providers

| Provider | API | Docs |
|----------|-----|------|
| `AmazonProvider` | Product Advertising API v5 | [PA API Docs](https://webservices.amazon.com/paapi5/documentation/) |
| `EbayProvider` | Browse API v1 | [eBay API Docs](https://developer.ebay.com/api-docs/buy/browse/overview.html) |
| `ShopifyProvider` | Storefront API (GraphQL) | [Shopify Docs](https://shopify.dev/docs/api/storefront) |

### Adding a custom provider

Implement the following interface and pass your provider to `ProductSearchSkill`:

```typescript
interface RetailerProvider {
  search(query: SearchQuery): Promise<SearchResult>;
}
```

Example skeleton:

```typescript
export class WalmartProvider implements RetailerProvider {
  async search(query: SearchQuery): Promise<SearchResult> {
    // Call the Walmart Open API and map to SearchResult
  }
}

const searchSkill = new ProductSearchSkill({
  amazon,
  ebay,
  walmart: new WalmartProvider(config),
});
```

---

## Development

```bash
# Install dependencies
pnpm install

# Start in watch mode (rebuilds on save)
pnpm dev

# Type-check
pnpm typecheck

# Lint
pnpm lint

# Build
pnpm build
```

### Project conventions

- **TypeScript strict mode** — all `any` types must be justified
- **No default exports** — named exports only
- **Date objects, not strings** — all timestamps use `Date` in types and runtime
- **Async/await** over raw Promises
- **Explicit return types** on all public methods

---

## Testing

```bash
# Run all tests
pnpm test

# Watch mode
pnpm test --watch

# Coverage report
pnpm test --coverage
```

Tests use [Vitest](https://vitest.dev/). Each skill module has a corresponding test file in `test/`. Provider tests are integration tests and require real API credentials — skip them with `pnpm test --testPathIgnorePatterns=providers`.

---

## Roadmap

- [ ] **Walmart provider** — Walmart Open API integration
- [ ] **Target provider** — Target API integration
- [ ] **Coupon & promo code engine** — Auto-apply available coupon codes at checkout
- [ ] **Browser checkout automation** — One-click purchase flow via Playwright
- [ ] **Subscription order tracking** — Subscribe & Save / auto-reorder tracking
- [ ] **Budget management** — Per-category spending limits with warnings
- [ ] **Comparison tables** — Side-by-side spec comparison for electronics
- [ ] **Return management** — Track and initiate returns
- [ ] **Gift reminders** — Calendar-linked reminders tied to wishlist gift annotations
- [ ] **Persistent storage adapter** — Swap in-memory stores for SQLite / Redis / Postgres
- [ ] **Voice shopping** — Integrates with OpenClaw's macOS/iOS voice skill

---

## Contributing

Contributions are welcome! Please open an issue before submitting a pull request for non-trivial changes.

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/walmart-provider`
3. Commit your changes with descriptive messages
4. Add or update tests in `test/`
5. Run `pnpm test && pnpm typecheck && pnpm lint` — all must pass
6. Open a pull request

For bug reports, include the OpenClaw version, Node version, affected retailer, and a minimal reproduction.

---

## License

MIT — see [LICENSE](LICENSE) for details.

This project is not affiliated with, endorsed by, or sponsored by Amazon, eBay, Shopify, or any other retailer. Use of their APIs is subject to their respective terms of service.
