import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { MongoClient, ObjectId } from "mongodb";
import { once } from "node:events";
import { createApp } from "../server/app.js";

const client = new MongoClient(
  process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017",
  { serverSelectionTimeoutMS: 4000 },
);
const collection = client
  .db("applyline_tests")
  .collection("jobs_" + new ObjectId());
let server, url;
before(async () => {
  await client.connect();
  server = createApp(collection).listen(0, "127.0.0.1");
  await once(server, "listening");
  url = "http://127.0.0.1:" + server.address().port + "/api/applications";
});
after(async () => {
  server?.close();
  if (server) await collection.drop();
  await client.close();
});
const job = {
  company: " North ",
  role: "Developer",
  stage: "Applied",
  followUp: "2027-01-02",
};
function send(method, body, id = "") {
  return fetch(url + id, {
    method,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}
test("create, list, edit and delete persist in MongoDB", async () => {
  const response = await send("POST", job);
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.equal(created.company, "North");
  assert.deepEqual(await (await fetch(url)).json(), [created]);
  const id = "/" + created._id;
  const edit = await send("PUT", { ...job, stage: "Offer" }, id);
  assert.equal(edit.status, 200);
  assert.equal((await edit.json()).createdAt, created.createdAt);
  assert.equal(
    (await collection.findOne({ _id: new ObjectId(created._id) })).stage,
    "Offer",
  );
  assert.equal((await send("DELETE", undefined, id)).status, 204);
  assert.equal(await collection.countDocuments(), 0);
  assert.equal((await send("DELETE", undefined, id)).status, 404);
  assert.equal((await send("PUT", job, id)).status, 404);
});
for (const invalid of [
  { company: "  " },
  { stage: "Other" },
  { role: "a".repeat(101) },
  { followUp: "2026-02-29" },
  { _id: "injected" },
  { notes: 42 },
]) {
  test("reject invalid " + Object.keys(invalid)[0], async () => {
    const response = await send("POST", { ...job, ...invalid });
    assert.equal(response.status, 400);
    assert.ok((await response.json()).error);
    assert.equal(await collection.countDocuments(), 0);
  });
}
test("malformed input, content type, size and ID", async () => {
  assert.equal((await send("DELETE", undefined, "/bad")).status, 400);
  assert.equal((await fetch(url, { method: "POST", body: "{}" })).status, 415);
  assert.equal(
    (
      await fetch(url, {
        method: "POST",
        body: "{",
        headers: { "Content-Type": "application/json" },
      })
    ).status,
    400,
  );
  assert.equal((await send("POST", { notes: "a".repeat(30000) })).status, 413);
});
test("invalid edit preserves every stored field", async () => {
  const { insertedId } = await collection.insertOne({
    ...job,
    createdAt: new Date(),
  });
  const filter = { _id: insertedId };
  const original = await collection.findOne(filter);
  const response = await send(
    "PUT",
    { ...job, company: "Updated", stage: "Invalid" },
    "/" + insertedId,
  );
  assert.equal(response.status, 400);
  assert.deepEqual(await collection.findOne(filter), original);
  await collection.deleteOne(filter);
});
