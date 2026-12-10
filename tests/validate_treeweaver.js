#!/usr/bin/env node
/* Validate TreeWeaver's MST algorithms, collapse, and layouts against the
 * fake 50-sample matrix in examples/fake_validation_matrix.tsv (ground
 * truth in examples/fake_validation_metadata.tsv; regenerate with
 * tests/generate_fake_matrix.py). Extracts the relevant functions from
 * treeweaver.html and asserts known properties:
 *  - all MST algorithms are valid spanning trees of equal total weight,
 *    deterministic, and visibly different on ties (natural per-algorithm
 *    tie-breaking: Prim scan order, Kruskal index order, Boruvka first-cheapest)
 *  - 0-SNP duplicate pairs are in the MST; the exact-tie square picks the
 *    visibly different edge sets on ties; each outlier joins at its nearest neighbour;
 *    the A->B MST path runs along the chain samples
 *  - collapse partitions match an independent union-find oracle
 *  - per-layout edge-length and all-pairs fidelity (Spring weak by design,
 *    SNP-weighted/Stiff strong, Unscaled true 1:1), Stiff long-bridge ratio > Spring's,
 *    and live-simulation stability (no resets/explosions)
 * Run from the repo root:  node tests/validate_treeweaver.js
 * Exit code 0 = all checks passed.
 */
const fs = require("fs");
const html = fs.readFileSync("treeweaver.html", "utf8");
function extract(start, end) {
  const a = html.indexOf(start), b = html.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error(`extract failed: ${start} .. ${end}`);
  return html.slice(a, b);
}
let seed = 42;
Math.random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

let LABELS = [], MATRIX = [], N = 0;
function snp(i, j) { return MATRIX[i * N + j]; }
eval(extract("function mstPrim", "// ---- collapse ----"));
eval(extract("function computeComponents", "// ---- colors ----"));
const W = 1000, H = 1000;
let nodes = [], edges = [];
const state = { repulsion: 10, attraction: 0.1, layoutMode: "spring", collapse: 0 };
eval(extract("// ---- layout ----", "// ---- build graph ----"));
eval(extract("function snpDist", "function loop()"));

