import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { ObjectId } from "mongodb";
import { createApp } from "../server/app.js";

test("demo scopes reads, writes and deletes to the browser", async (t) => {
  let stored;
  const collection = {
    insertOne(record) {
      stored = record;
      return { insertedId: new ObjectId() };
    },
    find(filter) {
      assert.ok(filter.visitor);
      return {
        sort: () => ({
          toArray: () =>
            filter.visitor === stored.visitor
              ? [{ company: stored.company }]
              : [],
        }),
      };
    },
    findOneAndUpdate(filter) {
      assert.ok(filter.visitor);
      assert.notEqual(filter.visitor, stored.visitor);
      return null;
    },
    deleteOne(filter) {
      assert.ok(filter.visitor);
      assert.notEqual(filter.visitor, stored.visitor);
      return { deletedCount: 0 };
    },
  };
  const server = createApp(collection, { demo: true }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/applications";
  const body = JSON.stringify({
    company: "Example",
    role: "Intern",
    stage: "Applied",
  });
  const headers = { "Content-Type": "application/json" };
  const response = await fetch(url, { method: "POST", headers, body });
  assert.equal(response.status, 201);
  const record = await response.json();
  assert.equal(record.visitor, undefined);
  const cookie = response.headers.get("set-cookie").split(";")[0];
  assert.equal(
    (await (await fetch(url, { headers: { cookie } })).json()).length,
    1,
  );
  assert.deepEqual(await (await fetch(url)).json(), []);
  const item = url + "/" + record._id;
  assert.equal(
    (await fetch(item, { method: "PUT", headers, body })).status,
    404,
  );
  assert.equal((await fetch(item, { method: "DELETE" })).status, 404);
});
