// Simulate downloading the player build. Serve only this file on loopback,
// then close the server before playing the isolated copy.
import { createServer } from "node:http";
import { createReadStream, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

export async function downloadGame(page, file, dir) {
  const server = createServer((req, res) => {
    if (req.url === "/") {
      res.setHeader("Content-Type", "text/html");
      res.end('<a href="/game" download>Download</a>');
    } else if (req.url === "/game") {
      res.writeHead(200, {
        "Content-Type": "text/html",
        "Content-Length": statSync(file).size,
        "Content-Disposition": 'attachment; filename="Nightfall-Blades.html"',
      });
      createReadStream(file).pipe(res);
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(0, "127.0.0.1", ok);
  });
  try {
    await page.goto("http://127.0.0.1:" + server.address().port);
    const pending = page.waitForEvent("download");
    await page.getByRole("link").click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), basename(file));
    const path = join(dir, basename(file));
    await download.saveAs(path);
    const hash = (name) =>
      createHash("sha256").update(readFileSync(name)).digest("hex");
    const digest = hash(path);
    assert.equal(digest, hash(file));
    console.log(
      "Download verified",
      statSync(path).size,
      "bytes, SHA-256",
      digest,
    );
    return path;
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
