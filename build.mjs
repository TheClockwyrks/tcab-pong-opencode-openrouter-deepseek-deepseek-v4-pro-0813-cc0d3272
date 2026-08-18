import { build } from "esbuild";
import { cpSync, rmSync, mkdirSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });

await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  outfile: "dist/main.js",
  minify: true,
  sourcemap: true,
  target: "es2020",
  format: "iife",
  logLevel: "info",
});

cpSync("index.html", "dist/index.html");
console.log("Built dist/");
