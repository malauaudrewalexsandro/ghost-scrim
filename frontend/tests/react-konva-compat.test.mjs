import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const require = createRequire(import.meta.url);
const frontendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(
  await readFile(resolve(frontendDirectory, "package.json"), "utf8"),
);

test("Utility Map uses React 19.2 with the matching react-konva runtime", () => {
  for (const dependency of ["react", "react-dom", "react-konva"]) {
    assert.match(
      packageJson.dependencies[dependency],
      /^19\.2\.\d+$/,
      `${dependency} must be pinned to the compatible 19.2 release line`,
    );
  }

  assert.match(require("react").version, /^19\.2\./);
  assert.match(require("react-dom").version, /^19\.2\./);
  assert.ok(require("react-konva").Stage, "react-konva Stage should load");
});