import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { UserError } from "./pipeline.mjs";

const exec = promisify(execFile);
const checkout = fileURLToPath(new URL("../", import.meta.url));

export async function updateCheckout(cwd = checkout, signal) {
  const git = async (...args) => (await exec("git", args, {
    cwd, signal, timeout: 45_000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  })).stdout.trim();
  let branch, upstream;
  try {
    branch = await git("symbolic-ref", "--short", "HEAD");
    upstream = await git("rev-parse", "--abbrev-ref", "@{upstream}");
  } catch {
    throw new UserError("Updating needs a Git checkout on a branch with a configured upstream.");
  }
  try {
    await git("fetch", "--quiet");
  } catch {
    throw new UserError("Git could not fetch the update. Check the connection and the checkout’s remote access.");
  }
  if (await git("symbolic-ref", "--short", "HEAD") !== branch) throw new UserError("The checkout changed branches. Try again.");
  const revision = await git("rev-parse", "--verify", upstream + "^{commit}");
  if (await git("rev-parse", "HEAD") !== revision) {
    if (await git("status", "--porcelain")) throw new UserError("The checkout has local changes. Commit or stash them before updating.");
    try {
      await git("merge-base", "--is-ancestor", "HEAD", revision);
      await git("merge", "--ff-only", "--no-autostash", "--no-overwrite-ignore", revision);
    } catch {
      throw new UserError("Git could not fast-forward the checkout. Reconcile your local branch and try again.");
    }
  }
  return { revision: revision.slice(0, 8) };
}
