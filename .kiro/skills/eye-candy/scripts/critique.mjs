#!/usr/bin/env node
// Ask one independent critic about screenshots. Prints the critic's text.
//   node .kiro/skills/eye-candy/scripts/critique.mjs --critic astra|fable|opus|sonnet --brief "<what to judge>" shot1.png shot2.png ...
// Runs on the subscriptions (claude CLI, codex CLI) through llm.mjs; no API keys.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { call } from "./llm.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const argv = process.argv.slice(2);
const opts = {};
const images = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith("--")) opts[a.slice(2)] = argv[++i];
  else images.push(path.resolve(a));
}
const ALIASES = { fable: "claude:claude-fable-5-1", opus: "claude:claude-opus-5-5", sonnet: "claude:claude-sonnet-5-5", astra: "codex:gpt-6-astra" };
const model = ALIASES[opts.critic ?? "astra"] ?? opts.critic;
const read = (f) => { const p = path.join(ROOT, f); return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : ""; };
const system = [
  "You are an independent design critic for a hackathon product judged on a demo video and a live link. Judge what a viewer sees in a 2-second frame: what reads first, what looks alive, what looks generic or AI-made, what would make someone remember it. Be specific and blunt. Name concrete fixes (a size, a colour, a motion) over adjectives. Never ask questions.",
  "The product's binding design system:\n" + read("DESIGN.md"),
  "The taste bar:\n" + read(".kiro/skills/eye-candy/SKILL.md"),
].join("\n\n");
const user = `${opts.brief ?? "Critique these screenshots."}\n\nImages are attached in order: ${images.map((p, i) => `${i + 1}. ${path.basename(p)}`).join(", ")}.\n\nAnswer with: (1) first read, (2) what works, (3) faults ranked by how much a viewer would notice, each with a concrete fix, (4) one idea that would add wow, (5) a 1–10 score for camera-readiness.`;
const r = await call(model, system, user, images);
process.stdout.write(r.text.trim() + "\n");
