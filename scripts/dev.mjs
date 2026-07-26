import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const requestedRoot = process.argv[2] ?? ".";
const port = Number(process.argv[3] ?? process.env.PORT ?? 5173);
const root = resolve(process.cwd(), requestedRoot);

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".cpp": "text/plain; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const withoutLeadingSlash = decoded.replace(/^\/+/, "");
  const clean = normalize(withoutLeadingSlash).replace(/^(\.\.(\/|\\|$))+/, "");
  return join(root, clean === "" || clean === "." ? "index.html" : clean);
}

const server = createServer((request, response) => {
  let filePath = safePath(request.url ?? "/");

  if (!filePath.startsWith(root)) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = join(filePath, "index.html");
  }

  if (!existsSync(filePath)) {
    const relativePath = filePath.slice(root.length).replace(/^[/\\]+/, "");
    const publicPath = join(root, "public", relativePath);
    filePath = existsSync(publicPath) ? publicPath : join(root, "index.html");
  }

  const extension = extname(filePath).toLowerCase();
  response.writeHead(200, {
    "Content-Type": mimeTypes[extension] ?? "application/octet-stream",
    "Cache-Control": extension === ".html" ? "no-cache" : "public, max-age=300",
  });
  createReadStream(filePath).pipe(response);
});

server.listen(port, () => {
  console.log(`Color War is running at http://localhost:${port}`);
  console.log("Press Ctrl+C to stop the server.");
});
