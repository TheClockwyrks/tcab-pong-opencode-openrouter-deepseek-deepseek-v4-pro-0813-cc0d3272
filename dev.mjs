import * as esbuild from "esbuild";
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("dist", { recursive: true });
cpSync("index.html", "dist/index.html");

const ctx = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  outfile: "dist/main.js",
  sourcemap: true,
  target: "es2020",
  format: "iife",
});

await ctx.watch();

const { host, port } = await ctx.serve({
  servedir: "dist",
  port: 8000,
});

console.log(`Carom dev server running at http://${host ?? "localhost"}:${port}`);
