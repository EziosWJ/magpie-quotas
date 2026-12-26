# Magpie Quotas

Monitor multiple Magpie subscriptions, reset countdowns, pay-as-you-go balances, and remaining quota history from a dedicated Paseo screen. The sidebar header shows an available/total badge and turns red if any account errors or Magpie cannot be reached.

The plugin sends read-only HTTP GET requests from the Paseo daemon server to your configured Magpie URL (default `http://127.0.0.1:3425`), specifically `/`, `/v1/magpie/quotas`, and `/v1/magpie/quotas/history`. Because requests run on the daemon host, desktop, web, and mobile Paseo clients can all view local Magpie quotas. No credentials are stored or transmitted, and the plugin never modifies Magpie state.

Configure the service URL, auto-refresh interval (10 to 3600 seconds), and request timeout (1000 to 30000 ms) under plugin settings. Open the dedicated screen from the sidebar header or command center. Subscriptions are grouped by provider with errors pinned first, followed by accounts sorted by short-window remaining percentage and earliest reset time. A toggle in the header masks account emails and aliases for screenshots. Click any card to inspect per-window usage holds, reset records, and 24h, 7d, or 30d quota history charts. If Magpie temporarily disconnects, the last successful snapshot remains visible alongside an error banner.
