import { spawn } from "node:child_process";

let disposeRefresh;

function message(error) {
  return error instanceof Error ? error.message : String(error);
}

function run(command, args, timeoutMs = 30_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`plain timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr.trim() || `plain exited with code ${code}`));
    });
  });
}

function cleanSiteUrl(value) {
  const fallback = "https://inplain.app";
  try {
    const url = new URL(typeof value === "string" && value ? value : fallback);
    return `${url.protocol}//${url.host}`;
  } catch {
    return fallback;
  }
}

export default async function activate(orca) {
  async function settings() {
    try {
      const result = await orca.host.call("settings.get", {});
      return result?.settings ?? {};
    } catch {
      return {};
    }
  }

  async function plain(args, timeoutMs) {
    const current = await settings();
    return run(current.plainPath || "plain", ["--json", ...args], timeoutMs);
  }

  async function status() {
    try {
      await plain(["config"]);
      return { installed: true, error: null };
    } catch (error) {
      return { installed: false, error: message(error) };
    }
  }

  async function list() {
    try {
      const output = await plain(["ls", "--limit", "50"]);
      const parsed = JSON.parse(output);
      return { artifacts: Array.isArray(parsed.docs) ? parsed.docs : [], error: null };
    } catch (error) {
      return { artifacts: [], error: message(error) };
    }
  }

  async function share(input) {
    if (!input?.id || typeof input.id !== "string") throw new Error("Missing artifact id");
    const output = await plain(["share", "create", input.id], 60_000);
    const parsed = JSON.parse(output);
    if (!parsed?.url) throw new Error("Inplain did not return a share URL");
    return { url: parsed.url };
  }

  async function webUrl(input) {
    const current = await settings();
    const base = cleanSiteUrl(current.siteUrl);
    return { url: `${base}/app?docId=${encodeURIComponent(input.id)}` };
  }

  orca.panels.handle("inplain.status", status);
  orca.panels.handle("inplain.list", list);
  orca.panels.handle("inplain.share", share);
  orca.panels.handle("inplain.webUrl", webUrl);
  disposeRefresh = orca.commands.register("refreshArtifacts", async () => {
    orca.panels.post("inplain.changed", {});
  });
  orca.log("inplain: Orca plugin activated");
}

export async function deactivate() {
  disposeRefresh?.dispose?.();
  disposeRefresh = undefined;
}
