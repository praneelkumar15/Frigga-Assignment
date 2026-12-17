import { MongoClient } from "mongodb";
import { createApp } from "./app.js";
const port = Number(process.env.PORT || 3000);
const demo = process.env.PUBLIC_DEMO === "true";
if (demo && !process.env.MONGODB_URI)
  throw new Error("Set MONGODB_URI for the public demo");
const host = demo ? "0.0.0.0" : "127.0.0.1";
const client = new MongoClient(
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/applyline",
  { serverSelectionTimeoutMS: 5000 },
);
try {
  await client.connect();
  const collection = client
    .db()
    .collection(demo ? "demo_applications" : "applications");
  if (demo) {
    await collection.createIndex({ visitor: 1, updatedAt: -1, _id: -1 });
    await collection.createIndex(
      { createdAt: 1 },
      { expireAfterSeconds: 86400 },
    );
  } else {
    await collection.createIndex({ updatedAt: -1, _id: -1 });
  }
  const server = createApp(collection, { demo }).listen(port, host, () =>
    console.log(
      demo
        ? "Applyline listening on port " + port
        : "Applyline running at http://127.0.0.1:" + port,
    ),
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => server.close(() => client.close()));
} catch (error) {
  console.error("Startup failed. Check MongoDB and MONGODB_URI.", error.name);
  await client.close();
  process.exitCode = 1;
}
