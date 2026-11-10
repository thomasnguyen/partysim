#!/usr/bin/env node
// Shoot 2-4 variants, have independent critics judge them, DECIDE, and log the decision.
// No human in the loop: the output is a pick, not a question.
//
//   node .kiro/skills/eye-candy/scripts/taste-sheet.mjs --topic hero-color \
//     --brief "which hero sells the before/after" --size 1440x900 --size 390x844 \
//     "A=http://localhost:5173/" "B=http://localhost:5173/@.design/variants/hero-color/b.css" \
//     "C=.design/variants/hero-color/c.html"
//
// A variant is LABEL=URL[@CSS]. URL is http(s), file://, or a local path. @CSS injects that
// stylesheet after load, so palette and layout variants need no code change.
//   --topic <slug>   required; output goes to .design/sheets/<slug>/
//   --brief <text>   what is being decided
//   --size WxH       repeatable (default 1440x900)
//   --select <css>   shoot one element      --click <testid>  click [data-testid=…] first
//   --wait <ms>      settle time (default 1200)
//   --critics <list> default fable,astra. Tie-break on a split is always sonnet.
//   --no-log         decide but do not write to .design/decisions.md
//
// Ruling: critics agree -> that pick. A failed critic is replaced by sonnet, so a pick has two voters. Split -> sonnet votes, majority wins. Three-way split ->
// fable, the design lead. One critic up -> its pick, marked single-critic. None up -> exit 3,
// and the calling agent decides by eye and logs that it did.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { callJson } from "./llm.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const argv = process.argv.slice(2);
const opts = { size: [] };
const variants = [];
const BOOL = new Set(["no-log"]);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith("--")) {
    const k = a.slice(2);
    if (BOOL.has(k)) { opts[k] = true; continue; }
    const v = argv[++i];
    k === "size" ? opts.size.push(v) : (opts[k] = v);
    continue;
  }
  const eq = a.indexOf("=");
  if (eq < 1) throw new Error(`variant must be LABEL=URL[@CSS]: ${a}`);
  const [url, css] = a.slice(eq + 1).split(/@(?=[^@]*\.css$)/);
  variants.push({ label: a.slice(0, eq), url, css });
}
if (variants.length < 2 || !opts.topic) {
  console.error("need --topic <slug> and at least two LABEL=URL variants (see the header)");
  process.exit(1);
}
const OUT = path.join(ROOT, ".design/sheets", opts.topic);
fs.mkdirSync(OUT, { recursive: true });
const SIZES = (opts.size.length ? opts.size : ["1440x900"]).map((s) => s.split("x").map(Number));
const WAIT = Number(opts.wait ?? 1200);
const ALIASES = { fable: "claude:claude-fable-5-1", astra: "codex:gpt-6-astra", sonnet: "claude:claude-sonnet-5-5" };
const spec = (c) => ALIASES[c.trim()] ?? c.trim();
const CRITICS = (opts.critics ?? "fable,astra").split(",").map(spec);
const LEAD = CRITICS[0];
const short = (s) => s.split(":").pop();
const read = (f) => { const p = path.join(ROOT, f); return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : ""; };
const toUrl = (u) => (/^(https?|file):/.test(u) ? u : pathToFileURL(path.resolve(ROOT, u)).href);

let browser;
try { browser = await chromium.launch({ channel: "chrome", headless: true }); }
catch { browser = await chromium.launch({ headless: true }); }

// Measured, not judged: things a critic can miss in a downscaled image.
const measure = () => {
  const out = [];
  const vw = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > vw + 1) out.push(`page scrolls sideways (${document.documentElement.scrollWidth}px wide in ${vw}px)`);
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || !el.textContent.trim()) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const clips = /hidden|clip/.test(cs.overflowX + cs.overflowY);
    if (own && clips && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) out.push(`clipped text: "${el.textContent.trim().slice(0, 40)}"`);
    if (own && parseFloat(cs.fontSize) < 11) out.push(`tiny text (${cs.fontSize}): "${el.textContent.trim().slice(0, 30)}"`);
    if (el.tagName === "IMG" && el.complete && !el.naturalWidth) out.push(`broken image: ${el.getAttribute("src")}`);
  }
  return [...new Set(out)].slice(0, 12);
};
const faults = {};
const shots = [];
for (const [w, h] of SIZES) {
  for (const v of variants) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: w < 600 ? 2 : 1 });
    await page.goto(toUrl(v.url), { waitUntil: "load" });
    if (v.css) await page.addStyleTag({ content: fs.readFileSync(path.resolve(ROOT, v.css), "utf8") });
    if (opts.click) await page.locator(`[data-testid="${opts.click}"]`).first().click();
    await page.waitForTimeout(WAIT);
    for (const x of await page.evaluate(measure)) (faults[v.label] ??= []).push(`${w}px: ${x}`);
    const file = path.join(OUT, `${v.label}-${w}x${h}.png`);
    await (opts.select ? page.locator(opts.select).first().screenshot({ path: file }) : page.screenshot({ path: file }));
    shots.push({ label: v.label, size: `${w}x${h}`, file });
    await page.close();
  }
}

