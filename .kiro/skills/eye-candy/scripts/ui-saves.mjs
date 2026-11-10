#!/usr/bin/env node
// Counts visible-file saves since the last look-pass. The Kiro save hook runs `tick`;
// the design lead runs `status` to see if a look-pass is due and `reset` after one.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const f = path.join(root, ".design/ui-saves");
const n = fs.existsSync(f) ? Number(fs.readFileSync(f, "utf8")) || 0 : 0;
const cmd = process.argv[2] ?? "status";
fs.mkdirSync(path.dirname(f), { recursive: true });
if (cmd === "tick") fs.writeFileSync(f, String(n + 1));
else if (cmd === "reset") fs.writeFileSync(f, "0");
else console.log(n >= 5 ? `${n} UI saves since the last look-pass: run one now.` : `${n} UI saves since the last look-pass: not due.`);