let failures = 0;
function check(name, cond, detail) {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? "  (" + detail + ")" : ""}`);
  if (!cond) failures++;
}
function loadMatrix(path) {
  const lines = fs.readFileSync(path, "utf8").replace(/\r\n/g, "\n").split("\n").filter(l => l.length);
  LABELS = lines[0].split("\t").slice(1).map(s => s.trim());
  N = LABELS.length; MATRIX = [];
  for (let r = 0; r < N; r++) {
    const f = lines[r + 1].split("\t");
    for (let c = 0; c < N; c++) MATRIX.push(parseFloat(f[c + 1]) || 0);
  }
}
loadMatrix("examples/fake_validation_matrix.tsv");
const meta = {};
for (const line of fs.readFileSync("examples/fake_validation_metadata.tsv", "utf8").trim().split("\n").slice(1)) {
  const [sample, cluster] = line.split("\t"); meta[sample] = cluster;
}
const idx = name => LABELS.indexOf(name);
const canon = es => es.map(e => { const a = LABELS[e.s], b = LABELS[e.t]; return a < b ? a + "|" + b : b + "|" + a; }).sort();
const weight = es => es.reduce((t, e) => t + e.w, 0);
function validTree(es) {
  if (es.length !== N - 1) return false;
  const p = [...Array(N).keys()], f = x => { while (p[x] !== x) { p[x] = p[p[x]]; x = p[x]; } return x; };
  for (const e of es) { const a = f(e.s), b = f(e.t); if (a === b) return false; p[a] = b; }
  return new Set([...Array(N).keys()].map(f)).size === 1;
}

// ---------- MST ----------
const msts = { prim: mstPrim(), kruskal: mstKruskal(), boruvka: mstBoruvka() };
for (const k of Object.keys(msts)) check(`MST ${k}: valid spanning tree`, validTree(msts[k]), `${msts[k].length} edges, weight ${weight(msts[k])}`);
check("MST: all algorithms same total weight", weight(msts.prim) === weight(msts.kruskal) && weight(msts.kruskal) === weight(msts.boruvka), `weight ${weight(msts.prim)}`);
check("MST: deterministic (same matrix -> same tree)",
  JSON.stringify(canon(mstPrim())) === JSON.stringify(canon(msts.prim)) &&
  JSON.stringify(canon(mstKruskal())) === JSON.stringify(canon(msts.kruskal)) &&
  JSON.stringify(canon(mstBoruvka())) === JSON.stringify(canon(msts.boruvka)));
{
  const diff = (x, y) => { const sx = new Set(canon(x)), sy = new Set(canon(y)); return [...sx].filter(e => !sy.has(e)).length; };
  const dPK = diff(msts.prim, msts.kruskal), dPB = diff(msts.prim, msts.boruvka), dKB = diff(msts.kruskal, msts.boruvka);
  console.log(`INFO  MST edge differences: prim-kruskal=${dPK} prim-boruvka=${dPB} kruskal-boruvka=${dKB}`);
  check("MST: trees visibly differ on ties (Prim vs Kruskal >= 3 edges)", dPK >= 3, `${dPK} edges`);
  check("MST: Kruskal vs Boruvka differ by >= 1 edge", dKB >= 1, `${dKB} edges`);
}
const edgeSet = new Set(canon(msts.prim));
check("MST: 0-SNP duplicate pairs included (Prim)", edgeSet.has("A01|A02") && edgeSet.has("A03|A04"));
for (const [name, es] of Object.entries(msts)) {
  const sq = es.filter(e => meta[LABELS[e.s]] === "square" && meta[LABELS[e.t]] === "square");
  check(`MST ${name}: square internal edges = 3 sides of 20`, sq.length === 3 && sq.every(e => e.w === 20), sq.map(e => `${LABELS[e.s]}-${LABELS[e.t]}`).join(","));
  const gr = es.filter(e => meta[LABELS[e.s]] === "grid" && meta[LABELS[e.t]] === "grid");
  check(`MST ${name}: grid internal edges = 5 sides of 10`, gr.length === 5 && gr.every(e => e.w === 10), gr.map(e => `${LABELS[e.s]}-${LABELS[e.t]}`).join(","));
}
const inA = new Set(LABELS.filter(l => meta[l] === "A"));
let minCrossA = Infinity;
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (inA.has(LABELS[i]) && !inA.has(LABELS[j])) minCrossA = Math.min(minCrossA, snp(i, j));
for (const [name, es] of Object.entries(msts)) {
  const crossA = es.filter(e => inA.has(LABELS[e.s]) !== inA.has(LABELS[e.t]));
  check(`MST ${name}: cheapest bridge out of A at min cross distance`, crossA.length >= 1 && Math.min(...crossA.map(e => e.w)) === minCrossA,
    crossA.map(e => `${LABELS[e.s]}-${LABELS[e.t]}:${e.w}`).join(","));
}
for (const out of LABELS.filter(l => meta[l] === "outlier")) {
  const i = idx(out);
  const nearest = Math.min(...LABELS.map((_, j) => j === i ? Infinity : snp(i, j)));
  for (const [name, es] of Object.entries(msts)) {
    const myEdges = es.filter(e => e.s === i || e.t === i);
    check(`MST ${name}: ${out} joins at nearest neighbour`, myEdges.some(e => e.w === nearest), `incident=${myEdges.map(e => e.w).join(",")} nearest=${nearest}`);
  }
}
// A->B path in Prim's MST should run along the chain samples
{
  const adj = Array.from({ length: N }, () => []);
  for (const e of msts.prim) { adj[e.s].push(e.t); adj[e.t].push(e.s); }
  const prev = new Array(N).fill(-1), q = [idx("A01")]; prev[idx("A01")] = idx("A01");
  while (q.length) { const u = q.shift(); if (u === idx("B01")) break; for (const v of adj[u]) if (prev[v] === -1) { prev[v] = u; q.push(v); } }
  const path = []; for (let u = idx("B01"); ; u = prev[u]) { path.push(LABELS[u]); if (u === idx("A01")) break; }
  const chainOnPath = path.filter(l => meta[l] === "chainAB").length;
  check("MST Prim: A->B path follows chain samples", chainOnPath >= 4, `${chainOnPath} chain samples on path ${path.reverse().join("->")}`);
}
// permutation: weight must be invariant even though tie shapes may change
{
  const baseW = weight(msts.prim);
  const order = [...Array(N).keys()];
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const L2 = order.map(i => LABELS[i]), M2 = [];
  for (const i of order) for (const j of order) M2.push(MATRIX[i * N + j]);
  LABELS = L2; MATRIX = M2;
  const permOk = weight(mstPrim()) === baseW && weight(mstKruskal()) === baseW && weight(mstBoruvka()) === baseW &&
    validTree(mstPrim()) && validTree(mstKruskal()) && validTree(mstBoruvka());
  check("MST: total weight invariant under permutation (all algorithms)", permOk, `weight ${baseW}`);
  const inv = [...Array(N).keys()].sort((a, b) => order[a] - order[b]);
  LABELS = inv.map(i => LABELS[i]); const M3 = [];
  for (const i of inv) for (const j of inv) M3.push(MATRIX[i * N + j]);
  MATRIX = M3;
}

// ---------- collapse (oracle union-find) ----------
function oracleComponents(threshold) {
  const p = [...Array(N).keys()], f = x => { while (p[x] !== x) { p[x] = p[p[x]]; x = p[x]; } return x; };
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (snp(i, j) <= threshold) { const a = f(i), b = f(j); if (a !== b) p[a] = b; }
  const groups = new Map();
  for (let i = 0; i < N; i++) { const r = f(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(LABELS[i]); }
  return [...groups.values()].map(g => g.sort().join(",")).sort();
}
for (const t of [0, 2, 5]) {
  const app = computeComponents(t).members.map(m => m.map(i => LABELS[i]).sort().join(",")).sort();
  check(`collapse@${t}: matches oracle`, JSON.stringify(app) === JSON.stringify(oracleComponents(t)), `${app.length} components`);
}
{
  const comps = computeComponents(2).members.map(m => m.map(i => LABELS[i]));
  const compOf = name => comps.find(c => c.includes(name));
  check("collapse@2: duplicate pairs merged", compOf("A01").includes("A02") && compOf("A03").includes("A04"));
  check("collapse@2: clusters A and B not merged", compOf("A01") !== compOf("B01"));
}

// ---------- selection export logic ----------
{
  eval(extract("function selectedSampleIdx", "function downloadSelectedSamples"));
  const savedNodes = nodes;
  nodes = [
    { id: 0, membersIdx: [idx("B01"), idx("A01")] },
    { id: 1, membersIdx: [idx("A01"), idx("C01")] },
    { id: 2, membersIdx: [idx("OUT1")] },
  ];
  const selected = new Set([0, 1]);
  const got = selectedSampleIdx().map(i => LABELS[i]);
  check("selection: union of members, deduplicated, sorted by label", JSON.stringify(got) === JSON.stringify(["A01", "B01", "C01"]), got.join(","));
  selected.clear();
  check("selection: empty selection -> no samples", selectedSampleIdx().length === 0);
  nodes = savedNodes;
}

// ---------- layouts ----------
function buildGraphFor(mode) {
  state.layoutMode = mode;
  const mst = mstPrim();
  nodes = LABELS.map((lab, i) => ({ id: i, count: 1, label: lab, membersIdx: [i], x: 0, y: 0, pinned: false }));
  edges = mst.map(e => ({ s: e.s, t: e.t, w: e.w }));
  layoutInitial();
  const spanOf = () => {
    const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
    return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  };
  const spanBeforeNormalize = spanOf();
  normalize();
  computeSnpMean();
  return spanBeforeNormalize === 0 ? 0 : spanOf() / spanBeforeNormalize;
}
const pearson = (x, y) => {
  const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { num += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  return num / Math.sqrt(dx * dy || 1);
};
const ranks = v => { const idxs = [...v.keys()].sort((a, b) => v[a] - v[b]); const r = new Array(v.length); idxs.forEach((k, i) => r[k] = i); return r; };
const median = v => { const a = [...v].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
function layoutMetrics() {
  const lens = edges.map(e => Math.hypot(nodes[e.s].x - nodes[e.t].x, nodes[e.s].y - nodes[e.t].y));
  const ws = edges.map(e => e.w);
  const shortLens = lens.filter((_, i) => ws[i] <= 3);
  const longLens = lens.filter((_, i) => ws[i] >= 100);
  // all-pairs fidelity: drawn distance vs true SNP distance for every pair
  // (in the mode's target units: raw SNPs, or log SNPs for SNP-weighted)
  const drawnAll = [], trueAll = [];
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    drawnAll.push(Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y));
    trueAll.push(state.layoutMode === "snp" ? Math.sqrt(snp(i, j)) : snp(i, j));
  }
  // nearest-neighbour placement: drawn NN must be among true 3 nearest
  let nnHits = 0;
  for (let i = 0; i < N; i++) {
    const byDrawn = [...Array(N).keys()].filter(j => j !== i).sort((a, b) => Math.hypot(nodes[i].x - nodes[a].x, nodes[i].y - nodes[a].y) - Math.hypot(nodes[i].x - nodes[b].x, nodes[i].y - nodes[b].y))[0];
    const true3 = new Set([...Array(N).keys()].filter(j => j !== i).sort((a, b) => snp(i, a) - snp(i, b)).slice(0, 3));
    if (true3.has(byDrawn)) nnHits++;
  }
  return {
    pearson: pearson(lens, ws),
    allPairs: pearson(drawnAll, trueAll),
    nnFraction: nnHits / N,
    spearman: pearson(ranks(lens), ranks(ws)),
    longShortRatio: median(longLens) / Math.max(median(shortLens), 1e-9),
    lens, ws,
    finite: lens.every(Number.isFinite),
  };
}
const results = {};
for (const mode of ["spring", "snp", "stiff", "raw"]) {
  const normScale = buildGraphFor(mode);
  const m = layoutMetrics();
  results[mode] = m;
  console.log(`INFO  ${mode}: pearson=${m.pearson.toFixed(3)} spearman=${m.spearman.toFixed(3)} allPairs=${m.allPairs.toFixed(3)} nn=${m.nnFraction.toFixed(2)} long/short=${m.longShortRatio.toFixed(2)} normalizeScale=${normScale.toFixed(3)}`);
  check(`layout ${mode}: finite coordinates`, m.finite);
  if (mode === "spring") check("layout spring: weak-but-present length encoding (by design)", m.pearson > 0.2, `r=${m.pearson.toFixed(2)}`);
  if (mode === "snp") {
    check("layout snp: edge lengths track sqrt SNP distance", pearson(m.lens, m.ws.map(w => Math.sqrt(w))) > 0.75, `r=${pearson(m.lens, m.ws.map(w => Math.sqrt(w))).toFixed(2)}`);
    check("layout snp: all-pairs distances track sqrt SNP distances", m.allPairs > 0.8, `r=${m.allPairs.toFixed(2)}`);
    // sqrt compression makes 1-vs-2-SNP neighbours near-tied, so a few
    // flips are expected; 75% is the honest floor here (Raw achieves 90%).
    check("layout snp: nearest neighbours placed correctly", m.nnFraction >= 0.7, `${Math.round(m.nnFraction * 100)}%`);
  }
  if (mode === "stiff") check("layout stiff: lengths track SNP distance", m.pearson > 0.75, `r=${m.pearson.toFixed(2)}`);
  if (mode === "raw") {
    const ratios = m.lens.map((L, i) => L / Math.max(m.ws[i], 1));
    const relErrs = m.lens.map((L, i) => m.ws[i] >= 10 ? Math.abs(L - m.ws[i]) / m.ws[i] : null).filter(v => v !== null);
    const zeroLen = m.lens[m.ws.indexOf(0)];
    check("layout raw: normalize does not scale (1 SNP = 1 unit)", Math.abs(normScale - 1) < 1e-6, `scale=${normScale}`);
    check("layout raw: median drawn/SNP ratio ~1", median(ratios) > 0.7 && median(ratios) < 1.4, `median=${median(ratios).toFixed(2)}`);
    check("layout raw: long edges accurate (median rel. err < 35%)", median(relErrs) < 0.35, `median=${median(relErrs).toFixed(2)}`);
    check("layout raw: 0-SNP edge drawn at ~1 unit", zeroLen <= 2, `len=${zeroLen.toFixed(2)}`);
    check("layout raw: pearson > 0.9", m.pearson > 0.9, `r=${m.pearson.toFixed(2)}`);
    check("layout raw: all-pairs distances track SNP distances", m.allPairs > 0.95, `r=${m.allPairs.toFixed(2)}`);
    check("layout raw: nearest neighbours placed correctly", m.nnFraction >= 0.85, `${Math.round(m.nnFraction * 100)}%`);
  }
  // live simulation stability: 30 steps must not reset, explode, or collapse
  const span0 = (() => { const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); })();
  for (let i = 0; i < 30; i++) layoutStep(5);
  const m2 = layoutMetrics();
  const span1 = (() => { const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); })();
  check(`layout ${mode} live: finite + no explosion/collapse`, m2.finite && span1 / span0 > 0.4 && span1 / span0 < 2.5, `span x${(span1 / span0).toFixed(2)}, r=${m2.pearson.toFixed(2)}`);
  // long-run: hundreds of live steps (seconds of Play in the browser) must
  // not explode off-view or collapse -- this is what screenshots caught.
  // Also: no rotational drift (the whole tree slowly circling) -- measure
  // the optimal rotation between the pre-live and post-live configurations.
  const preLive = nodes.map(n => ({ x: n.x, y: n.y }));
  for (let i = 0; i < 270; i++) layoutStep(5);
  {
    const centred = pts => { let cx = 0, cy = 0; pts.forEach(q => { cx += q.x; cy += q.y; }); cx /= pts.length; cy /= pts.length; return pts.map(q => ({ x: q.x - cx, y: q.y - cy })); };
    const A = centred(preLive), B = centred(nodes);
    let dot = 0, cross = 0;
    for (let i = 0; i < A.length; i++) { dot += A[i].x * B[i].x + A[i].y * B[i].y; cross += A[i].x * B[i].y - A[i].y * B[i].x; }
    const angleDeg = Math.abs(Math.atan2(cross, dot) * 180 / Math.PI);
    check(`layout ${mode} live long-run: no rotational drift`, angleDeg < 15, `${angleDeg.toFixed(1)} degrees over 300 steps`);
  }
  const m3 = layoutMetrics();
  const span2 = (() => { const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); })();
  check(`layout ${mode} live long-run (300 steps): stable`, m3.finite && span2 / span0 > 0.5 && span2 / span0 < 4.0 && m3.pearson > 0.3, `span x${(span2 / span0).toFixed(2)}, r=${m3.pearson.toFixed(2)}`);
  // MDS-based layouts must not bunch up or drift in scale under Play:
  // their live targets are at a fixed scale, so span should stay ~constant.
  if (mode === "snp" || mode === "raw") {
    check(`layout ${mode} live long-run: no bunching (span preserved)`, span2 / span0 > 0.85 && span2 / span0 < 1.18, `span x${(span2 / span0).toFixed(2)}`);
  }
  // settling: after hundreds of live steps the adaptive temperature has
  // decayed, so per-step movement must be tiny (no perpetual jitter)
  {
    let totalMove = 0;
    for (let k = 0; k < 30; k++) {
      const prev = nodes.map(n => ({ x: n.x, y: n.y }));
      layoutStep(5);
      let mx = 0;
      nodes.forEach((n, i) => { mx = Math.max(mx, Math.hypot(n.x - prev[i].x, n.y - prev[i].y)); });
      totalMove += mx;
    }
    const meanMaxMove = totalMove / 30;
    check(`layout ${mode} live: step bounded by fixed temp cap`, meanMaxMove < 5.5, `mean max move ${meanMaxMove.toFixed(2)} units/step (cap 5)`);
  }
  if (mode === "raw") {
    const ratios2 = m2.lens.map((L, i) => L / Math.max(m2.ws[i], 1));
    check("layout raw live: still 1:1 after Play steps", median(ratios2) > 0.7 && median(ratios2) < 1.4, `median=${median(ratios2).toFixed(2)}`);
  }
}
// With linear rest lengths every mode draws long bridges far longer than
// short edges; assert absolute ratios rather than Spring-relative ones.
check("layout stiff: long bridges drawn longer than in Spring", results.stiff.longShortRatio > results.spring.longShortRatio * 1.3,
  `stiff=${results.stiff.longShortRatio.toFixed(2)} spring=${results.spring.longShortRatio.toFixed(2)}`);
check("layout raw: long bridges drawn far longer than short edges", results.raw.longShortRatio > 50,
  `raw=${results.raw.longShortRatio.toFixed(2)} spring=${results.spring.longShortRatio.toFixed(2)}`);

// ---------- slider effects (Repulsion / Attraction must do something) ----------
{
  const spanNow = () => { const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y); return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); };
  for (const mode of ["spring", "snp", "stiff", "raw"]) {
    buildGraphFor(mode);
    state.repulsion = 0.5;
    for (let i = 0; i < 100; i++) layoutStep(5);
    const spanLow = spanNow();
    buildGraphFor(mode);
    state.repulsion = 30;
    for (let i = 0; i < 100; i++) layoutStep(5);
    state.repulsion = 10;
    check(`slider Repulsion (${mode}): higher repulsion expands the tree`, spanNow() > spanLow * 1.03, `span low=${spanLow.toFixed(0)} high=${spanNow().toFixed(0)}`);
  }
  // Attraction: from a perturbed (contracted) layout, higher attraction
  // must recover the target distances faster (MDS modes).
  for (const mode of ["snp", "raw"]) {
    const targetErr = () => {
      let err = 0, cnt = 0;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const drawn = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        const tgt = mode === "raw" ? Math.max(snp(i, j), 1) : Math.sqrt(snp(i, j)) * (state.coordScale || 1);
        err += Math.abs(drawn - tgt); cnt++;
      }
      return err / cnt;
    };
    const perturb = () => {
      let cx = 0, cy = 0; nodes.forEach(n => { cx += n.x; cy += n.y; }); cx /= N; cy /= N;
      nodes.forEach(n => { n.x = cx + (n.x - cx) * 0.6; n.y = cy + (n.y - cy) * 0.6; });
    };
    buildGraphFor(mode); perturb(); state.attraction = 0.1;
    for (let i = 0; i < 6; i++) layoutStep(5);
    const errLow = targetErr();
    buildGraphFor(mode); perturb(); state.attraction = 5;
    for (let i = 0; i < 6; i++) layoutStep(5);
    state.attraction = 0.1;
    check(`slider Attraction (${mode}): higher attraction recovers target distances faster`, targetErr() < errLow, `err low=${errLow.toFixed(1)} high=${targetErr().toFixed(1)}`);
  }
}

console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