const skill = fs.readFileSync(path.join(ROOT, ".kiro/skills/eye-candy/SKILL.md"), "utf8");
const bar = skill.slice(skill.indexOf("## What wins"), skill.indexOf("## The motion system"));
const system = `You are an independent design critic for a product that will be judged from a 3-minute demo video and a live link. You have strong, specific taste and no stake in any variant. You judge stills the way a viewer sees a 2-second video frame: what reads first, what feels alive, what looks expensive, what looks generic or AI-made.

The bar:
${bar}
PRODUCT:
${read("PRODUCT.md").slice(0, 3000) || "(no PRODUCT.md yet)"}

DESIGN DIRECTION:
${read("DESIGN.md").slice(0, 3000) || "(no DESIGN.md yet: you are helping choose it)"}`;
const order = shots.map((s, i) => `image ${i + 1}: variant ${s.label} at ${s.size}`).join("\n");
const measured = Object.keys(faults).length ? `Measured faults (from the DOM, trust these):\n${Object.entries(faults).map(([k, v]) => `${k}: ${v.join("; ")}`).join("\n")}\n\n` : "";
const user = `Deciding: ${opts.brief ?? "which variant to ship"}.\n\nThe images, in order:\n${order}\n\n${measured}Prefer the best concept that survives contact with the screen: a variant with broken layout on either size must earn its win over one that works. Critique every variant, rank them, pick one, and name the single best idea worth stealing from the others. Be blunt and concrete (what to change, where). Keep every string under 300 characters and use only single quotes inside strings. Return only JSON:\n{"pick":"<label>","ranking":["<label>",...],"variants":{"<label>":{"works":"…","fails":"…"}},"steal":"…","fix_before_ship":"…","one_line":"…"}`;
const ask = async (model) => {
  try {
    const r = await callJson(model, system, user, shots.map((s) => s.file));
    return { model, ...r.json };
  } catch (e) {
    return { model, error: String(e.message ?? e).replace(/sk-[A-Za-z0-9_-]+/g, "[key]").slice(0, 300) };
  }
};
const labels = new Set(variants.map((v) => v.label));
const isOk = (c) => !c.error && labels.has(c.pick);
const critics = await Promise.all(CRITICS.map(ask));
const check = (c) => { if (!c.error && !labels.has(c.pick)) c.error = `picked unknown variant ${c.pick}`; return c; };
critics.forEach(check);
// One voter is not a decision: a failed critic gets replaced.
if (CRITICS.length > 1 && critics.filter(isOk).length === 1 && !CRITICS.includes(ALIASES.sonnet)) critics.push({ ...check(await ask(ALIASES.sonnet)), substitute: true });

