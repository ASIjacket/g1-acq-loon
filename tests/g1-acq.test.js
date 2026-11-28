"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { rewriteBody, handle, TIERS, VERSION } = require("../g1-acq.js");
const pkg = require("../package.json");

const AI_URL = "https://one.google.com/ai?g1_landing_page=75";
const PRO = "g1.2tb.ai.12months_ip_90p";
const BASE_20TB = "g1.ios.20tb.m";
const BASE_30TB = "g1.ios.30tb.m";

test("script version matches package.json", () => {
  assert.equal(VERSION, pkg.version);
});

// Same mappings as the upstream scripts that were confirmed on a device.
test("Ultra sources fall back to the regular monthly products when no promo ID is in the body", () => {
  const out = rewriteBody('["g1.ios.20tb.m.v2","g1.ios.30tb.ai.pro.m"]');
  assert.equal(out.body, `["${BASE_20TB}","${BASE_30TB}"]`);
  assert.deepEqual(out.targets.ultra20, { id: BASE_20TB, source: "fallback" });
  assert.deepEqual(out.targets.ultra30, { id: BASE_30TB, source: "fallback" });
});

test("a 90p promo ID in the body wins for its tier", () => {
  const body = '["g1.ios.20tb.m.v2","g1.20tb.3months_ip_90p.acq"]';
  const out = rewriteBody(body);
  assert.equal(out.body, '["g1.20tb.3months_ip_90p.acq","g1.20tb.3months_ip_90p.acq"]');
  assert.deepEqual(out.targets.ultra20, { id: "g1.20tb.3months_ip_90p.acq", source: "response" });
});

test("90p is preferred over 75p when both are in the body", () => {
  const body = '["g1.ios.30tb.ai.pro.m","g1.ai.ultra.3months_ip_75p.acq","g1.ai.ultra.3months_ip_90p.acq"]';
  assert.equal(rewriteBody(body).targets.ultra30.id, "g1.ai.ultra.3months_ip_90p.acq");
});

test("75p is used when it is the only promo ID in the body", () => {
  const body = '["g1.ios.30tb.ai.pro.m","g1.ai.ultra.3months_ip_75p.acq"]';
  assert.equal(rewriteBody(body).targets.ultra30.id, "g1.ai.ultra.3months_ip_75p.acq");
});

test("each tier picks independently", () => {
  const body = "g1.ios.20tb.m.v2 g1.ios.30tb.ai.pro.m g1.ai.ultra.3months_ip_75p.acq";
  const out = rewriteBody(body);
  assert.equal(out.targets.ultra20.id, BASE_20TB);
  assert.equal(out.targets.ultra30.id, "g1.ai.ultra.3months_ip_75p.acq");
});

test("any ID under the 2TB prefix goes to the 12-month 90p product", () => {
  const out = rewriteBody("g1.ios.2tb.ai.m g1.ios.2tb.ai.pro.annual.v3");
  assert.equal(out.body, `${PRO} ${PRO}`);
  assert.deepEqual(out.targets.pro, { id: PRO, source: "fallback" });
});

test("no free-trial (_eft) IDs are ever produced", () => {
  const out = rewriteBody("g1.ios.2tb.ai.m g1.ios.20tb.m.v2 g1.ios.30tb.ai.pro.m");
  assert.doesNotMatch(out.body, /_eft/);
});

test("Ultra sources are matched exactly; the regular monthly IDs are left alone", () => {
  const body = "g1.ios.20tb.m g1.ios.30tb.m g1.ios.20tb.m.v2x";
  const out = rewriteBody(body);
  assert.equal(out.body, body);
  assert.equal(out.hits, 0);
});

test("IDs inside longer tokens are left alone", () => {
  const body = "xg1.ios.2tb.ai.m g1.ios.2tb. a@g1.ios.2tb.ai.m";
  const out = rewriteBody(body);
  assert.equal(out.body, body);
  assert.equal(out.hits, 0);
});

test("IDs after an escaped quote are rewritten", () => {
  const out = rewriteBody("[\\x22g1.ios.2tb.ai.m\\x22,\\u0022g1.ios.30tb.ai.pro.m\\u0022]");
  assert.equal(out.body, `[\\x22${PRO}\\x22,\\u0022${BASE_30TB}\\u0022]`);
});

