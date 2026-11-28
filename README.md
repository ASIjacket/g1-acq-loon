# G1 ACQ — Loon 插件

在 `one.google.com/ai?` 订阅页的响应里，把 Google One 的 iOS 商品 ID 换成优惠或试用 ID，覆盖 2TB/Pro、20TB、30TB 三档。

## 安装

**一键安装（在 iPhone 上打开）：<https://asijacket.github.io/g1-acq-loon/>**

页面会唤起 Loon 并导入插件。如果没有自动跳转，点页面上的按钮。

手动安装：Loon → 插件 → 添加，URL 填

```
https://raw.githubusercontent.com/ASIjacket/g1-acq-loon/main/g1-acq.plugin
```

前提：Loon 3.1.7 及以上，已开启 MitM 并在 iOS 里信任 Loon 根证书。

## 映射规则

| 套餐 | 源 ID | 默认目标 | 其余候选（按优先级） |
|------|-------|---------|----------------------|
| 2TB / Pro | `g1.ios.2tb.*`（前缀） | `g1.2tb.ai.18months_eft`（18 个月试用） | 15 / 12 个月试用 → `subs_variant` → 学生档 → 6 / 4 / 3 / 2 个月试用 → 1 年 / 6 个月试用（非 AI） → 12 个月减 90%（1 折） → 3 个月减 90% → 1 个月减 95% |
| 20TB Ultra | `g1.ios.20tb.m.v2` | `g1.20tb.1month_eft.acq`（1 个月试用） | 3 个月减 90%（1 折） → 3 个月减 75%（2.5 折） |
| 30TB Ultra | `g1.ios.30tb.ai.pro.m` | `g1.ai.ultra.1month_eft.acq`（1 个月试用） | 3 个月减 90%（1 折） → 3 个月减 75%（2.5 折） |

ID 后缀里的 `90p` / `75p` 表示减免 90% / 75%，即实付 10% / 25%。

**怎么选目标：** 每一档先在同一个响应里（任何位置，包括链接和脚本数据）找候选 ID，按上表顺序取第一个出现的。一个都没出现时，用这一档的默认目标。默认目标不保证对你的账号或地区可用，实际金额和周期以 App Store 付款弹窗为准。

## 插件做了什么

- `[Rule]`：只对 `one.google.com` 拒绝 QUIC，让订阅页走 HTTPS 以便解密。其他 App 的 HTTP/3 不受影响。
- `[Script]`：只处理 `one.google.com/ai?` 的响应，替换上表的源 ID，脚本固定在已发布的版本标签上。
- `[MITM]`：只解密 `one.google.com`。

Loon 日志示例：

```
[g1-acq] v1.1.0 hits=1 pro=g1.2tb.ai.18months_eft(default) ultra20=g1.20tb.3months_ip_90p.acq(response) ultra30=g1.ai.ultra.1month_eft.acq(default)
[g1-acq] g1.ios.20tb.m.v2 -> g1.20tb.3months_ip_90p.acq x1
```

`(response)` 表示目标 ID 在响应里出现过，`(default)` 表示没出现、用了默认值。

## 风险

- 改的只是客户端收到的商品 ID，页面上的价格文字不改。App Store 会按替换后的商品收费，以付款弹窗为准。
- 这种用法不是官方提供的，可能违反 Google 和 Apple 的服务条款，存在扣款失败、权益异常或账号受限的风险，后果自负。
- 商品 ID 随时可能失效。

## 开发

```
npm test
npm run coverage
```

发布新版本：改 `package.json` 和 `g1-acq.js` 里的版本号，把 `g1-acq.plugin` 里的 `@vX.Y.Z` 改成同一个版本，提交后打同名标签并推送。

## 致谢

商品 ID 来自 [crhywun/g1-acq](https://github.com/crhywun/g1-acq) 和 [95369149/g1-acq](https://github.com/95369149/g1-acq) 的公开研究。本仓库的代码是独立编写的。
