# Magpie Quotas (Paseo Plugin)

[中文说明](./README.zh-CN.md)

A Paseo plugin that monitors multiple Magpie subscriptions, reset timers, balances, and remaining quota history from a dedicated screen.

## Requirements

- Paseo `>= 0.21.3`
- A running Magpie server reachable from the Paseo daemon host (default: `http://127.0.0.1:3425`)

## Install

```bash
paseo plugin add EziosWJ/magpie-quotas
```

To pin a release tag:

```bash
paseo plugin add EziosWJ/magpie-quotas --ref v0.1.0
```

## Configuration

Open **Magpie 额度设置** from the screen header or Paseo plugin settings to configure:

- **Magpie URL** (`http://127.0.0.1:3425` by default)
- **Polling interval (seconds)** (`10–3600`, default `60`)
- **Request timeout (ms)** (`1000–30000`, default `6000`)

All requests are proxied through the Paseo daemon server so web and mobile clients can view local Magpie quotas without CORS or localhost issues.

## Development

```bash
npm install
npm run typecheck
npm test
```

## License

[MIT](./LICENSE)
