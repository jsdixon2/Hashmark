// Deploy build (owner 2026-12-18, option 1 "protect the code"): writes the copy of index.html that is published, with
// comments and extra whitespace removed. The source in the repo is unchanged. Safe by construction:
//  - JavaScript: terser with compress OFF (no rewriting of logic) and mangle limited to local names (top-level names such
//    as hmProj, exploits, PL, S, render stay, because other code, the IG jobs and QA scripts call them by name).
//  - CSS in <style> blocks: csso with restructure OFF (comments and whitespace only).
//  - HTML comments outside scripts are dropped; inline JSON or non-JS script types are copied as is.
// Fails (exit 1) when a script block does not parse, when a block's top-level names differ after the build, or when the
// build marker / boot marker counts change, so a bad build never reaches cf-deploy's upload step.
// Usage: node scripts/build_dist.mjs index.html dist/index.html   (needs terser@5, csso@5 and acorn@8 installed)
import fs from "fs";
import {minify} from "terser";
import {minify as cssMin} from "csso";
import {parse} from "acorn";
const [IN, OUT] = process.argv.slice(2);
const src = fs.readFileSync(IN, "utf8");
const parts = src.split(/(<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>)/i);
const topNames = code => {                                   // names declared at the top level of a script block (acorn AST)
  const out = new Set();
  for (const n of parse(code, {ecmaVersion: "latest", sourceType: "script"}).body) {
    if (n.type === "FunctionDeclaration" || n.type === "ClassDeclaration") out.add(n.id.name);
    else if (n.type === "VariableDeclaration") for (const d of n.declarations) if (d.id.type === "Identifier") out.add(d.id.name);
  }
  return out;
};
let js = 0, css = 0, before = 0, after = 0;
for (let i = 0; i < parts.length; i++) {
  const p = parts[i];
  if (/^<script\b/i.test(p)) {
    const open = p.match(/^<script\b[^>]*>/i)[0], body = p.slice(open.length, -9);
    if (/\bsrc=|type=["'](?!text\/javascript|module)/i.test(open) || !body.trim()) continue;
    const r = await minify(body, {compress: false, mangle: {toplevel: false}, format: {comments: false, ascii_only: false}, ecma: 2020});
    if (!r.code) throw new Error("script block " + i + " produced no code");
    const a = topNames(body), b = topNames(r.code);
    const lost = [...a].filter(n => !b.has(n)), added = [...b].filter(n => !a.has(n));
    if (lost.length || added.length) throw new Error("top-level names changed in block " + i + ": lost " + lost.slice(0, 10).join(", ") + " added " + added.slice(0, 10).join(", "));
    before += body.length; after += r.code.length; js++;
    parts[i] = open + r.code + "</script>";
  } else if (/^<style\b/i.test(p)) {
    const open = p.match(/^<style\b[^>]*>/i)[0], body = p.slice(open.length, -8);
    const r = cssMin(body, {restructure: false, comments: false}).css;
    before += body.length; after += r.length; css++; parts[i] = open + r + "</style>";
  } else {
    parts[i] = p.replace(/<!--(?!\[if)[\s\S]*?-->/g, "").replace(/\n\s*\n+/g, "\n");
  }
}
const out = parts.join("");
const count = (s, x) => s.split(x).length - 1;
if (count(src, "__HM_BUILD__") !== count(out, "__HM_BUILD__")) throw new Error("__HM_BUILD__ marker count changed");
if (!/function boot\(\)\{/.test(out.replace(/function boot\(\)\s*\{/, "function boot(){"))) throw new Error("boot() missing");
fs.writeFileSync(OUT, out);
console.log(`build_dist: ${js} script + ${css} style blocks, ${(src.length / 1024).toFixed(0)} KB -> ${(out.length / 1024).toFixed(0)} KB; code ${(before / 1024).toFixed(0)} -> ${(after / 1024).toFixed(0)} KB`);
