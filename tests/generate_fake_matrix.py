#!/usr/bin/env python3
"""Generate the fake 50-sample validation SNP matrix used to test TreeWeaver.

Ground truth (latent 2-D coordinates in SNP units; matrix distance =
rounded Euclidean distance +/- deterministic noise of at most 1, except
identical-coordinate pairs which are exactly 0, and the square group whose
distances are exact with no noise):

  A         8 samples around (0,0),    jitter <= 2.5   (tight outbreak core;
             A01=A02 and A03=A04 are identical coordinates -> 0-SNP ties)
  B        10 samples around (70,0),   jitter <= 2     (tight)
  C         8 samples around (35,90),  jitter <= 10    (loose cluster)
  grid      6 samples on an exact 3x2 lattice, spacing 10, at (170,90):
             seven internal edges tie at exactly 10 SNPs (diagonals 14) --
             Prim/Kruskal/Boruvka tie-break differently here, so their
             trees visibly differ (same total weight)
  square    4 samples at the exact corners of a 20x20 square at (120,40):
             all four side distances are exactly 20 (a four-way tie) and
             diagonals are 28 -- the canonical MST must pick SQ01-SQ02,
             SQ01-SQ04, SQ02-SQ03 (lexicographically smallest edges)
  chainAB   6 samples stepping A -> B at x=14,26,38,50,60,66 (y alternates);
             the MST must run along the chain, not jump between clusters
  chainAC   4 samples stepping A -> C at (8,18),(13,36),(18,52),(23,66);
             the endpoint stays ~20 SNPs from the nearest C sample so the
             chain remains distinguishable from cluster C itself
  outliers  4 singletons far from everything (nearest neighbour > 80 SNPs);
             their MST edge must be to their nearest neighbour, and in
             Stiff/Unscaled layouts that bridge must be drawn long

Total: 8+10+8+6+4+6+4+4 = 50 samples. Integer rounding creates many ties.
Outputs: examples/fake_validation_matrix.tsv, examples/fake_validation_metadata.tsv
Regenerate with: python3 tests/generate_fake_matrix.py
"""
import math, pathlib, random

rng = random.Random(20261209)
samples = []  # (name, cluster, x, y)

def add(cluster, prefix, count, cx, cy, jitter):
    for i in range(1, count + 1):
        ang = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(0, jitter)
        samples.append((f"{prefix}{i:02d}", cluster, cx + r * math.cos(ang), cy + r * math.sin(ang)))

add("A", "A", 8, 0, 0, 2.5)
add("B", "B", 10, 70, 0, 2.0)
add("C", "C", 8, 35, 90, 10.0)
for i, (x, y) in enumerate([(170, 90), (180, 90), (190, 90), (170, 100), (180, 100), (190, 100)], 1):
    samples.append((f"GR{i:02d}", "grid", float(x), float(y)))
for i, (x, y) in enumerate([(120, 40), (140, 40), (140, 60), (120, 60)], 1):
    samples.append((f"SQ{i:02d}", "square", float(x), float(y)))
for i, (x, y) in enumerate([(14, 3), (26, -3), (38, 4), (50, -4), (60, 3), (66, -2)], 1):
    samples.append((f"CH{i:02d}", "chainAB", float(x), float(y)))
for i, (x, y) in enumerate([(8, 18), (13, 36), (18, 52), (23, 66)], 1):
    samples.append((f"CA{i:02d}", "chainAC", float(x), float(y)))
for i, (x, y) in enumerate([(160, 120), (180, -60), (-120, 80), (90, -140)], 1):
    samples.append((f"OUT{i}", "outlier", float(x), float(y)))

assert len(samples) == 50, len(samples)
by_name = {s[0]: i for i, s in enumerate(samples)}
for a, b in [("A01", "A02"), ("A03", "A04")]:
    ia, ib = by_name[a], by_name[b]
    samples[ib] = (samples[ib][0], samples[ib][1], samples[ia][2], samples[ia][3])

n = len(samples)
dist = [[0] * n for _ in range(n)]
for i in range(n):
    for j in range(i + 1, n):
        d = math.hypot(samples[i][2] - samples[j][2], samples[i][3] - samples[j][3])
        if d == 0:
            w = 0
        elif samples[i][1] == samples[j][1] and samples[i][1] in ("square", "grid"):
            w = round(d)  # exact: sides 20 (four-way tie), diagonals 28
        else:
            w = max(1, round(d) + rng.choice([-1, 0, 0, 1]))
        dist[i][j] = dist[j][i] = w

root = pathlib.Path(__file__).resolve().parent.parent
with open(root / "examples/fake_validation_matrix.tsv", "w") as f:
    f.write("\t" + "\t".join(s[0] for s in samples) + "\n")
    for i, s in enumerate(samples):
        f.write(s[0] + "\t" + "\t".join(str(dist[i][j]) for j in range(n)) + "\n")
with open(root / "examples/fake_validation_metadata.tsv", "w") as f:
    f.write("sample\tcluster\tx\ty\n")
    for name, cluster, x, y in samples:
        f.write(f"{name}\t{cluster}\t{x:.2f}\t{y:.2f}\n")
print("wrote fake_validation_matrix.tsv + metadata, n =", n)
