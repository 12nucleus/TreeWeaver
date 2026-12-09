# TreeWeaver

**Interactive minimum spanning trees from any distance matrix — in your browser.**

TreeWeaver is a single-file, dependency-free web app that turns a pairwise distance
matrix (e.g. SNP distances between genomes) into an interactive minimum spanning tree.
Upload a matrix, watch the tree relax into place, tune the layout, and export a
publication-ready figure — all locally, with no server and no data leaving your machine.

![TreeWeaver example MST](docs/MST_example.png)

*Example: a real outbreak dataset (412 genomes) rendered with TreeWeaver.*

> **✨ New in v1.0.0**
> - **Save As export** — native folder + custom file-name picker for SVG/PNG/PDF/HTML and sample/matrix saves (in-page name dialog fallback on `file://` pages)
> - **Multi-node selection** — click nodes to toggle them in/out of the selection (amber rings), then save the combined samples + sub-matrix in one go
> - **Unscaled (raw) layout** — true scale: 1 SNP = 1 graph unit, MDS-based like SNP-weighted (√SNP)
> - **Natural MST tie-breaking** — Prim, Kruskal, and Borůvka now visibly differ on ties (always the same total weight)
> - **Wadsworth Center branding + About tab**, hover explanations for every MST/layout option, Node size defaults to 0.3, and Play auto-starts when switching layouts
> - Validated on a synthetic 50-sample matrix with known ground truth — see [`docs/validation.html`](docs/validation.html)

---

## Features

- **Upload any distance matrix** (TSV) and build the MST on the fly.
- **Three MST algorithms** — Prim, Kruskal, Boruvka — switchable live.
- **Cluster collapsing** — merge samples within a SNP threshold (0, 1, 2, …) into
  single nodes sized by the number of samples they contain.
- **Four layout modes**:
  - *Spring* — uniform repulsion + SNP-scaled spring rest length (mild log curve);
    readable topology, schematic geometry.
  - *SNP-weighted (MDS)* — classical MDS on √SNP distances, polished against every
    pairwise distance, so drawn distances track √SNP distance for all pairs.
  - *Stiff springs* — wide rest-length range (like SNP-weighted) with much
    stronger springs and weaker repulsion, so drawn lengths follow SNP
    distance closely and long bridges stay long.
  - *Unscaled (raw)* — true scale: **1 SNP = 1 graph unit**, no log/sqrt
    compression. The view is zoom-fitted (uniform zoom only, so ratios stay
    exactly 1:1) with label sizes compensated, and node radii are in SNP
    units. Drawn edge length ≈ SNP count; 0-SNP edges are drawn at a 1-unit
    minimum. Reduce Node size if circles overlap in tight clusters.
- **Live force simulation** with Play/Pause, plus Repulsion / Attraction / Speed sliders.
- **Styling controls** — node-label size, edge-label font size, edge thickness.
- **Save As export** to **SVG**, **PNG**, **PDF** (vector), or a standalone **HTML** file —
  via the native Save-As picker (choose folder + custom file name) where available,
  with an in-page file-name dialog fallback on `file://` pages —
  matching exactly what you see; the metadata legend is included in the image
  exports too (and respects hiding it on screen). The HTML export also embeds the
  metadata table and stays interactive: pan/zoom, hover tooltips, legend, and live
  re-coloring by any metadata column (pie or mixed mode), plus label/edge font-size
  controls — ideal for sharing.
- **Per-node & selected-node exports** — hover a node to save its sample list/sub-matrix; click nodes to toggle them in/out of a multi-selection (amber rings) and save the union as samples + matrix.
- **Metadata coloring** — upload a metadata table (TSV/CSV: first column = sample name,
  one column per metadata field) and color nodes by any column. Nodes mixing several
  categories are drawn as **pie charts**, or in a single user-chosen "mixed" color.
  A toggleable legend shows the category colors and sample counts.
