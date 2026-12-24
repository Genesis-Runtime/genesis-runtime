// Core API 1.10: plugin introspection and the plugin:failure hook.

import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createGenesisPluginManager } from "./plugin-system.js";

function manifest(permissions = {}) {
  return {
    schemaVersion: 1,
    permissions: { routes: false, uiPanels: false, data: false, capabilities: [], hooks: [], runtimeContext: [], tools: [], ...permissions },
    compatibility: { coreApiMin: "1.10.0", coreApiMax: "" },
    dependencies: { requiredCapabilities: [], optionalCapabilities: [] },
    security: { isolation: "inprocess" }
  };
}

async function withManager(plugins, run) {
  const runtimeRoot = await fs.mkdtemp(path.join(os.tmpdir(), "genesis-introspection-"));
  const manager = createGenesisPluginManager({ fs, path, runtimeRoot, profile: {} });
  for (const plugin of plugins) manager.use(() => plugin);
  try {
    await manager.initialize();
    await run(manager);
  } finally {
    await manager.shutdown();
    await fs.rm(runtimeRoot, { recursive: true, force: true });
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

test("introspection: a permitted plugin reads plugins, failures, hook stats and providers", async () => {
  let monitor = null;
  const broken = {
    id: "broken", name: "Broken", version: "1.0.0",
    manifest: manifest({ capabilities: ["broken:value"], hooks: ["runtime:tick:1m"] }),
    init(api) {
      api.provideCapability("broken:value", () => 1);
      api.addHook("runtime:tick:1m", () => { throw new Error("tick exploded"); });
    }
  };
  const watcher = {
    id: "watcher", name: "Watcher", version: "1.0.0",
    manifest: manifest({ introspection: true }),
    init(api) { monitor = api; }
  };
  await withManager([broken, watcher], async (manager) => {
    await manager.runHook("runtime:tick:1m", { at: Date.now(), interval: 60000 });
    const plugins = monitor.listPlugins();
    assert.deepEqual(plugins.map((plugin) => plugin.id).sort(), ["broken", "watcher"]);
    assert.equal(plugins.find((plugin) => plugin.id === "broken").version, "1.0.0");
    const failures = monitor.listPluginFailures("broken");
    assert.equal(failures.length, 1);
    assert.equal(failures[0].stage, "hook:runtime:tick:1m");
    assert.match(failures[0].message, /tick exploded/);
    assert.ok(monitor.getHookRuntimeStats()["runtime:tick:1m"], "hook stats include the tick");
    assert.deepEqual(monitor.listCapabilityProviders("broken:value").map((entry) => entry.pluginId), ["broken"]);
  });
});

test("introspection: without the permission each view is empty and the attempt is recorded", async () => {
  let api = null;
  let auditor = null;
  const nosy = { id: "nosy", name: "Nosy", version: "1.0.0", manifest: manifest(), init(pluginApi) { api = pluginApi; } };
  const watcher = { id: "watcher", name: "Watcher", version: "1.0.0", manifest: manifest({ introspection: true }), init(pluginApi) { auditor = pluginApi; } };
  await withManager([nosy, watcher], async () => {
    assert.deepEqual(api.listPlugins(), []);
    assert.deepEqual(api.listPluginFailures(), []);
    assert.deepEqual(api.getHookRuntimeStats(), {});
    assert.equal(typeof api.listCapabilityProviders, "function", "listCapabilityProviders predates 1.10 and stays ungated");
    const denials = auditor.listPluginFailures("nosy");
    assert.equal(denials.length, 3);
    assert.ok(denials.every((entry) => entry.stage === "manifest:introspection-denied"));
  });
});

test("plugin:failure: observers hear failures as they are recorded, and a failing observer does not loop", async () => {
  const heard = [];
  let observerCalls = 0;
  const broken = {
    id: "broken", name: "Broken", version: "1.0.0",
    manifest: manifest({ hooks: ["runtime:tick:5m"] }),
    init(api) { api.addHook("runtime:tick:5m", () => { throw new Error("maintenance failed"); }); }
  };
  const listener = {
    id: "listener", name: "Listener", version: "1.0.0",
    manifest: manifest({ hooks: ["plugin:failure"] }),
    init(api) { api.addHook("plugin:failure", (failure) => { heard.push(failure); }); }
  };
  const faulty = {
    id: "faulty-observer", name: "Faulty", version: "1.0.0",
    manifest: manifest({ hooks: ["plugin:failure"] }),
    init(api) { api.addHook("plugin:failure", () => { observerCalls += 1; throw new Error("observer broke"); }); }
  };
  await withManager([broken, listener, faulty], async (manager) => {
    await manager.runHook("runtime:tick:5m", { at: Date.now(), interval: 300000 });
    await settle();
    const tickFailure = heard.find((entry) => entry.pluginId === "broken");
    assert.ok(tickFailure, "the listener heard the tick failure");
    assert.equal(tickFailure.stage, "hook:runtime:tick:5m");
    assert.match(tickFailure.message, /maintenance failed/);
    assert.equal(typeof tickFailure.at, "number");
    assert.equal(observerCalls, 1, "the faulty observer's own failure is not re-announced");
    assert.equal(heard.filter((entry) => entry.stage === "hook:plugin:failure").length, 0);
  });
});
