# G1 ACQ — Loon 插件

在 `one.google.com/ai?` 订阅页的响应里，把 Google One 的 iOS 商品 ID 换成更便宜的商品 ID，让 App Store 付款弹窗按替换后的商品收费。覆盖 2TB/Pro、20TB、30TB 三档。

映射与上游实测过的版本一致：[crhywun/g1-acq](https://github.com/crhywun/g1-acq)（2TB/Pro）和 [95369149/g1-acq](https://github.com/95369149/g1-acq) v2.1（Ultra，含土区打法）。

## 前提（缺一个都不行）

1. **土耳其区 Apple ID**：付款走这个号的 App Store 内购。
2. **从未订阅过 Google One 的 Gmail**（试用过也不算），否则 Ultra 优惠档不会出现。
3. Loon 已开启 MitM，安装 Loon 的 CA 描述文件，并在 设置 → 通用 → 关于本机 → 证书信任设置 里打开信任。

## 安装

**一键安装（在 iPhone 的 Safari 里打开）：<https://asijacket.github.io/g1-acq-loon/>**

手动安装：Loon → 配置 → 插件 → `+`，URL 填

```
https://raw.githubusercontent.com/ASIjacket/g1-acq-loon/main/g1-acq.plugin
```

装好后打开插件开关。

## 使用

1. 打开 **Google App**（彩色 G 图标）→ 头像 → **Google One 管理**，进入订阅页。
   **不要用 Google One 独立 App**：它走原生接口，不经过 `one.google.com/ai?`，插件改不到。
2. 选方案，点「订阅」。
3. **只看 Apple 付款弹窗里的金额和周期**。不对就取消，别付。
4. 用完关掉插件或 MitM。

## 映射规则

| 套餐 | 源 ID | 响应里有就用（按顺序） | 否则用 |
|------|-------|----------------------|--------|
| 2TB / Pro | `g1.ios.2tb.*`（前缀） | — | `g1.2tb.ai.12months_ip_90p`（12 个月，减 90%） |
| 20TB Ultra | `g1.ios.20tb.m.v2` | `g1.20tb.3months_ip_90p.acq` → `g1.20tb.3months_ip_75p.acq` | `g1.ios.20tb.m`（基础月付，土区打法） |
| 30TB Ultra | `g1.ios.30tb.ai.pro.m` | `g1.ai.ultra.3months_ip_90p.acq` → `g1.ai.ultra.3months_ip_75p.acq` | `g1.ios.30tb.m`（基础月付，土区打法） |

`90p` / `75p` 表示减免 90% / 75%（1 折 / 2.5 折）。优惠档只有在同一个响应里出现过才会用，否则 App Store 拉不起这个商品。上游实测过的土区价格：20TB 约 TRY 1,989.99/月，30TB 约 TRY 2,949.99/月，以弹窗为准。

## 看日志排错

Loon → 日志，搜 `g1-acq`：

```
[g1-acq] v1.2.0 loaded
[g1-acq] hits=1 pro=skipped(source not in response) ultra20=g1.ios.20tb.m(fallback) x1 ultra30=skipped(source not in response)
[g1-acq] g1.ios.20tb.m.v2 -> g1.ios.20tb.m x1
```

| 看到 | 说明 |
|------|------|
| 完全没有 `g1-acq` | 脚本没触发：检查插件开关、MitM 证书信任，以及是不是从 Google App 进的 |
| 有 `loaded`，某档 `skipped` | 响应里没有这一档的源 ID：账号没有这档的资格，或者地区不对 |
| `(response)` | 用了响应里出现的优惠档 |
| `(fallback)` | 用了表里「否则用」那一列 |

## 插件做了什么

- `[Rule]` 拒绝所有 UDP 443（QUIC），让 Google App 走 HTTPS 才能被解密。**副作用：开着插件时，所有 App 的 HTTP/3 都会退回 HTTP/2，依赖 QUIC 的服务可能受影响。** 用完记得关。
- `[Script]` 只处理 `one.google.com/ai?` 的响应，脚本固定在发布的版本标签上。
- `[MITM]` 只解密 `one.google.com`。

## 风险

- 改的只是客户端收到的商品 ID，页面上的价格文字不变。App Store 按替换后的商品收费，以付款弹窗为准。
- 这不是官方用法，可能违反 Google 和 Apple 的服务条款，存在扣款失败、权益异常或账号受限的风险，后果自负。付款后到 Google One 和 Gemini 里确认实际到账的权益。
- 商品 ID 和价格随时可能变化。

## 开发

```
npm test
npm run coverage
```

发布新版本：同步修改 `package.json`、`g1-acq.js` 里的版本号和 `g1-acq.plugin` 里的 `@vX.Y.Z`，提交后执行 `git tag vX.Y.Z && git push --atomic origin main vX.Y.Z`。`main` 和标签必须一起推送：插件从 `main` 安装，脚本却固定在标签上，只推 `main` 会让脚本地址 404。

## 致谢

商品 ID 和映射方案来自 [crhywun/g1-acq](https://github.com/crhywun/g1-acq) 与 [95369149/g1-acq](https://github.com/95369149/g1-acq) 的公开研究。本仓库的代码是独立编写的。
