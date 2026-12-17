import { createHash, randomBytes } from "node:crypto";
import express from "express";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { stages } from "../shared/stages.js";

const name = z.string().trim().min(1).max(100);
const schema = z.strictObject({
  company: name,
  role: name,
  stage: z.enum(stages),
  location: z.string().trim().max(100).default(""),
  followUp: z.union([z.iso.date(), z.literal("")]).default(""),
  notes: z.string().trim().max(1500).default(""),
});

function validate(req, res, next) {
  if (!req.is("application/json"))
    return res.status(415).json({ error: "Send application/json." });
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const issue = result.error.issues[0];
    return res
      .status(400)
      .json({ error: (issue.path[0] || "Application") + ": " + issue.message });
  }
  req.record = result.data;
  next();
}

export function createApp(collection, { demo = false } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", express.json({ limit: "24kb" }), (req, res, next) => {
    res.set("Cache-Control", "no-store");
    req.scope = {};
    if (demo) {
      let token = req.headers.cookie?.match(
        /(?:^|; *)__Host-applyline=([a-f0-9]{64})(?:;|$)/,
      )?.[1];
      if (!token) {
        token = randomBytes(32).toString("hex");
        res.cookie("__Host-applyline", token, {
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          path: "/",
          maxAge: 86400000,
        });
      }
      req.scope.visitor = createHash("sha256").update(token).digest("hex");
    }
    next();
  });
  const path = "/api/applications";
  app.param("id", (req, res, next, id) => {
    if (!/^[a-f0-9]{24}$/i.test(id))
      return res.status(400).json({ error: "Invalid application ID." });
    req.filter = { ...req.scope, _id: new ObjectId(id) };
    next();
  });
  app.get(path, async (req, res) => {
    res.json(
      await collection
        .find(req.scope, { projection: { visitor: 0 } })
        .sort({ updatedAt: -1, _id: -1 })
        .toArray(),
    );
  });
  app.post(path, validate, async (req, res) => {
    const now = new Date();
    const record = { ...req.record, createdAt: now, updatedAt: now };
    const { insertedId } = await collection.insertOne({
      ...record,
      ...req.scope,
    });
    res.status(201).json({ ...record, _id: insertedId });
  });
  const missing = (res) =>
    res
      .status(404)
      .json({ error: "Application no longer exists. Refresh the page." });
  app.put(path + "/:id", validate, async (req, res) => {
    const record = await collection.findOneAndUpdate(
      req.filter,
      { $set: { ...req.record, updatedAt: new Date() } },
      { returnDocument: "after", projection: { visitor: 0 } },
    );
    if (!record) return missing(res);
    res.json(record);
  });
  app.delete(path + "/:id", async (req, res) => {
    const result = await collection.deleteOne(req.filter);
    if (!result.deletedCount) return missing(res);
    res.status(204).end();
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Unknown endpoint." }),
  );
  app.use(express.static("dist"));
  app.use((err, req, res, next) => {
    if (err.status === 413)
      return res.status(413).json({ error: "Request too large." });
    if (err.status === 400)
      return res.status(400).json({ error: "Invalid JSON." });
    console.error("Request failed", err.name);
    res
      .status(500)
      .json({ error: "Unable to access applications. Please retry." });
  });
  return app;
}
