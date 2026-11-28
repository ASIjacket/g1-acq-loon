"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "g1-acq.js"), "utf8");

function runInLoon(request, response) {
  const done = [];
  const logs = [];
  const context = {
    $request: request,
    $response: response,
    $done: (value) => done.push(value),
    console: { log: (line) => logs.push(String(line)) }
  };
  vm.runInNewContext(source, context);
  return { done, logs };
}

test("Loon run rewrites the AI page response and calls $done once", () => {
  const { done, logs } = runInLoon(
    { url: "https://one.google.com/ai?x=1" },
    { body: '["g1.ios.20tb.m.v2"]' }
  );
  assert.equal(done.length, 1);
  assert.match(done[0].body, /^\["g1\.20tb\.1month_eft\.acq"\]$/);
  assert.ok(logs[0].includes("hits=1"));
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
