# Magpie Quotas

Monitor multiple Magpie subscriptions, reset countdowns, pay-as-you-go balances, and remaining quota history from a dedicated Paseo screen.

## Features

- **Dedicated Quotas Screen**: Groups all `subscription` accounts by provider and shows compact `balance` cards underneath.
- **Overview & Filtering**: Top summary cards for total / available / exhausted / error counts and earliest reset time, with status filter chips and one-click identifier masking.
- **Detail Modal & History Trends**: Tap any account card to inspect per-window `holds` metrics (`tokens`, `cacheRead`, `calls`, `cost`), `resetsUsed` records, and pure React Native `24h / 7d / 30d` trend charts.
- **Sidebar Badge**: Shows `available/total` in the sidebar header and turns red when any account errors or Magpie is unreachable.
- **Daemon-Side Proxy & Stale Fallback**: All requests run from the Paseo daemon (default `http://127.0.0.1:3425`), so desktop, web, and mobile clients work seamlessly. Keeps the last successful snapshot visible if Magpie temporarily disconnects.