let ok = critics.filter(isOk);
let ruling = "none";
let pick = null;
if (ok.length === 1) { pick = ok[0].pick; ruling = "single-critic"; }
else if (ok.length > 1) {
  if (ok.every((c) => c.pick === ok[0].pick)) { pick = ok[0].pick; ruling = "agreed"; }
  else {
    if (!critics.some((c) => c.model === ALIASES.sonnet)) critics.push({ ...check(await ask(ALIASES.sonnet)), tiebreak: true });
    ok = critics.filter(isOk);
    const votes = {};
    for (const c of ok) votes[c.pick] = (votes[c.pick] ?? 0) + 1;
    const best = Object.entries(votes).sort((a, b) => b[1] - a[1]);
    if (best[0][1] > 1) { pick = best[0][0]; ruling = "majority"; }
    else { pick = (ok.find((c) => c.model === LEAD) ?? ok[0]).pick; ruling = "lead-call"; }
  }
}
const backers = ok.filter((c) => c.pick === pick);
const fix = backers.map((c) => c.fix_before_ship).filter(Boolean);
const steal = backers.map((c) => c.steal).filter(Boolean);
const pickFaults = faults[pick] ?? [];
const decision = { topic: opts.topic, brief: opts.brief ?? "", pick, ruling, measured_faults: faults, votes: ok.map((c) => ({ critic: short(c.model), pick: c.pick, tiebreak: !!c.tiebreak })), failed: critics.filter((c) => c.error).map((c) => ({ critic: short(c.model), error: c.error })), fix_before_ship: fix, steal, why: backers[0]?.one_line ?? "" };
fs.writeFileSync(path.join(OUT, "critics.json"), JSON.stringify(critics, null, 2));
fs.writeFileSync(path.join(OUT, "decision.json"), JSON.stringify(decision, null, 2));

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const rows = SIZES.map(([w, h]) => `<section><h2>${w}×${h}</h2><div class="row">${variants.map((v) => `<figure class="${pick === v.label ? "pick" : ""}"><figcaption><b>${esc(v.label)}</b>${pick === v.label ? " · shipped" : ""}</figcaption><img src="${esc(`${v.label}-${w}x${h}.png`)}"></figure>`).join("")}</div></section>`).join("");
const notes = `<p class="ruling">${pick ? `Shipped <b>${esc(pick)}</b> (${esc(ruling)})` : "No critic answered"}</p><div class="critics">${critics.map((c) => c.error ? `<section class="critic"><p>${esc(short(c.model))} failed: ${esc(c.error)}</p></section>` : `<section class="critic"><h2>${esc(short(c.model))}${c.tiebreak ? " (tie-break)" : ""}: ${esc(c.one_line)}</h2><p><b>Ranking:</b> ${esc((c.ranking ?? []).join(" › "))}</p><p><b>Steal:</b> ${esc(c.steal)}</p><p><b>Fix before ship:</b> ${esc(c.fix_before_ship)}</p><dl>${Object.entries(c.variants ?? {}).map(([k, v]) => `<dt>${esc(k)}</dt><dd>✓ ${esc(v.works)}<br>✗ ${esc(v.fails)}</dd>`).join("")}</dl></section>`).join("")}</div>`;
fs.writeFileSync(path.join(OUT, "sheet.html"), `<!doctype html><meta charset="utf-8"><title>${esc(opts.topic)}</title><style>
body{margin:0;padding:28px;background:#f4f4f1;font:15px/1.45 system-ui,sans-serif;color:#111}h1{font-size:28px;margin:0 0 12px}h2{font-size:13px;margin:20px 0 8px}.ruling{font-size:18px;font-weight:700;margin:0 0 8px}
.row{display:flex;gap:16px;align-items:flex-start;overflow-x:auto}figure{margin:0;flex:1 1 0;min-width:240px;background:#fff;border:2px solid #111;border-radius:12px;padding:10px}figure.pick{background:#c9ff3d}figcaption{margin-bottom:8px}figcaption b{font-size:20px}img{width:100%;display:block;border:1px solid #111;border-radius:6px}
.critics{display:flex;gap:16px;align-items:flex-start;margin-top:18px}.critic{flex:1 1 0;background:#fff;border:2px solid #111;border-radius:12px;padding:12px 16px}.critic h2{font-size:16px;margin:0 0 8px}dt{font-weight:700;margin-top:8px}dd{margin:2px 0 0}
</style><h1>${esc(opts.brief ?? opts.topic)}</h1>${notes}${rows}`);
const sheetPage = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await sheetPage.goto(pathToFileURL(path.join(OUT, "sheet.html")).href);
await sheetPage.screenshot({ path: path.join(OUT, "sheet.png"), fullPage: true });
await browser.close();

if (pick && !opts["no-log"]) {
  const date = new Date().toISOString().slice(0, 10);
  const line = `\n## ${date} · ${opts.topic}\n- **Shipped:** ${pick} (${ruling}: ${decision.votes.map((v) => `${v.critic}→${v.pick}`).join(", ")})\n- **Deciding:** ${opts.brief ?? ""}\n- **Why:** ${decision.why}\n- **Sheet:** .design/sheets/${opts.topic}/sheet.html\n`;
  fs.mkdirSync(path.join(ROOT, ".design"), { recursive: true });
  fs.appendFileSync(path.join(ROOT, ".design/decisions.md"), line);
}
console.log(`sheet: ${path.join(OUT, "sheet.html")}`);
for (const c of critics) console.log(c.error ? `${short(c.model)} failed: ${c.error}` : `${short(c.model)}${c.tiebreak ? " (tie-break)" : ""}: ${c.pick}. ${c.one_line}`);
console.log(pick ? `DECISION: ${pick} (${ruling})` : "DECISION: none, no critic answered. Decide by eye and log it.");
if (pickFaults.length) console.log(`MEASURED FAULTS IN PICK, must clear before shipping: ${pickFaults.join(" | ")}`);
if (fix.length) console.log(`FIX BEFORE SHIP: ${fix.join(" | ")}`);
process.exit(pick ? 0 : 3);
