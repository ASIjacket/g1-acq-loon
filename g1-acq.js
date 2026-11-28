/*
 * G1 ACQ for Loon: rewrites Google One iOS product IDs on https://one.google.com/ai?
 * Each tier uses the first chain entry found in the same response, otherwise its default (chain[0]).
 */
"use strict";

var VERSION = "1.1.0";
var TAG = "[g1-acq]";
var AI_PAGE = /^https:\/\/one\.google\.com\/ai\?/;
var ESCAPED_DOT = /\\u002[eE]|\\x2[eE]/;

var TIERS = [
  {
    name: "pro",
    sourcePrefix: "g1.ios.2tb.",
    chain: [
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
    ]
  },
  {
    name: "ultra20",
    source: "g1.ios.20tb.m.v2",
    chain: ["g1.20tb.1month_eft.acq", "g1.20tb.3months_ip_90p.acq", "g1.20tb.3months_ip_75p.acq"]
  },
  {
    name: "ultra30",
    source: "g1.ios.30tb.ai.pro.m",
    chain: ["g1.ai.ultra.1month_eft.acq", "g1.ai.ultra.3months_ip_90p.acq", "g1.ai.ultra.3months_ip_75p.acq"]
  }
];

// Group 1: boundary (start, an escape such as \x22, ", \n or %22, or a non-ID char). Group 2: the ID, dots possibly escaped.
function tokenPattern() {
  return /(^|\\x[0-9A-Fa-f]{2}|\\u[0-9A-Fa-f]{4}|\\[nrtbfv]|%[0-9A-Fa-f]{2}|[^A-Za-z0-9._@%\\-])(g1(?:(?:\.|\\u002[eE]|\\x2[eE])[A-Za-z0-9_-]+)+)(?=$|[^A-Za-z0-9_.-]|\.(?![A-Za-z0-9_-]))/g;
}

function canonical(raw) {
  return raw.replace(new RegExp(ESCAPED_DOT.source, "g"), ".");
}

function encodeLike(id, raw) {
  var escape = raw.match(ESCAPED_DOT);
  return escape ? id.split(".").join(escape[0]) : id;
}

function tierFor(id) {
  var found = null;
  TIERS.forEach(function (tier) {
    if (found) return;
    var byPrefix = tier.sourcePrefix && id.indexOf(tier.sourcePrefix) === 0 && id.length > tier.sourcePrefix.length;
    if (byPrefix || tier.source === id) found = tier;
  });
  return found;
}

function idsIn(body) {
  var ids = Object.create(null);
  var pattern = tokenPattern();
  var match;
  while ((match = pattern.exec(body)) !== null) ids[canonical(match[2])] = true;
  return ids;
}

function pickTarget(chain, present) {
  var hit = chain.filter(function (id) { return present[id]; })[0];
  return hit ? { id: hit, source: "response" } : { id: chain[0], source: "default" };
}

function rewriteBody(body) {
  var present = idsIn(body);
  var targets = {};
  TIERS.forEach(function (tier) { targets[tier.name] = pickTarget(tier.chain, present); });

  var replaced = [];
  var out = body.replace(tokenPattern(), function (match, before, raw) {
    var id = canonical(raw);
    var tier = tierFor(id);
    if (!tier) return match;
    replaced.push({ from: id, to: targets[tier.name].id });
    return before + encodeLike(targets[tier.name].id, raw);
  });

  var rewrites = replaced
    .map(function (r) { return r.from; })
    .filter(function (from, i, all) { return all.indexOf(from) === i; })
    .sort()
    .map(function (from) {
      var same = replaced.filter(function (r) { return r.from === from; });
      return { from: from, to: same[0].to, count: same.length };
    });

  return { body: out, hits: replaced.length, rewrites: rewrites, targets: targets };
}

function handle(input) {
  if (typeof input.url !== "string" || !AI_PAGE.test(input.url)) return { result: {}, logs: [] };
  if (typeof input.body !== "string") return { result: {}, logs: [TAG + " non-text body, skipped"] };

  var out = rewriteBody(input.body);
  var summary = TIERS.map(function (tier) {
    var t = out.targets[tier.name];
    return tier.name + "=" + t.id + "(" + t.source + ")";
  });
  var logs = [TAG + " v" + VERSION + " hits=" + out.hits + " " + summary.join(" ")].concat(
    out.rewrites.map(function (r) { return TAG + " " + r.from + " -> " + r.to + " x" + r.count; })
  );
  return { result: out.hits ? { body: out.body } : {}, logs: logs };
}

if (typeof module === "object" && module && module.exports) {
  module.exports = { VERSION: VERSION, TIERS: TIERS, rewriteBody: rewriteBody, handle: handle };
} else {
  (function run() {
    try {
      var out = handle({
        url: typeof $request === "object" && $request ? $request.url : undefined,
        body: typeof $response === "object" && $response ? $response.body : undefined
      });
      out.logs.forEach(function (line) { console.log(line); });
      $done(out.result);
    } catch (error) {
      console.log(TAG + " failed, response left unchanged: " + error);
      $done({});
    }
  })();
}
