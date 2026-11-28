"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { rewriteBody, handle, TIERS, VERSION } = require("../g1-acq.js");
const pkg = require("../package.json");

test("script version matches package.json", () => {
  assert.equal(VERSION, pkg.version);
});

const AI_URL = "https://one.google.com/ai?g1_landing_page=75";

function tier(name) {
  return TIERS.find((t) => t.name === name);
}

test("2TB source prefix falls back to the tier default when no candidate is in the body", () => {
  const out = rewriteBody('["g1.ios.2tb.ai.m"]');
  assert.equal(out.body, `["${tier("pro").chain[0]}"]`);
  assert.deepEqual(out.targets.pro, { id: tier("pro").chain[0], source: "default" });
  assert.equal(out.hits, 1);
});

test("a chain candidate present in the body wins over the default", () => {
  const body = '["g1.ios.2tb.ai.m","g1.2tb.ai.12months_ip_90p"]';
  const out = rewriteBody(body);
  assert.equal(out.body, '["g1.2tb.ai.12months_ip_90p","g1.2tb.ai.12months_ip_90p"]');
  assert.deepEqual(out.targets.pro, { id: "g1.2tb.ai.12months_ip_90p", source: "response" });
});

test("when several candidates are present the earliest in the chain wins", () => {
  const body = '["g1.ios.20tb.m.v2","g1.20tb.3months_ip_75p.acq","g1.20tb.3months_ip_90p.acq"]';
  const out = rewriteBody(body);
  assert.equal(out.targets.ultra20.id, "g1.20tb.3months_ip_90p.acq");
  assert.ok(out.body.startsWith('["g1.20tb.3months_ip_90p.acq"'));
});

test("20TB and 30TB sources are rewritten by exact match only", () => {
  const body = "g1.ios.20tb.m.v2 g1.ios.30tb.ai.pro.m g1.ios.20tb.m g1.ios.30tb.m";
  const out = rewriteBody(body);
  assert.equal(
    out.body,
    `${tier("ultra20").chain[0]} ${tier("ultra30").chain[0]} g1.ios.20tb.m g1.ios.30tb.m`
  );
  assert.equal(out.hits, 2);
});

test("IDs inside longer tokens are left alone", () => {
  const body = "xg1.ios.2tb.ai.m g1.ios.20tb.m.v2x g1.ios.2tb. a@g1.ios.2tb.ai.m";
  const out = rewriteBody(body);
  assert.equal(out.body, body);
  assert.equal(out.hits, 0);
});

test("IDs after an escaped quote are rewritten", () => {
  const body = "[\\x22g1.ios.2tb.ai.m\\x22,\\u0022g1.ios.30tb.ai.pro.m\\u0022]";
  const out = rewriteBody(body);
  assert.equal(
    out.body,
    `[\\x22${tier("pro").chain[0]}\\x22,\\u0022${tier("ultra30").chain[0]}\\u0022]`
  );
});

test("escaped dots are matched and the same escape style is kept in the output", () => {
  const body = '"g1\\u002eios\\u002e20tb\\u002em\\u002ev2" "g1\\x2eios\\x2e2tb\\x2eai\\x2em"';
  const out = rewriteBody(body);
  const ultra = tier("ultra20").chain[0].split(".").join("\\u002e");
  const pro = tier("pro").chain[0].split(".").join("\\x2e");
  assert.equal(out.body, `"${ultra}" "${pro}"`);
});

test("IDs after a JS string escape (\\n, \\t) or a percent-encoded char are rewritten", () => {
  const body = "a\\ng1.ios.20tb.m.v2 b\\tg1.ios.20tb.m.v2 c%22g1.ios.20tb.m.v2%22";
  const target = tier("ultra20").chain[0];
  const out = rewriteBody(body);
  assert.equal(out.body, `a\\n${target} b\\t${target} c%22${target}%22`);
});

