import { MongoClient } from "mongodb";
import { createApp } from "./app.js";
const port = Number(process.env.PORT || 3000);
const client = new MongoClient(
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/applyline",
  { serverSelectionTimeoutMS: 5000 },
);
try {
  await client.connect();
  const collection = client.db().collection("applications");
  await collection.createIndex({ updatedAt: -1, _id: -1 });
  const server = createApp(collection).listen(port, "127.0.0.1", () =>
    console.log("Applyline running at http://127.0.0.1:" + port),
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => server.close(() => client.close()));
} catch (error) {
  console.error("Startup failed. Check MongoDB and MONGODB_URI.", error.name);
  await client.close();
  process.exitCode = 1;
}
