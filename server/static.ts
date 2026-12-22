import express from "express";
import type { Express } from "express";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { pageHandler } from "./pages";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) throw new Error(`Could not find the build directory: ${distPath}, make sure to build the client first`);
  const template = fs.readFileSync(path.join(distPath, "index.html"), "utf8");
  const entry = import(pathToFileURL(path.resolve(__dirname, "server", "entry-server.mjs")).href);
  app.get("/index.html", (_q, r) => r.redirect(301, "/"));
  // Built files have a content hash in the name, so browsers can keep them for a year.
  app.use("/assets", express.static(path.join(distPath, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
  app.use(express.static(distPath, { index: false, maxAge: "1d" }));
  app.use(pageHandler(async () => template, async () => (await entry).render));
}