test("an ID ending a sentence or inside a URL query is still matched", () => {
  const out = rewriteBody("Pick g1.ios.20tb.m.v2. Or /buy?sku=g1.ios.30tb.ai.pro.m&x=1");
  assert.equal(
    out.body,
    `Pick ${tier("ultra20").chain[0]}. Or /buy?sku=${tier("ultra30").chain[0]}&x=1`
  );
});

test("uppercase escaped dots are handled", () => {
  const out = rewriteBody('"g1\\u002Eios\\u002E20tb\\u002Em\\u002Ev2"');
  assert.equal(out.body, `"${tier("ultra20").chain[0].split(".").join("\\u002E")}"`);
});

test("any ID under the 2TB prefix is rewritten, however long", () => {
  const out = rewriteBody("g1.ios.2tb.ai.pro.annual.v3");
  assert.equal(out.body, tier("pro").chain[0]);
});

test("each tier picks its own candidate when several tiers have one in the body", () => {
  const body = "g1.ios.2tb.ai.m g1.ios.30tb.ai.pro.m g1.2tb.ai.3months_ip_90p.acq g1.ai.ultra.3months_ip_75p.acq";
  const out = rewriteBody(body);
  assert.equal(out.targets.pro.id, "g1.2tb.ai.3months_ip_90p.acq");
  assert.equal(out.targets.ultra30.id, "g1.ai.ultra.3months_ip_75p.acq");
  assert.equal(out.targets.ultra20.source, "default");
});

test("escaped candidates in the body count as present", () => {
  const body = '"g1.ios.2tb.ai.m" "g1\\u002e2tb\\u002eai\\u002e12months_ip_90p"';
  const out = rewriteBody(body);
  assert.deepEqual(out.targets.pro, { id: "g1.2tb.ai.12months_ip_90p", source: "response" });
});

test("rewrites are counted per source ID", () => {
  const out = rewriteBody("g1.ios.2tb.ai.m g1.ios.2tb.ai.m g1.ios.2tb.ai.y");
  assert.equal(out.hits, 3);
  assert.deepEqual(
    out.rewrites.map((r) => [r.from, r.count]),
    [["g1.ios.2tb.ai.m", 2], ["g1.ios.2tb.ai.y", 1]]
  );
});

test("rewriteBody does not change a body without source IDs", () => {
  const body = '{"plans":["g1.2tb.ai.12months_ip_90p"]}';
  const out = rewriteBody(body);
  assert.equal(out.body, body);
  assert.equal(out.hits, 0);
});

test("handle returns the rewritten body for the AI subscription page", () => {
  const { result, logs } = handle({ url: AI_URL, body: '["g1.ios.2tb.ai.m"]' });
  assert.equal(result.body, `["${tier("pro").chain[0]}"]`);
  assert.ok(logs.some((line) => line.includes("hits=1")));
  assert.ok(logs.some((line) => line.includes("pro=" + tier("pro").chain[0] + "(default)")));
});

test("handle leaves the response alone when nothing matched", () => {
  const { result } = handle({ url: AI_URL, body: "{}" });
  assert.deepEqual(result, {});
});

test("handle ignores other URLs and non-text bodies", () => {
  assert.deepEqual(handle({ url: "https://one.google.com/plans", body: "g1.ios.2tb.ai.m" }).result, {});
  assert.deepEqual(handle({ url: "https://evil.example/ai?x", body: "g1.ios.2tb.ai.m" }).result, {});
  assert.deepEqual(handle({ url: AI_URL, body: undefined }).result, {});
  assert.deepEqual(handle({ url: undefined, body: "g1.ios.2tb.ai.m" }).result, {});
});

test("every tier chain is non-empty and has valid, unique Google One IDs", () => {
  const id = /^g1(?:\.[A-Za-z0-9_-]+)+$/;
  for (const t of TIERS) {
    assert.ok(t.chain.length > 0, t.name);
    assert.equal(new Set(t.chain).size, t.chain.length, t.name);
    t.chain.forEach((sku) => assert.match(sku, id));
  }
});
