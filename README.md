# G1 ACQ — Loon 插件

Google One 订阅页商品 ID 映射，覆盖全部主要套餐。

> 基于 [crhywun/g1-acq](https://github.com/crhywun/g1-acq) 与 [95369149/g1-acq](https://github.com/95369149/g1-acq) 的 SKU 映射研究。

## 覆盖套餐

| 套餐 | 源 SKU | 优先目标 | 回退 1 | 回退 2 |
|------|--------|---------|--------|--------|
| 2TB / Pro 5TB | `g1.ios.2tb.*`（前缀匹配） | 18 个月免费试用 | 12 个月 9 折 | 3 个月 9 折 |
| 20TB Ultra | `g1.ios.20tb.m.v2` | 1 个月免费试用 | 3 个月 9 折 | 3 个月 75 折 |
| 30TB Ultra | `g1.ios.30tb.ai.pro.m` | 1 个月免费试用 | 3 个月 9 折 | 3 个月 75 折 |

脚本会自动从响应体中检测哪些目标 SKU 实际存在，优先选择最优方案，取不到时逐级回退。

## 一键安装

点击下方链接，自动唤起 Loon 并添加插件：

**👉 [一键添加到 Loon](loon://import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2FASIjacket%2Fg1-acq-loon%2Fmain%2Fg1-acq.plugin)**

> 需要在 iOS 设备上点击，且已安装 Loon。

### 手动安装

Loon → 插件 → 添加插件，URL 填写：

```
https://raw.githubusercontent.com/ASIjacket/g1-acq-loon/main/g1-acq.plugin
```

### 前提条件

1. Loon 已安装并启用 HTTPS 解密（MitM）
2. 信任 Loon 的根证书（iOS 设置 → 通用 → 关于本机 → 证书信任设置）
3. 在 Google One App 中打开订阅页（`one.google.com/ai?`）

## 工作原理

1. **QUIC 阻断** — 拒绝 UDP 443 端口流量，强制 App 走 TCP/TLS 以便 MITM 解密
2. **响应改写** — 拦截 `one.google.com/ai?` 的 HTTP 响应，替换商品 ID
3. **自动选择** — 从响应体中扫描可用的目标 SKU，按优先级选取最优方案
4. **SKU 收集** — 记录所有观察到的 SKU ID 到本地存储，便于调试

## 日志

在 Loon 的脚本日志中可以看到：

```
[g1-acq] g1-acq-loon-v1.0 hits=12 pro=g1.2tb.ai.18months_eft 20tb=g1.20tb.1month_eft.acq 30tb=g1.ai.ultra.1month_eft.acq
[g1-acq] g1.ios.2tb.ai.m -> g1.2tb.ai.18months_eft x4
[g1-acq] g1.ios.20tb.m.v2 -> g1.20tb.1month_eft.acq x4
[g1-acq] g1.ios.30tb.ai.pro.m -> g1.ai.ultra.1month_eft.acq x4
```

## 注意事项

- 价格和周期以 App Store 购买面板显示为准，Google One 页面显示的价格不会改变
- 此工具仅修改客户端接收到的商品 ID，不保证实际结算成功
- 请自行确认账户资格和地区要求

## 致谢

- [crhywun/g1-acq](https://github.com/crhywun/g1-acq) — 原始映射引擎与 SKU 研究
- [95369149/g1-acq](https://github.com/95369149/g1-acq) — Loon 插件格式与免费试用 SKU 发现
