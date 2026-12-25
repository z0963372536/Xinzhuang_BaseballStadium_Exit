/**
 * Clean-Slate 30-Pair (30 Inner + 30 Outer = 60 Pillars) Architectural Skeleton.
 *
 * Proportions:
 *   - Concourse width (inner <-> outer): 7.5m
 *   - Bay length (pillar <-> pillar): 7.0m (~1:1 square bays)
 *   - Wing angles: 22 deg -> 47 deg -> 72 deg (deep U-shaped wrap)
 *   - Total: 14 (3rd base) + 2 (center) + 14 (1st base) = 30 pairs (29 bays).
 */
export const STADIUM_LAYOUT = {
  tileSize: 0.12, // 12cm per small mosaic tile
  tilesAcross: 63,
  concourseWidth: 63 * 0.12, // 7.56m
  ceilingHeight: 4.5,
  centerHalfWidth: (45 * 0.12) * 0.5, // 2.70m (center bay = 45 tiles = 5.40m)
  centerInnerZ: -20.0,
};

function buildOneWingPairs(signX) {
  const { concourseWidth: W, tileSize, centerHalfWidth, centerInnerZ } = STADIUM_LAYOUT;

  // Exact tile counts along inner edge:
  // - R1->R2 (bend 1) & Seg 1 (R2->R5): 45 tiles (5.40m)
  // - R5->R6 (bend 2): 66 tiles (7.92m)
  // - Seg 2 (R6->R11), bend 3 (R11->R12), Seg 3 (R12->R15): 75 tiles (9.00m)
  const segments = [
    { count: 4, angleDeg: 36, segIndex: 1, bendTiles: 45, bayTiles: 45 },
    { count: 6, angleDeg: 52, segIndex: 2, bendTiles: 66, bayTiles: 75 },
    { count: 4, angleDeg: 72, segIndex: 3, bendTiles: 75, bayTiles: 75 },
  ];

  const pairs = [];
  let prevInner = { x: signX * centerHalfWidth, z: centerInnerZ };
  let prevAngleDeg = 0;

  for (const seg of segments) {
    const rad = (seg.angleDeg * Math.PI) / 180;
    const dir = { x: signX * Math.cos(rad), z: -Math.sin(rad) };
    const outNormal = { x: signX * Math.sin(rad), z: Math.cos(rad) };

    const midRad = (((prevAngleDeg + seg.angleDeg) * 0.5) * Math.PI) / 180;
    const bendDir = { x: signX * Math.cos(midRad), z: -Math.sin(midRad) };
    const bendLen = seg.bendTiles * tileSize;
    const bayLen = seg.bayTiles * tileSize;

    const startInner = {
      x: prevInner.x + bendDir.x * bendLen,
      z: prevInner.z + bendDir.z * bendLen,
    };
    prevAngleDeg = seg.angleDeg;

    for (let j = 0; j < seg.count; j++) {
      const inner = {
        x: startInner.x + dir.x * (j * bayLen),
        z: startInner.z + dir.z * (j * bayLen),
      };
      const outer = {
        x: inner.x + outNormal.x * W,
        z: inner.z + outNormal.z * W,
      };
      pairs.push({
        inner,
        outer,
        dir,
        outNormal,
        side: signX < 0 ? 'third' : 'first',
        segIndex: seg.segIndex,
      });
    }

    prevInner = pairs[pairs.length - 1].inner;
  }

  return pairs;
}

export function buildPillarPairs() {
  const { concourseWidth: W, centerHalfWidth, centerInnerZ } = STADIUM_LAYOUT;

  const thirdPairs = buildOneWingPairs(-1).reverse();
  const firstPairs = buildOneWingPairs(1);

  const centerLeft = {
    inner: { x: -centerHalfWidth, z: centerInnerZ },
    outer: { x: -centerHalfWidth, z: centerInnerZ + W },
    dir: { x: 1, z: 0 },
    outNormal: { x: 0, z: 1 },
    side: 'center',
    segIndex: 0,
  };

  const centerRight = {
    inner: { x: centerHalfWidth, z: centerInnerZ },
    outer: { x: centerHalfWidth, z: centerInnerZ + W },
    dir: { x: 1, z: 0 },
    outNormal: { x: 0, z: 1 },
    side: 'center',
    segIndex: 0,
  };

  return [...thirdPairs, centerLeft, centerRight, ...firstPairs];
}

export const PILLAR_PAIRS = buildPillarPairs();

