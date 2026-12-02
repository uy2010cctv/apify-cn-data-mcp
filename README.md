# China Social & E-Commerce Data MCP Server

Give **Claude Desktop, Cursor, Windsurf, and any MCP client** instant access to **8 live Chinese e-commerce, social media, and video intelligence scrapers** — powered by [Apify](https://apify.com/flowery_bluebird_jay).

Scrape **1688 wholesale suppliers, Taobao/Tmall listings & reviews, Xiaohongshu (RedNote 小红书) notes & comments, Douyin (抖音) keyword search & AI subtitles, Bilibili danmaku, and Weibo hot search** with **zero cookies, zero Chinese phone verification, and zero external API keys**.

**Node.js 22+ · Zero runtime dependencies · No build step · No `npm install` · MIT licensed**

> **Works Out of the Box:** All 8 tools run with **only your `APIFY_TOKEN`**. No separate proxy setup or third-party account signup is required. Starts at **$1.50 per 1,000 items** on Apify Pay-Per-Event (up to **30% off** with Apify Store tier discounts) plus a **free 5-item preview** on Apify Free plans.

---

## 8 Live Production Tools (Apify Store)

| MCP Tool | Platform & Capabilities | Live Apify Pricing | Apify Store |
|---|---|---|---|
| `cn_1688_wholesale_search` | **1688 Wholesale** — keyword search, image reverse-search, offer details, MOQ, factory lookup, USD estimates | $1.50 / 1K items | [1688 Wholesale & Supplier Scraper](https://apify.com/flowery_bluebird_jay/cn-1688-wholesale-supplier-scraper) |
| `cn_taobao_product_search` | **Taobao & Tmall (淘宝/天猫)** — keyword search, Tmall filter, SKU/price details, buyer reviews, shop catalog | $1.50 / 1K items | [Taobao & Tmall Product Scraper](https://apify.com/flowery_bluebird_jay/cn-taobao-tmall-product-scraper) |
| `cn_xiaohongshu_search` | **Xiaohongshu / RedNote (小红书)** — note search, full note details, comments, creator feeds, hot trends | $1.50 / 1K items | [Xiaohongshu (RedNote) Scraper](https://apify.com/flowery_bluebird_jay/cn-xiaohongshu-rednote-scraper) |
| `cn_douyin_search_comments` | **Douyin (抖音) Search** — keyword video search, creator video catalogs, comments, hot search trends | $1.50 / 1K items | [Douyin Search & Comments Scraper](https://apify.com/flowery_bluebird_jay/cn-douyin-search-comments-scraper) |
| `douyin_ai_subtitles` | **Douyin AI Subtitles** — speech-to-text transcripts, SRT & WebVTT subtitles (local SenseVoiceSmall int8, ZH/EN/YUE/JA/KO) | $5.00 / 1K transcripts | [Douyin AI Transcript & Subtitles](https://apify.com/flowery_bluebird_jay/douyin-ai-transcript-subtitles) |
| `douyin_video_extract` | **Douyin No-Cookie Extractor** — paste video URLs, `v.douyin.com` short links, or share text for metadata & clean play URLs | $4.00 / 1K videos | [Douyin No-Cookie Extractor](https://apify.com/flowery_bluebird_jay/douyin-nocookie-content-extractor) |
| `bilibili_video_danmaku` | **Bilibili (B站)** — keyword search, video stats, XML danmaku bullet comments, top comments, trending feed | $3.00 / 1K videos | [Bilibili All-in-One Scraper](https://apify.com/flowery_bluebird_jay/bilibili-all-in-one-scraper) |
| `weibo_trends_posts` | **Weibo (微博)** — real-time Hot Search (热搜榜), Hot Feed, post details, user timelines, keyword signals | $3.00 / 1K posts | [Weibo Trends & Posts Scraper](https://apify.com/flowery_bluebird_jay/weibo-trends-posts-scraper) |

*All Actors also support **Apify Store Tier Discounts** (Bronze -10%, Silver -20%, Gold -30%) and work directly in [Apify Console](https://apify.com/flowery_bluebird_jay), REST API, Python/JS SDKs, n8n, Make, and Zapier.*

---

## Quick Start (60 Seconds)

1. Get your free Apify API token at **Apify Console → Settings → API & Integrations** (`https://console.apify.com/settings/integrations`).
2. Clone this repo (requires Node.js 22+ — no `npm install` needed):

```sh
git clone https://github.com/uy2010cctv/apify-cn-data-mcp.git
```

3. Paste the snippet below into your MCP client and replace `/ABSOLUTE/PATH/apify-cn-data-mcp` and `YOUR_APIFY_TOKEN`.

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "china-data": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/apify-cn-data-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN",
        "APIFY_MAX_TOTAL_CHARGE_USD": "1"
      }
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "china-data": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/apify-cn-data-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN",
        "APIFY_MAX_TOTAL_CHARGE_USD": "1"
      }
    }
  }
}
```

### Windsurf (`~/.codeium/windsurf/mcp_config.json`)

```json
{
  "mcpServers": {
    "china-data": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/apify-cn-data-mcp/src/server.mjs"],
      "env": {
        "APIFY_TOKEN": "YOUR_APIFY_TOKEN",
        "APIFY_MAX_TOTAL_CHARGE_USD": "1"
      }
    }
  }
}
```

> **Tip:** On macOS/Windows where GUI apps may not inherit your shell `PATH`, replace `"node"` with the absolute path to your Node 22 binary (run `which node` to find it). You can also connect directly to Apify's hosted MCP endpoint (`https://mcp.apify.com`) and enable any `flowery_bluebird_jay/*` Actor with zero local install.

---

## Example Prompts to Try Immediately

- **1688 Sourcing & Margin Comparison:**
  > *"Use `cn_1688_wholesale_search` with keywords `["MagSafe 手机壳"]`, `maxResults: 5`, and `cnyToUsdRate: 0.138`. Build a markdown comparison table of factory names, MOQ, CNY price, and estimated USD landed unit cost."*
- **Taobao / Tmall Product & Competitor Research:**
  > *"Use `cn_taobao_product_search` with keywords `["机械键盘"]`, `tmallOnly: true`, `sortBy: "_sale"`, `maxResults: 10`. Summarize top-selling price bands and best-selling models."*
- **Xiaohongshu (RedNote) Viral Trend Mining:**
  > *"Use `cn_xiaohongshu_search` with keywords `["AI工具"]`, `sortType: "popularity_descending"`, `maxResults: 10`. Extract recurring product pain points and viral hook patterns."*
- **Douyin AI Subtitles (SRT/VTT):**
  > *"Use `douyin_ai_subtitles` on this Douyin share link with `language: "auto"`, `includeSrt: true`. Return the clean transcript, key takeaways, and English summary."*
- **Bilibili Audience & Danmaku Sentiment:**
  > *"Use `bilibili_video_danmaku` with `mode: "search"`, `keywords: ["Cursor 教程"]`, `maxVideos: 5`, `includeDanmaku: true`. Compare engagement and audience questions."*
- **Weibo Real-Time Breaking Trends:**
  > *"Use `weibo_trends_posts` with `mode: "hot_search"`, `maxItems: 20`. Categorize today's top trending Chinese topics."*

---

## Configuration & Safety Guardrails

| Environment Variable | Default | Purpose |
|---|---|---|
| `APIFY_TOKEN` | **Required** | Apify Bearer token (never placed in URLs, redacted from all errors/outputs) |
| `APIFY_MAX_TOTAL_CHARGE_USD` | `1` | Per-run Apify USD budget ceiling (`maxTotalChargeUsd`, up to `1000`) |
| `APIFY_MAX_ITEMS` | `1000` | Maximum dataset rows returned per call (`1`–`10000`) |
| `APIFY_TIMEOUT_MS` | `295000` | Synchronous HTTP timeout in ms (max `300000`) |
| `JUSTONEAPI_TOKEN` | *(Optional)* | Advanced high-volume BYOK override for `#17–#20`. Leave unset to use the built-in managed data engine. |

**Built-in protections:**
- Strict JSON-RPC 2.0 stdio transport (MCP protocol versions `2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05`).
- Zero automatic retries on billable POST calls — prevents accidental double billing on timeouts.
- Recursive secret redaction across errors, stderr, and returned payloads.
- Concurrency cap (max 4 simultaneous Actor runs) and 1 MiB input / 8 MiB response guards.

---

## Run Tests Locally

```sh
npm test
# or: node tests/test_mcp_server.mjs
```

All tests launch the real MCP server subprocess over stdio with deterministic mocked HTTP responses (no live billing or external tokens required).

---

## More Production Apify Actors

Explore all **14+ published zero-cookie Apify Actors** (including SAM.gov Federal Contracts, Greenhouse/Lever ATS Jobs, Shopify & Apple App Store 1-Star Review Miners, Hacker News Hiring, and VS Code Marketplace Intel):

- **Apify Creator Profile:** [https://apify.com/flowery_bluebird_jay](https://apify.com/flowery_bluebird_jay)
- **Full Actor Catalog & API Examples:** [https://uy2010cctv.github.io/xiatree-ai-tools/apify-actors/](https://uy2010cctv.github.io/xiatree-ai-tools/apify-actors/)

MIT License — built by [Xiatree AI Labs](https://apify.com/flowery_bluebird_jay).

<!-- apify-oss-referral:start -->
---

## Hosted Cloud Runs & Apify Referral (LichenAgent)

- **Try free on Apify Cloud ($5/mo free tier included):** [Open LichenAgent Apify Store](https://apify.com/flowery_bluebird_jay?utm_source=github&utm_medium=oss_readme&utm_campaign=apify_oss_apify-cn-data-mcp)
- **Direct Pay-Per-Event Actors (from $1.50/1K, up to -30% Store tier discount):** [1688 Wholesale](https://apify.com/flowery_bluebird_jay/cn-1688-wholesale-supplier-scraper?utm_source=github&utm_medium=oss_readme&utm_campaign=apify_oss_apify-cn-data-mcp) · [Taobao/Tmall](https://apify.com/flowery_bluebird_jay/cn-taobao-tmall-product-scraper?utm_source=github&utm_medium=oss_readme&utm_campaign=apify_oss_apify-cn-data-mcp) · [Xiaohongshu / RedNote](https://apify.com/flowery_bluebird_jay/cn-xiaohongshu-rednote-scraper?utm_source=github&utm_medium=oss_readme&utm_campaign=apify_oss_apify-cn-data-mcp) · [Douyin Search](https://apify.com/flowery_bluebird_jay/cn-douyin-search-comments-scraper?utm_source=github&utm_medium=oss_readme&utm_campaign=apify_oss_apify-cn-data-mcp) · [Douyin AI Subtitles](https://apify.com/flowery_bluebird_jay/douyin-ai-transcript-subtitles?utm_source=github&utm_medium=oss_readme&utm_campaign=apify_oss_apify-cn-data-mcp)
- **Also listed on Glama MCP Registry:** [glama.ai/mcp/servers/uy2010cctv/apify-cn-data-mcp](https://glama.ai/mcp/servers/uy2010cctv/apify-cn-data-mcp)
- **Official Portal & Dual-GEO / Sourcing Services:** [lichenagent.com](https://lichenagent.com/)
<!-- apify-oss-referral:end -->
