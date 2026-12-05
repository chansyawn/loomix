import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "vite-plus/test";
import type { TestContext } from "vite-plus/test";
import { selectConfigSource } from "./config-source.ts";
import { profile } from "../profile.ts";

function fixture(t: TestContext): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "loomix-config-source-"));
  t.onTestFinished(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

test("config source selects the newest complete pair and verifies the data bundle", (t) => {
  const root = fixture(t);
  const versions = path.join(root, "Persistent/versions", profile.manifestId);
  const config = path.join(root, "Persistent/Temp", profile.manifestId, "GenerateAssets");
  fs.mkdirSync(versions, { recursive: true });
  fs.mkdirSync(config, { recursive: true });
  fs.writeFileSync(path.join(root, "config.ini"), `game_version=${profile.gameVersion}\n`);
  fs.writeFileSync(
    path.join(versions, "data_revision.json"),
    JSON.stringify({ revision: profile.dataRevision, branch: profile.branch }),
  );
  fs.writeFileSync(
    path.join(versions, "res_revision.json"),
    JSON.stringify({ revision: profile.resourceRevision }),
  );

  const rows: string[] = [];
  for (const name of ["ed.obb", "cs.obb"]) {
    const bytes = Buffer.from(name);
    fs.writeFileSync(path.join(config, name), bytes);
    rows.push(
      `GenerateAssets/${name},${crypto.createHash("md5").update(bytes).digest("hex")},${bytes.length}`,
    );
  }
  const bundles = ["AssetBundle/blocks/00/00000050.blk", "AssetBundle/blocks/00/00000051.blk"];
  for (const name of bundles) {
    const bundle = Buffer.from(name);
    const bundleFile = path.join(root, "Persistent", name);
    fs.mkdirSync(path.dirname(bundleFile), { recursive: true });
    fs.writeFileSync(bundleFile, bundle);
    rows.push(`${name},${crypto.createHash("md5").update(bundle).digest("hex")},${bundle.length}`);
  }
  fs.writeFileSync(
    path.join(versions, "data_versions.json"),
    `FilePath,md5,FileSize\n${rows.join("\n")}\n`,
  );

  const source = selectConfigSource(root, path.join(root, "config.ini"));
  assert.equal(source.relativeDirectory, `Persistent/Temp/${profile.manifestId}/GenerateAssets`);
  assert.ok(source.files.every((file) => file.matchesManifest));
  assert.deepEqual(
    source.dataBundles.map((bundle) => bundle.path),
    bundles.map((name) => `Persistent/${name}`),
  );
  const updated = Buffer.from("silent update");
  const updatedMd5 = crypto.createHash("md5").update(updated).digest("hex");
  fs.writeFileSync(
    path.join(versions, "silence_data_versions.json"),
    `FilePath,md5,FileSize\nGenerateAssets/cs.obb,${updatedMd5},${updated.length}\n${bundles[0]},${updatedMd5},${updated.length}\n`,
  );
  fs.writeFileSync(path.join(config, "cs.obb"), updated);
  fs.writeFileSync(path.join(root, "Persistent", bundles[0]!), updated);
  const silent = selectConfigSource(root, path.join(root, "config.ini"));
  assert.equal(silent.files.find((file) => file.path.endsWith("cs.obb"))?.md5, updatedMd5);
  assert.equal(silent.dataBundles[0]?.md5, updatedMd5);
  fs.unlinkSync(path.join(root, "Persistent", bundles[1]));
  assert.throws(() => selectConfigSource(root, path.join(root, "config.ini")), /00000051\.blk/);
});

test("config source refuses a snapshot that does not match the data manifest", (t) => {
  const root = fixture(t);
  const versions = path.join(root, "Persistent/versions", profile.manifestId);
  fs.mkdirSync(versions, { recursive: true });
  fs.writeFileSync(path.join(root, "config.ini"), `game_version=${profile.gameVersion}\n`);
  fs.writeFileSync(
    path.join(versions, "data_revision.json"),
    JSON.stringify({ revision: profile.dataRevision, branch: profile.branch }),
  );
  fs.writeFileSync(
    path.join(versions, "res_revision.json"),
    JSON.stringify({ revision: profile.resourceRevision }),
  );
  fs.writeFileSync(
    path.join(versions, "data_versions.json"),
    "FilePath,md5,FileSize\nGenerateAssets/ed.obb,0123456789abcdef0123456789abcdef,2\nGenerateAssets/cs.obb,0123456789abcdef0123456789abcdef,2\n",
  );
  assert.throws(
    () => selectConfigSource(root, path.join(root, "config.ini")),
    /No complete config pair/,
  );
});
