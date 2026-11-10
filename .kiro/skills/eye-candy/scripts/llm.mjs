// Model transports on the subscriptions: claude CLI and Codex CLI. No API keys.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

export function callClaude(model, system, user, images = []) {
  if (images.length) return callClaudeImages(model, system, user, images);
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.CLAUDECODE;
    delete env.CLAUDE_CODE_ENTRYPOINT;
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "design-critic-"));
    const p = spawn(
      "claude",
      [
        "-p",
        "--model", model,
        "--output-format", "json",
        "--tools", "",
        "--setting-sources", "",
        "--strict-mcp-config",
        "--disable-slash-commands",
        "--no-session-persistence",
        "--system-prompt", system,
      ],
      { cwd, env },
    );
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => {
      try {
        const j = JSON.parse(out);
        if (j.is_error) return reject(new Error(`claude ${model}: ${String(j.result).slice(0, 300)}`));
        resolve({ text: j.result, costUsd: j.total_cost_usd ?? null, servedModel: Object.keys(j.modelUsage ?? {}).join(",") });
      } catch {
        reject(new Error(`claude ${model} exit ${code}: ${(err || out).slice(0, 300)}`));
      }
    });
    p.stdin.end(user);
  });
}

// stream-json in so images can ride along
export function callClaudeImages(model, system, user, images) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.CLAUDECODE;
    delete env.CLAUDE_CODE_ENTRYPOINT;
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "design-critic-"));
    const content = [{ type: "text", text: user }];
    for (const img of images)
      content.push({ type: "image", source: { type: "base64", media_type: img.endsWith(".png") ? "image/png" : "image/jpeg", data: fs.readFileSync(img).toString("base64") } });
    const p = spawn(
      "claude",
      ["-p", "--model", model, "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--tools", "", "--setting-sources", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence", "--system-prompt", system],
      { cwd, env },
    );
    let out = "";
    let err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (code) => {
      const result = out.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).find((e) => e?.type === "result");
      if (!result || result.is_error) return reject(new Error(`claude ${model} (images) exit ${code}: ${(err || out).slice(0, 300)}`));
      resolve({ text: result.result, costUsd: result.total_cost_usd ?? null, servedModel: Object.keys(result.modelUsage ?? {}).join(",") });
    });
    p.stdin.end(JSON.stringify({ type: "user", message: { role: "user", content } }) + "\n");
  });
}

// OpenAI models on the ChatGPT subscription through the Codex CLI: no API key,
// no per-call bill. It runs as an agent, so it gets an empty read-only folder and
// is told to answer from the prompt and images only. No system-prompt flag, so
// the system text leads the prompt.
export function callCodex(model, system, user, images = []) {
  return new Promise((resolve, reject) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "codex-call-"));
    const out = path.join(dir, "last-message.txt");
    const args = ["exec", "-m", model, "--sandbox", "read-only", "--skip-git-repo-check", "--ephemeral", "--ignore-user-config",
      "-c", `model_reasoning_effort=${process.env.CODEX_EFFORT ?? "medium"}`, "-C", dir, "-o", out, "-"];
    for (const img of images) args.push("-i", path.resolve(img));
    const child = spawn("codex", args, { stdio: ["pipe", "pipe", "pipe"] });
    let log = "";
    child.stdout.on("data", (d) => (log += d));
    child.stderr.on("data", (d) => (log += d));
    child.on("error", reject);
    child.on("close", (code) => {
      const text = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
      fs.rmSync(dir, { recursive: true, force: true });
      if (code !== 0 || !text) return reject(new Error(`codex ${model} exit ${code}: ${log.slice(-300)}`));
      resolve({ text, costUsd: null, servedModel: model });
    });
    child.stdin.end(`${system}\n\nDo not run commands or read files. Answer only from this message${images.length ? " and the attached images" : ""}.\n\n${user}`);
  });
}

export function call(modelSpec, system, user, images = []) {
  const [kind, ...rest] = modelSpec.split(":");
  const model = rest.join(":");
  if (kind === "claude") return callClaude(model, system, user, images);
  if (kind === "codex") return callCodex(model, system, user, images);
  throw new Error(`unknown model spec ${modelSpec}`);
}

export function parseJson(text) {
  const s = text.indexOf("{");
  const e = text.lastIndexOf("}");
  if (s < 0 || e < 0) throw new Error(`no JSON in response: ${text.slice(0, 200)}`);
  return JSON.parse(text.slice(s, e + 1));
}


// Call + parse, with one retry when the model returns broken JSON.
export async function callJson(modelSpec, system, user, images = [], tries = 2) {
  let last;
  for (let i = 0; i < tries; i++) {
    const r = await call(modelSpec, system, user, images);
    try {
      return { ...r, json: parseJson(r.text) };
    } catch (e) {
      last = e;
      // Critics quote copy and break their own JSON. Have the same model repair it, no images needed.
      try {
        const fixed = await call(modelSpec, "Repair this into valid JSON with the same content. Return only the JSON.", r.text);
        return { ...r, json: parseJson(fixed.text) };
      } catch (e2) {
        last = e2;
      }
    }
  }
  throw last;
}
