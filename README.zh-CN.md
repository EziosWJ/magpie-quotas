# Magpie 额度（Paseo 插件）

[English](./README.md)

用于在 Paseo 独立页面中集中监控本机 Magpie 多订阅额度、重置倒计时、按量余额和历史趋势曲线的插件。

## 环境要求

- Paseo `>= 0.21.3`
- Paseo daemon 所在主机可访问 Magpie 服务（默认 `http://127.0.0.1:3425`）

## 安装

```bash
paseo plugin add EziosWJ/magpie-quotas
```

指定版本标签安装：

```bash
paseo plugin add EziosWJ/magpie-quotas --ref v0.1.0
```

## 配置

在额度页面右上角点击 **设置**，或在 Paseo 插件设置中进入 **Magpie 额度**：

- **Magpie 地址**：默认 `http://127.0.0.1:3425`
- **自动刷新间隔（秒）**：`10–3600`，默认 `60`
- **请求超时（毫秒）**：`1000–30000`，默认 `6000`

所有 HTTP 请求均由 Paseo daemon 服务端发起，因此桌面端、Web 端和手机端都可以直接查看本机 Magpie 额度；若连接暂时中断，界面会保留上次成功快照并显示报错提示。

## 开发与测试

```bash
npm install
npm run typecheck
npm test
```

## 许可

[MIT](./LICENSE)
