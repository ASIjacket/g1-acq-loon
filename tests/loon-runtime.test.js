"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "g1-acq.js"), "utf8");

function runInLoon(request, response, extra) {
  const done = [];
  const logs = [];
  const context = Object.assign(
    {
      $request: request,
      $response: response,
      $done: (value) => done.push(value),
      console: { log: (line) => logs.push(String(line)) }
    },
    extra
  );
  vm.runInNewContext(source, context);
  return { done, logs };
}

test("Loon run logs that it loaded, rewrites the AI page and calls $done once", () => {
  const { done, logs } = runInLoon({ url: "https://one.google.com/ai?x=1" }, { body: '["g1.ios.20tb.m.v2"]' });
  assert.equal(done.length, 1);
  assert.equal(done[0].body, '["g1.ios.20tb.m"]');
  assert.match(logs[0], /loaded/);
  assert.ok(logs.some((line) => line.includes("hits=1")));
});

test("Loon run still works when the runtime also defines module/exports", () => {
  const fakeModule = { exports: {} };
  const { done } = runInLoon(
    { url: "https://one.google.com/ai?x=1" },
    { body: '["g1.ios.20tb.m.v2"]' },
    { module: fakeModule, exports: fakeModule.exports }
  );
  assert.equal(done.length, 1);
  assert.equal(done[0].body, '["g1.ios.20tb.m"]');
});

test("Loon run passes other pages through unchanged", () => {
  const { done } = runInLoon({ url: "https://one.google.com/" }, { body: "g1.ios.20tb.m.v2" });
  assert.deepEqual(done.map((d) => JSON.stringify(d)), ["{}"]);
});

test("Loon run still calls $done({}) when reading the response throws", () => {
  const response = {
    get body() {
      throw new Error("boom");
    }
  };
  const { done, logs } = runInLoon({ url: "https://one.google.com/ai?x=1" }, response);
  assert.deepEqual(done.map((d) => JSON.stringify(d)), ["{}"]);
  assert.ok(logs.some((line) => line.includes("failed")));
});
