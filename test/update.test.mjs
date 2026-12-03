import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { updateCheckout } from "../native/update.mjs";

test("updates a tracking checkout to a pushed commit and preserves local edits", async t => {
  const dir = await mkdtemp(join(tmpdir(), "video2md-update-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const remote = join(dir, "upstream");
  const install = join(dir, "installed");
  const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.org",
    "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  git(dir, "init", "-b", "main", remote);
  const file = "manifest.json";
  await writeFile(join(remote, file), "first");
  git(remote, "add", file);
  git(remote, "commit", "-m", "first");
  git(dir, "clone", remote, install);
  await writeFile(join(remote, file), "second");
  git(remote, "commit", "-am", "second");
  await writeFile(join(install, file), "work in progress");
  await assert.rejects(updateCheckout(install), /local changes/);
  assert.equal(await readFile(join(install, file), "utf8"), "work in progress");
  git(install, "restore", file);
  const result = await updateCheckout(install);
  assert.equal(result.revision, git(remote, "rev-parse", "HEAD").slice(0, 8));
  assert.equal(await readFile(join(install, file), "utf8"), "second");
  assert.deepEqual(await updateCheckout(install), result);
});