export function clampToConcourse(x, z) {
  let bestDistSq = Infinity;
  let bestX = x;
  let bestZ = z;

  for (let i = 0; i < PILLAR_PAIRS.length - 1; i++) {
    const p0 = PILLAR_PAIRS[i];
    const p1 = PILLAR_PAIRS[i + 1];

    const margin = 0.75;
    const a = lerpPt(p0.inner, p0.outer, margin / STADIUM_LAYOUT.concourseWidth);
    const b = lerpPt(p1.inner, p1.outer, margin / STADIUM_LAYOUT.concourseWidth);
    const c = lerpPt(p1.outer, p1.inner, margin / STADIUM_LAYOUT.concourseWidth);
    const d = lerpPt(p0.outer, p0.inner, margin / STADIUM_LAYOUT.concourseWidth);

    const pt = closestPointInQuad(x, z, a, b, c, d);
    const dSq = (pt.x - x) ** 2 + (pt.z - z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = pt.x;
      bestZ = pt.z;
    }
  }

  // Extend walkable concourse 4.2m past P0 and P29 up to the outfield end fence & gate frame
  for (const [endIdx, prevIdx] of [
    [0, 1],
    [PILLAR_PAIRS.length - 1, PILLAR_PAIRS.length - 2],
  ]) {
    const pEnd = PILLAR_PAIRS[endIdx];
    const pPrev = PILLAR_PAIRS[prevIdx];
    const margin = 0.75;
    const inEnd = lerpPt(pEnd.inner, pEnd.outer, margin / STADIUM_LAYOUT.concourseWidth);
    const outEnd = lerpPt(pEnd.outer, pEnd.inner, margin / STADIUM_LAYOUT.concourseWidth);
    const inPrev = lerpPt(pPrev.inner, pPrev.outer, margin / STADIUM_LAYOUT.concourseWidth);
    const fdx = inEnd.x - inPrev.x;
    const fdz = inEnd.z - inPrev.z;
    const fLen = Math.hypot(fdx, fdz) || 1;
    const extLen = 4.2;
    const inExt = { x: inEnd.x + (fdx / fLen) * extLen, z: inEnd.z + (fdz / fLen) * extLen };
    const outExt = { x: outEnd.x + (fdx / fLen) * extLen, z: outEnd.z + (fdz / fLen) * extLen };
    const pt = closestPointInQuad(x, z, inEnd, inExt, outExt, outEnd);
    const dSq = (pt.x - x) ** 2 + (pt.z - z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = pt.x;
      bestZ = pt.z;
    }
  }

  // Open up the Home-Plate Grand Entrance lobby (bays 13, 14, 15) while keeping 0.72m clearance
  // from the left blue mural wall (p13 side), right gray wall (p16 side), and 0.85m from shutters
  const lobbyDepth = 4.15;
  for (const bayIdx of [13, 14, 15]) {
    const p0 = PILLAR_PAIRS[bayIdx];
    const p1 = PILLAR_PAIRS[bayIdx + 1];
    const baySpan = Math.hypot(p1.outer.x - p0.outer.x, p1.outer.z - p0.outer.z);
    const t0 = bayIdx === 13 ? 0.75 / baySpan : 0;
    const t1 = bayIdx === 15 ? 1 - 0.75 / baySpan : 1;

    const in0 = lerpPt(p0.inner, p0.outer, 0.82);
    const in1 = lerpPt(p1.inner, p1.outer, 0.82);
    const out0 = {
      x: p0.outer.x + p0.outNormal.x * lobbyDepth,
      z: p0.outer.z + p0.outNormal.z * lobbyDepth,
    };
    const out1 = {
      x: p1.outer.x + p1.outNormal.x * lobbyDepth,
      z: p1.outer.z + p1.outNormal.z * lobbyDepth,
    };

    const a = lerpPt(in0, in1, t0);
    const b = lerpPt(in0, in1, t1);
    const c = lerpPt(out0, out1, t1);
    const d = lerpPt(out0, out1, t0);

    const pt = closestPointInQuad(x, z, a, b, c, d);
    const dSq = (pt.x - x) ** 2 + (pt.z - z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = pt.x;
      bestZ = pt.z;
    }
  }

  // Extend walkable concourse 4.2m past P0 and P29 up to the outfield end fence & gate frame
  for (const [endIdx, prevIdx] of [
    [0, 1],
    [PILLAR_PAIRS.length - 1, PILLAR_PAIRS.length - 2],
  ]) {
    const pEnd = PILLAR_PAIRS[endIdx];
    const pPrev = PILLAR_PAIRS[prevIdx];
    const margin = 0.75;
    const inEnd = lerpPt(pEnd.inner, pEnd.outer, margin / STADIUM_LAYOUT.concourseWidth);
    const outEnd = lerpPt(pEnd.outer, pEnd.inner, margin / STADIUM_LAYOUT.concourseWidth);
    const inPrev = lerpPt(pPrev.inner, pPrev.outer, margin / STADIUM_LAYOUT.concourseWidth);
    const fdx = inEnd.x - inPrev.x;
    const fdz = inEnd.z - inPrev.z;
    const fLen = Math.hypot(fdx, fdz) || 1;
    const extLen = 4.2;
    const inExt = { x: inEnd.x + (fdx / fLen) * extLen, z: inEnd.z + (fdz / fLen) * extLen };
    const outExt = { x: outEnd.x + (fdx / fLen) * extLen, z: outEnd.z + (fdz / fLen) * extLen };
    const pt = closestPointInQuad(x, z, inEnd, inExt, outExt, outEnd);
    const dSq = (pt.x - x) ** 2 + (pt.z - z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = pt.x;
      bestZ = pt.z;
    }
  }

  // Also allow walking straight into the recessed Home-Plate Elevator cab doorway
  {
    const ea = { x: -0.52, z: -8.4 };
    const eb = { x: 0.52, z: -8.4 };
    const ec = { x: 0.52, z: -5.85 };
    const ed = { x: -0.52, z: -5.85 };
    const pt = closestPointInQuad(x, z, ea, eb, ec, ed);
    const dSq = (pt.x - x) ** 2 + (pt.z - z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = pt.x;
      bestZ = pt.z;
    }
  }

  // Solid collision for the two Guardians-wrapped outer pillars standing inside the open lobby (左1 & 右1)
  const pillarRadius = 0.74;
  for (const idx of [14, 15]) {
    const px = PILLAR_PAIRS[idx].outer.x;
    const pz = PILLAR_PAIRS[idx].outer.z;
    const dx = bestX - px;
    const dz = bestZ - pz;
    const dist = Math.hypot(dx, dz);
    if (dist < pillarRadius) {
      if (dist > 1e-4) {
        bestX = px + (dx / dist) * pillarRadius;
        bestZ = pz + (dz / dist) * pillarRadius;
      } else {
        bestZ = pz - pillarRadius;
      }
    }
  }

  // Solid collision for concourse trash cans
  const trashRadius = 0.62;
  for (const tc of TRASH_CAN_COLLIDERS) {
    const dx = bestX - tc.x;
    const dz = bestZ - tc.z;
    const dist = Math.hypot(dx, dz);
    if (dist < trashRadius) {
      if (dist > 1e-4) {
        bestX = tc.x + (dx / dist) * trashRadius;
        bestZ = tc.z + (dz / dist) * trashRadius;
      } else {
        bestZ = tc.z - trashRadius;
      }
    }
  }

  return { x: bestX, z: bestZ };
}

