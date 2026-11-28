/*
 * g1-acq.js — Google One 订阅页商品 ID 映射（Loon 插件）
 * 覆盖 2TB/Pro 5TB、20TB Ultra、30TB Ultra 全套餐
 * 每档位自动从响应体中选取最优目标，取不到时逐级回退
 *
 * 基于 crhywun/g1-acq 与 95369149/g1-acq 的 SKU 映射研究
 */
"use strict";

(function () {
  var VERSION = "g1-acq-loon-v1.0";
  var TAG = "[g1-acq]";

  var SCAN_KEY = "g1.sku.scan.v1";
  var RECORD_KEY = "g1.acq.record.v1";
  var SCAN_LIMIT = 300;

  var url = typeof $request === "object" && $request ? $request.url : "";
  if (typeof url !== "string" || !/^https:\/\/one\.google\.com\//.test(url)) {
    $done({});
    return;
  }

  var body = typeof $response === "object" && $response ? $response.body : undefined;

  try { collectSkus(body); } catch (e) { console.log(TAG + " SKU collection error"); }

  if (!/^https:\/\/one\.google\.com\/ai\?/.test(url)) {
    $done({});
    return;
  }

  if (typeof body !== "string") {
    console.log(TAG + " " + VERSION + " non-text body, skipped");
    $done({});
    return;
  }

  var observed = extractIds(body);

  var PRO_CHAIN = [
    "g1.2tb.ai.18months_eft",
    "g1.2tb.ai.15months_eft",
    "g1.2tb.ai.12months_eft",
    "g1.2tb.ai.subs_variant",
    "g1.play.2tb.ai.student",
    "g1.2tb.ai.6months_eft",
    "g1.2tb.ai.4months_eft",
    "g1.2tb.ai.3months_eft",
    "g1.2tb.ai.2months_eft",
    "g1.2tb.1year_eft",
    "g1.2tb.6months_eft",
    "g1.2tb.ai.12months_ip_90p",
    "g1.2tb.ai.3months_ip_90p.acq",
    "g1.2tb.ai.1month_ip_95p.acq"
  ];

  var ULTRA_20TB_CHAIN = [
    "g1.20tb.1month_eft.acq",
    "g1.20tb.3months_ip_90p.acq",
    "g1.20tb.3months_ip_75p.acq"
  ];

  var ULTRA_30TB_CHAIN = [
    "g1.ai.ultra.1month_eft.acq",
    "g1.ai.ultra.3months_ip_90p.acq",
    "g1.ai.ultra.3months_ip_75p.acq"
  ];

  var SOURCE_PREFIX = "g1.ios.2tb.";
  var proTarget = pickTarget(PRO_CHAIN, observed);
  var ultra20Target = pickTarget(ULTRA_20TB_CHAIN, observed);
  var ultra30Target = pickTarget(ULTRA_30TB_CHAIN, observed);

  var mappings = Object.create(null);
  var hits = 0;

  var out = body.replace(
    /(^|[^A-Za-z0-9._@%-])((?:g1\.|com\.google\.(?:one|gemini)\.)[A-Za-z0-9._-]+)(?=$|[^A-Za-z0-9._-])/g,
    function (match, before, id) {
      var target = null;

      if (id.indexOf(SOURCE_PREFIX) === 0 && id.length > SOURCE_PREFIX.length) {
        target = proTarget;
      } else if (id === "g1.ios.20tb.m.v2") {
        target = ultra20Target;
      } else if (id === "g1.ios.30tb.ai.pro.m") {
        target = ultra30Target;
      }

      if (!target) return match;

      if (!mappings[id]) mappings[id] = { from: id, to: target, count: 0 };
      mappings[id].count += 1;
      hits += 1;
      return before + target;
    }
  );

  var sources = Object.keys(mappings).sort().map(function (k) { return mappings[k]; });

  var record = {
    version: VERSION,
    updatedAt: new Date().toISOString(),
    proTarget: proTarget,
    ultra20Target: ultra20Target,
    ultra30Target: ultra30Target,
    hits: hits,
    rewrites: sources,
    status: hits ? "rewritten" : "no-match"
  };

  try {
    if (typeof $persistentStore !== "undefined" && typeof $persistentStore.write === "function") {
      $persistentStore.write(JSON.stringify(record), RECORD_KEY);
    }
  } catch (e) {}

  console.log(TAG + " " + VERSION + " hits=" + hits +
    " pro=" + (proTarget || "none") +
    " 20tb=" + (ultra20Target || "none") +
    " 30tb=" + (ultra30Target || "none"));
  sources.forEach(function (s) {
    console.log(TAG + " " + s.from + " -> " + s.to + " x" + s.count);
  });

  $done(hits ? { body: out } : {});

  function pickTarget(chain, pool) {
    for (var i = 0; i < chain.length; i++) {
      if (pool[chain[i]]) return chain[i];
    }
    return chain[0];
  }

  function extractIds(text) {
    var ids = Object.create(null);
    var re = /(?:g1\.|com\.google\.(?:one|gemini)\.)[A-Za-z0-9._-]+/g;
    var m;
    while ((m = re.exec(text)) !== null) {
      ids[m[0]] = true;
    }
    return ids;
  }

  function collectSkus(originalBody) {
    if (typeof originalBody !== "string") return;
    var now = new Date().toISOString();
    var saved = {};
    try {
      if (typeof $persistentStore !== "undefined" && typeof $persistentStore.read === "function") {
        saved = JSON.parse($persistentStore.read(SCAN_KEY) || "{}");
      }
    } catch (e) { saved = {}; }
    if (!saved || saved.schemaVersion !== 1) saved = {};

    var byId = Object.create(null);
    var ids = [];
    var validId = /^(?:g1\.|com\.google\.(?:one|gemini)\.)[A-Za-z0-9._-]{1,160}$/;
    var oldRows = Array.isArray(saved.skus) ? saved.skus : [];
    oldRows.slice(0, SCAN_LIMIT).forEach(function (row) {
      if (!row || typeof row.id !== "string" || !validId.test(row.id) || byId[row.id]) return;
      byId[row.id] = { id: row.id, count: Math.max(0, Math.floor(Number(row.count)) || 0), lastSeen: row.lastSeen || "" };
      ids.push(row.id);
    });

    var decoded = originalBody.replace(/\\u002e|\\x2e|&#0*46;|&#x0*2e;|&period;/gi, ".");
    var token = /(^|[^A-Za-z0-9._@%-])((?:g1\.|com\.google\.(?:one|gemini)\.)[A-Za-z0-9._-]+)(?=$|[^A-Za-z0-9._-])/g;
    var match;
    var added = 0;
    while ((match = token.exec(decoded)) !== null) {
      var id = match[2];
      if (!validId.test(id)) continue;
      if (!byId[id]) {
        if (ids.length >= SCAN_LIMIT) continue;
        byId[id] = { id: id, count: 0, lastSeen: now };
        ids.push(id);
        added += 1;
      }
      byId[id].count += 1;
      byId[id].lastSeen = now;
    }

    var state = {
      schemaVersion: 1,
      version: VERSION,
      updatedAt: now,
      limit: SCAN_LIMIT,
      skus: ids.sort().map(function (id) { return byId[id]; })
    };
    try {
      if (typeof $persistentStore !== "undefined" && typeof $persistentStore.write === "function") {
        $persistentStore.write(JSON.stringify(state), SCAN_KEY);
      }
    } catch (e) {}
    if (added > 0) console.log(TAG + " collected " + added + " new SKUs, total " + ids.length);
  }
})();
