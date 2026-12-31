import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "./worker.mjs";

const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("schema.sql", import.meta.url), "utf8"));
db.exec("INSERT INTO history VALUES(1,154)");
const env = {
  IP_SECRET:"test-only",
  DB:{prepare(sql) {
    const stmt = db.prepare(sql);
    return {
      bind(tag) { return {run:()=>stmt.run(new Uint8Array(tag))}; },
      first(column) { return stmt.get()[column]; }
    };
  }}
};
const site = "https://ezapp.store";
function visit(ip, origin=site, method="POST") {
  const headers = {Origin:origin, "CF-Connecting-IP":ip, "X-Forwarded-For":crypto.randomUUID()};
  return worker.fetch(new Request("https://example.org/v1/visits",{method, headers}),env);
}
const total = async () => (await (await visit("192.0.2.1",site,"GET")).json()).count;
assert.equal(await total(),154);
assert.equal((await visit("192.0.2.1","https://example.org")).status,403);
assert.equal((await visit("192.0.2.1","")).status,403);
assert.equal(await total(),154);
const batch = await Promise.all(Array.from({length:40},()=>visit("192.0.2.1")));
for (const response of batch) assert.equal((await response.json()).count,155);
const other = await visit("192.0.2.1","https://silvershadow321.github.io");
assert.equal((await other.json()).count,155);
await visit("2001:db8::1");
await visit("192.0.2.2");
assert.equal(await total(),157);
db.close();
console.log("PASS baseline, concurrent reloads, shared origins, forged forwarding, IPv6 and read-only GET");