export const TRASH_CAN_COLLIDERS = [];

export function setTrashCanColliders(list) {
  TRASH_CAN_COLLIDERS.length = 0;
  for (const item of list) {
    TRASH_CAN_COLLIDERS.push({ x: item.x, z: item.z });
  }
}

export function getZoneLabel(x, z) {
  let bestIdx = 14;
  let bestDistSq = Infinity;
  for (let i = 0; i < PILLAR_PAIRS.length; i++) {
    const midX = (PILLAR_PAIRS[i].inner.x + PILLAR_PAIRS[i].outer.x) * 0.5;
    const midZ = (PILLAR_PAIRS[i].inner.z + PILLAR_PAIRS[i].outer.z) * 0.5;
    const dSq = (midX - x) ** 2 + (midZ - z) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestIdx = i;
    }
  }

  if (bestIdx === 14) {
    return '本壘後方 · 左1 (2F A1 區 · 3F C1 區)';
  }
  if (bestIdx === 15) {
    return '本壘後方 · 右1 (2F B1 區 · 3F D1 區)';
  }
  if (bestIdx < 14) {
    const sec = 15 - bestIdx;
    return sec <= 13
      ? `三壘側 · 2F A${sec} 區 / 3F C${sec} 區`
      : '三壘側 · 最外側露天區 (淋雨區)';
  }
  const sec = bestIdx - 14;
  return sec <= 13
    ? `一壘側 · 2F B${sec} 區 / 3F D${sec} 區`
    : '一壘側 · 最外側露天區 (淋雨區)';
}

function lerpPt(p, q, t) {
  return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t };
}

function closestPointInQuad(px, pz, a, b, c, d) {
  const t1 = closestPointInTriangle(px, pz, a, b, c);
  const t2 = closestPointInTriangle(px, pz, a, c, d);
  const d1 = (t1.x - px) ** 2 + (t1.z - pz) ** 2;
  const d2 = (t2.x - px) ** 2 + (t2.z - pz) ** 2;
  return d1 <= d2 ? t1 : t2;
}

function closestPointInTriangle(px, pz, a, b, c) {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const acx = c.x - a.x;
  const acz = c.z - a.z;
  const apx = px - a.x;
  const apz = pz - a.z;

  const d1 = abx * apx + abz * apz;
  const d2 = acx * apx + acz * apz;
  if (d1 <= 0 && d2 <= 0) return a;

  const bpx = px - b.x;
  const bpz = pz - b.z;
  const d3 = abx * bpx + abz * bpz;
  const d4 = acx * bpx + acz * bpz;
  if (d3 >= 0 && d4 <= d3) return b;

  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    return { x: a.x + v * abx, z: a.z + v * abz };
  }

  const cpx = px - c.x;
  const cpz = pz - c.z;
  const d5 = abx * cpx + abz * cpz;
  const d6 = acx * cpx + acz * cpz;
  if (d6 >= 0 && d5 <= d6) return c;

  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    return { x: a.x + w * acx, z: a.z + w * acz };
  }

  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    return { x: b.x + w * (c.x - b.x), z: b.z + w * (c.z - b.z) };
  }

  const denom = 1 / (va + vb + vc);
  const v = vb * denom;
  const w = vc * denom;
  return { x: a.x + abx * v + acx * w, z: a.z + abz * v + acz * w };
}
