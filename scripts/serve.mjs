import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, extname, normalize } from "node:path";

const root = process.argv[2] || "dist";
const port = Number(process.argv[3] || 8123);

const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".map": "application/json",
  ".png": "image/png",
  ".webm": "video/webm",
  ".css": "text/css",
};

createServer(async (req, res) => {
  try {
    let path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (path === "/" || path === "") path = "/index.html";
    const file = join(root, path);
    const data = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
}).listen(port, () => console.log(`serving ${root} on ${port}`));