test("IDs after a JS string escape (\\n, \\t) or a percent-encoded char are rewritten", () => {
  const out = rewriteBody("a\\ng1.ios.20tb.m.v2 b\\tg1.ios.20tb.m.v2 c%22g1.ios.20tb.m.v2%22");
  assert.equal(out.body, `a\\n${BASE_20TB} b\\t${BASE_20TB} c%22${BASE_20TB}%22`);
});

test("an ID ending a sentence or inside a URL query is still matched", () => {
  const out = rewriteBody("Pick g1.ios.20tb.m.v2. Or /buy?sku=g1.ios.30tb.ai.pro.m&x=1");
  assert.equal(out.body, `Pick ${BASE_20TB}. Or /buy?sku=${BASE_30TB}&x=1`);
});

test("escaped dots are matched and the same escape style is kept in the output", () => {
  const body = '"g1\\u002eios\\u002e20tb\\u002em\\u002ev2" "g1\\x2eios\\x2e2tb\\x2eai\\x2em" "g1\\u002Eios\\u002E30tb\\u002Eai\\u002Epro\\u002Em"';
  const out = rewriteBody(body);
  const enc = (id, esc) => id.split(".").join(esc);
  assert.equal(out.body, `"${enc(BASE_20TB, "\\u002e")}" "${enc(PRO, "\\x2e")}" "${enc(BASE_30TB, "\\u002E")}"`);
});

test("escaped promo IDs in the body count as present", () => {
  const body = '"g1.ios.20tb.m.v2" "g1\\u002e20tb\\u002e3months_ip_75p\\u002eacq"';
  assert.deepEqual(rewriteBody(body).targets.ultra20, { id: "g1.20tb.3months_ip_75p.acq", source: "response" });
});

test("rewrites are counted per source ID and per tier", () => {
  const out = rewriteBody("g1.ios.2tb.ai.m g1.ios.2tb.ai.m g1.ios.2tb.ai.y g1.ios.20tb.m.v2");
  assert.equal(out.hits, 4);
  assert.deepEqual(
    out.rewrites.map((r) => [r.from, r.count]),
    [["g1.ios.20tb.m.v2", 1], ["g1.ios.2tb.ai.m", 2], ["g1.ios.2tb.ai.y", 1]]
  );
  assert.deepEqual(out.tierHits, { pro: 3, ultra20: 1, ultra30: 0 });
});

test("handle returns the rewritten body and logs per-tier target, source and count", () => {
  const { result, logs } = handle({ url: AI_URL, body: '["g1.ios.20tb.m.v2"]' });
  assert.equal(result.body, `["${BASE_20TB}"]`);
  assert.ok(logs[0].includes("hits=1"));
  assert.ok(logs[0].includes(`ultra20=${BASE_20TB}(fallback) x1`));
  assert.ok(logs[0].includes("ultra30=skipped(source not in response)"));
  assert.ok(logs[0].includes("pro=skipped(source not in response)"));
});

test("running the rewrite on its own output changes nothing", () => {
  const first = rewriteBody("g1.ios.2tb.ai.m g1.ios.20tb.m.v2 g1.ios.30tb.ai.pro.m").body;
  const second = rewriteBody(first);
  assert.equal(second.body, first);
  assert.equal(second.hits, 0);
});

test("the 2TB prefix never matches the 20TB/30TB monthly IDs, plain or escaped", () => {
  const body = "g1.ios.20tb.m g1.ios.30tb.m g1\\u002eios\\u002e20tb\\u002em";
  assert.equal(rewriteBody(body).hits, 0);
});

test("handle leaves the response alone when nothing matched", () => {
  assert.deepEqual(handle({ url: AI_URL, body: "{}" }).result, {});
});

test("handle ignores other URLs and non-text bodies", () => {
  assert.deepEqual(handle({ url: "https://one.google.com/plans", body: "g1.ios.2tb.ai.m" }).result, {});
  assert.deepEqual(handle({ url: "https://evil.example/ai?x", body: "g1.ios.2tb.ai.m" }).result, {});
  assert.deepEqual(handle({ url: AI_URL, body: undefined }).result, {});
  assert.deepEqual(handle({ url: undefined, body: "g1.ios.2tb.ai.m" }).result, {});
});

test("every tier has a valid fallback and unique, valid candidates", () => {
  const id = /^g1(?:\.[A-Za-z0-9_-]+)+$/;
  for (const t of TIERS) {
    assert.match(t.fallback, id, t.name);
    assert.equal(new Set(t.candidates).size, t.candidates.length, t.name);
    t.candidates.forEach((sku) => assert.match(sku, id));
  }
});