- **Deterministic trees, visible algorithm differences** — each MST algorithm uses its
  natural tie-breaking (matrix scan/index order), so on tie-heavy SNP data Prim, Kruskal,
  and Borůvka can produce visibly different trees — always with the same total weight.
  Each is deterministic for a given matrix order.
- **Fully client-side** — one HTML file, no dependencies, no tracking.
- **NY State / Wadsworth Center branding** — official-style header lockup and an
  **About** tab acknowledging the Wadsworth Center, the New York State Department of
  Health, and New York State (also carried into the standalone HTML export).

---

## Download & run

1. Go to the [**Releases**](https://github.com/12nucleus/TreeWeaver/releases) page.
2. Download **`treeweaver.html`** from the latest release.
3. Open it in any modern browser — that's it.

No installation, no server, no dependencies. The app runs entirely in your browser.

Then click **Matrix**, choose a `.tsv` distance matrix, and the tree is built and
animated automatically.

---

## Input format

A square, symmetric distance matrix in **tab-separated** format:

- the first row is a header: an empty corner cell followed by the sample names;
- the first column repeats the sample names;
- the remaining cells are the pairwise distances (integers or floats);
- the diagonal is zero.

```
	ISO-001	ISO-002	ISO-003
ISO-001	0	8	5
ISO-002	8	0	6
ISO-003	5	6	0
```

A ready-to-use example is provided in
[`examples/example_matrix.tsv`](examples/example_matrix.tsv) — 47 isolates forming a
12-sample outbreak core with many offshoots.

---

## Controls

| Control | What it does |
|---|---|
| **Matrix** | Upload a `.tsv` distance matrix. |
| **▶ Play / ⏸ Pause** | Start/stop the live force simulation. |
| **Reset** | Restore the initial layout. |
| **Export + Save as…** | Save the current view as SVG, PNG, PDF, or a standalone interactive HTML (keeps pan/zoom, tooltips, legend, metadata re-coloring, and font-size controls). Uses the native Save-As picker (choose folder + custom file name) when served over http(s)/localhost; on `file://` pages (where browsers block the picker) a name dialog is shown and the file goes to the browser's download folder. |
| **Node selection** | Click nodes to toggle them in/out of the selection (amber rings; multiple nodes accumulate); click the background or press Esc to clear. The **Save selected samples/matrix** buttons then export the union of the selected nodes' samples (sorted by name). |
| **Zoom + / Zoom − / Fit** | Zoom and re-frame the view. |
| **MST** | Choose Prim, Kruskal, or Boruvka. Hover the MST or Layout control for a pop-up explaining the currently selected algorithm/mode. |
| **Collapse** | Merge samples within 0–10 SNPs into single nodes. |
| **Layout** | Spring, SNP-weighted (MDS), Stiff springs, or Unscaled (raw) — 1 SNP = 1 graph unit, no scaling. Hover for an explanation of the selected mode. |
| **Repulsion / Attraction / Speed** | Tune the force simulation. |
| **Label size / Edge font / Edge width** | Style the figure. |
| **Metadata** | Upload a metadata table (`.tsv` or `.csv`; first column = sample name, one header row, one column per field). |
| **Color by** | Pick the metadata column used to color nodes. |
| **Node color** | *Pie chart* — mixed nodes show one wedge per category; *Mixed color* — mixed nodes use a single color chosen with the color picker. |
| **Legend** | Show/hide the category legend (also hides when its header is clicked). |
| **About** | Open the About dialog: Wadsworth Center / NY State acknowledgement, how to use TreeWeaver, privacy note, official-site links, and license. |

**Mouse:** drag a node to pin and move it · drag the background to pan · scroll to zoom ·
hover a node for details and per-node downloads.

---

## Per-node and selected-node exports

Hovering a node shows a tooltip with two buttons:

- **Save samples…** — a `.txt` with the sample names in that node (one per line).
- **Save matrix…** — a `.tsv` with the sub-SNP matrix for that node's members.

Files are named after the uploaded matrix and the node label, e.g.
`example_matrix_ISO-001_6_samples.txt`, and are saved via the native Save-As
picker (choose folder + custom name) where available.

**Multiple nodes:** click nodes to toggle them in/out of the selection (amber
rings; plain clicks accumulate — no modifier key needed), click the background
or press Esc to clear all. The toolbar
then shows **Save selected samples (N)** and **Save selected matrix (N)**,
exporting the union of all selected nodes' samples (sorted by sample name, so
the two files correspond line-for-line). Dragging a node still moves it —
selection toggles only on a click without drag.

