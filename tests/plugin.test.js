"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const plugin = fs.readFileSync(path.join(root, "g1-acq.plugin"), "utf8").replace(/\r\n/g, "\n");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

function section(name) {
  const match = plugin.match(new RegExp(`^\\[${name}\\]\\n([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))`, "m"));
  return match ? match[1].trim().split("\n").filter(Boolean) : [];
}

test("plugin has the documented Loon headers", () => {
  for (const key of ["name", "desc", "author", "homepage"]) {
    assert.match(plugin, new RegExp(`^#!${key}=\\S`, "m"), key);
  }
});

test("UDP 443 is rejected the same way as the upstream plugin tested on Loon", () => {
  assert.deepEqual(section("Rule"), ["AND,((PROTOCOL,UDP),(DEST-PORT,443)),REJECT"]);
});

test("the script only runs on the AI subscription page and is pinned to the package version", () => {
  const scripts = section("Script");
  assert.equal(scripts.length, 1);
  assert.ok(scripts[0].startsWith("http-response ^https:\\/\\/one\\.google\\.com\\/ai\\? "));
  assert.ok(scripts[0].includes("requires-body=true"));
  assert.ok(
    scripts[0].includes(`script-path=https://cdn.jsdelivr.net/gh/ASIjacket/g1-acq-loon@v${pkg.version}/g1-acq.js`)
  );
});

test("MITM covers one.google.com only", () => {
  assert.deepEqual(section("MITM"), ["hostname = one.google.com"]);
});