---

## How it works

1. **MST** — the distance matrix is treated as a complete graph; the minimum spanning
   tree is computed with the selected algorithm (see the [addendum](#addendum-mst-algorithms-in-detail)).
2. **Collapse** — samples within the chosen SNP threshold are merged (union-find) into
   super-nodes; edges inside a group are dropped and the minimum edge between groups is kept.
3. **Layout** — a force-directed or MDS-based layout positions the nodes; node size grows
   with the square root of the number of samples it represents.
4. **Render** — nodes are drawn as coloured circles, edges are labelled with the SNP
   distance, and everything is interactive.

All of this runs in the browser; the full matrix is embedded in the page (or read from
your uploaded file).

---

## Addendum: MST algorithms in detail

TreeWeaver builds the tree on the **complete graph** implied by the distance matrix:
every sample is a node, and every pair of samples is an edge weighted by their distance.
A *minimum spanning tree* (MST) is a subset of `n − 1` edges that connects all `n` nodes
with the smallest possible total weight. All three algorithms below produce an MST of the
same total weight; they can differ in *shape* when several edges tie (very common with SNP
data, where many distances are 0 or 1).

### Prim's algorithm (default)

Grows a single tree outward from a starting node.

1. Start with one node in the tree; set `best[v] = distance(start, v)` for every other node.
2. Repeatedly pick the node `u` **not yet in the tree** with the smallest `best[u]`, and add
   the edge that produced it.
3. Relax: for every neighbour `v` of `u`, if `distance(u, v) < best[v]`, update `best[v]` and
   remember `u` as its parent.
4. Stop when all nodes are in the tree.

- **Complexity:** `O(n²)` time with a dense matrix, `O(n)` extra space. This is the fastest
  choice for the dense complete graphs TreeWeaver works with, which is why it is the default.
- **Tie-breaking:** scan order — the first minimum found wins (strict `<` only), and
  the tree starts from the first sample in the matrix.

### Kruskal's algorithm

Builds the tree by scanning edges from cheapest to most expensive.

1. Sort **all** edges by weight ascending.
2. Walk the sorted list; add an edge only if its two endpoints are in **different**
   components (checked with a union-find / disjoint-set structure), otherwise skip it
   (it would create a cycle).
3. Stop once `n − 1` edges have been added.

- **Complexity:** `O(E log E)` for the sort plus `O(E α(n))` for union-find, where `E` is the
  number of edges. For a complete graph `E = n(n−1)/2`, so this is `O(n² log n)`.
- **When it shines:** sparse graphs, or when edges are already sorted. It is also the easiest
  to reason about and to parallelise the sort.

### Boruvka's algorithm

Merges components by repeatedly taking each component's cheapest outgoing edge.

1. Start with every node as its own component.
2. In each round, for **every** component find its cheapest edge to a *different* component,
   then add all of those edges at once (merging the components they connect).
3. Repeat until a single component remains.

- **Complexity:** `O(E log n)` = `O(n² log n)` for a complete graph; the number of rounds is
  `O(log n)` because each round at least halves the number of components.
- **When it shines:** it is naturally parallel/distributed (each component can search
  independently), and it is the basis of several fast parallel MST algorithms.

### Tie-breaking

When several edges share the same weight, an MST is **not unique** — different equally
valid trees exist. This is very common with SNP data, where many distances are 0 or 1.
TreeWeaver deliberately uses each algorithm's **natural** tie-breaking, based on matrix
scan/index order:

- **Prim** starts from the first sample and takes the first minimum found in scan order;
- **Kruskal** sorts by (weight, first index, second index);
- **Borůvka** takes each component's first-cheapest outgoing edge in scan order.

The three algorithms therefore always agree on **total weight**, but on tie-heavy data
their trees can differ visibly in shape. On the fake validation matrix
(`examples/fake_validation_matrix.tsv`, weight 815 for all three), Prim differs from
Kruskal by 4 edges (a B03-centred star in cluster B vs Kruskal's B02–B05–B06 chain) and
from Borůvka by 3 edges; Kruskal and Borůvka differ by 1 edge (C01–C04 vs C02–C05).
Each algorithm is deterministic for a given matrix order — re-running gives the same
tree — but re-ordering the matrix may change which equal-weight edges are chosen
(never the total weight, which the harness verifies is permutation-invariant).
Note that *subsampling* can still legitimately change the tree: removing samples changes
the graph itself (e.g. which pair of samples forms the cheapest bridge between two
distant clusters), and some MSTs of the full dataset simply no longer exist once nodes
are gone — this is a property of MSTs, not of this tool. The force-directed *layout*
is randomized per load, so the drawing can look different even when the topology is
identical; comparing exported edge lists is the reliable check.

### Collapsing and transitivity

The **Collapse** control merges samples whose distance is **≤ the threshold**, but it does
so on the **connected components** of that relation — it does **not** require every pair in
a group to be within the threshold. Merging is therefore **transitive**:

> If `a–b = 0`, `b–c = 0`, and `c–a = 1`, then at threshold 0 the edges `a–b` and `b–c` are
> both ≤ 0, so `a`, `b`, and `c` all end up in the **same node** — even though `c–a = 1` is
> above the threshold.

This is implemented with a union-find: every pair with distance ≤ threshold is unioned, and
the resulting connected components become the nodes. A chain of near-identical samples
therefore collapses into a single node whose size is the number of samples in that component;
the `c–a = 1` edge is simply ignored because `a` and `c` are already connected through `b`.

### Which should I use?

| Algorithm | Time (dense) | Best for |
|---|---|---|
| **Prim** | `O(n²)` | dense matrices — the default here |
| **Kruskal** | `O(n² log n)` | sparse graphs, sorted edges, simplicity |
| **Boruvka** | `O(n² log n)` | parallel / distributed settings |

In practice, for a SNP distance matrix all three give the same total weight; switch between
them to explore how ties are broken and how the tree shape changes.

---

## Validation with a fake SNP matrix

[`examples/fake_validation_matrix.tsv`](examples/fake_validation_matrix.tsv) is a
synthetic 50-sample matrix with known ground truth (see
[`examples/fake_validation_metadata.tsv`](examples/fake_validation_metadata.tsv)):
tight clusters A/B/D, a loose cluster C, an exact-tie square (four sides of
exactly 20 SNPs), A→B and A→C transmission chains, far outliers (>120 SNPs to
their nearest neighbour), and identical-coordinate pairs at exactly 0 SNPs.
Regenerate it with `python3 tests/generate_fake_matrix.py`.

[`tests/validate_treeweaver.js`](tests/validate_treeweaver.js) extracts the MST,
collapse, and layout code from `treeweaver.html` and asserts, on this matrix:
all three MST algorithms agree, are valid spanning trees, and are
weight-invariant under permutation with visibly different tie shapes; the 0-SNP pairs, square, and grid edges are
chosen; cluster bridges and outlier nearest-neighbour edges are correct;
collapse partitions match an independent union-find oracle; and every layout
meets its edge-length and all-pairs fidelity targets (including Unscaled at a
true 1:1 ratio) and stays stable over hundreds of live-simulation steps. See
[`docs/validation.html`](docs/validation.html) for annotated screenshots and a
per-algorithm comparison. Run it with:

```
node tests/validate_treeweaver.js
```

---

## License

[MIT](LICENSE) © 12nucleus
