// Graph algorithms: Prim, Kruskal, Dijkstra

function buildAdjacency(nodes, edges) {
    const adj = new Map(nodes.map(n => [n.id, []]));
    for (const e of edges) {
        adj.get(e.source).push({ edge: e, other: e.target });
        adj.get(e.target).push({ edge: e, other: e.source });
    }
    return adj;
}

// Prim's algorithm
function prim(nodes, edges, start) {
    const adj = buildAdjacency(nodes, edges);
    const inTree = new Set([start]);
    const best = new Map();
    const added = [];
    let work = 0;

    function offerEdgesFrom(u) {
        for (const { edge, other } of adj.get(u)) {
            work += 1;
            if (inTree.has(other)) continue;
            const current = best.get(other);
            if (!current || edge.miles < current.edge.miles) {
                best.set(other, { edge, from: u });
            }
        }
    }

    offerEdgesFrom(start);
    added.startWork = work;
    while (best.size > 0) {
        let pick = null;
        for (const [v, cand] of best) {
            work += 1;
            if (!pick || cand.edge.miles < pick.cand.edge.miles) pick = { v, cand };
        }
        best.delete(pick.v);
        inTree.add(pick.v);
        offerEdgesFrom(pick.v);
        added.push({ edge: pick.cand.edge, from: pick.cand.from, to: pick.v, work });
    }
    return added;
}

// Kruskal's algorithm
function kruskal(nodes, edges) {
    const parent = new Map(nodes.map(n => [n.id, n.id]));
    let work = 0;
    const find = x => {
        while (parent.get(x) !== x) {
            work += 1;
            parent.set(x, parent.get(parent.get(x)));
            x = parent.get(x);
        }
        return x;
    };

    const sorted = [...edges].sort((a, b) => {
        work += 1;
        return a.miles - b.miles || a.id - b.id;
    });
    const events = [];
    events.sortWork = work;
    let acceptedCount = 0;
    let groups = nodes.length;

    for (const edge of sorted) {
        if (acceptedCount === nodes.length - 1) break;
        work += 1;
        const ra = find(edge.source);
        const rb = find(edge.target);
        const accepted = ra !== rb;
        if (accepted) {
            parent.set(ra, rb);
            acceptedCount += 1;
            groups -= 1;
        }
        events.push({ edge, accepted, groups, work });
    }
    return events;
}

// Dijkstra's algorithm
function dijkstra(nodes, edges, start, goal, weight, snapshots = true) {
    const adj = buildAdjacency(nodes, edges);
    const dist = new Map([[start, 0]]);
    const prev = new Map();
    const settled = new Set();
    const steps = [];
    let work = 0;

    while (true) {
        let u = null;
        for (const [v, d] of dist) {
            work += 1;
            if (!settled.has(v) && (u === null || d < dist.get(u))) u = v;
        }
        if (u === null) break;
        settled.add(u);

        const relaxed = [];
        for (const { edge, other } of adj.get(u)) {
            work += 1;
            if (settled.has(other)) continue;
            const newDist = dist.get(u) + weight(edge);
            const improved = !dist.has(other) || newDist < dist.get(other);
            if (improved) {
                dist.set(other, newDist);
                prev.set(other, { node: u, edge });
            }
            relaxed.push({ edge, other, improved, newDist });
        }

        const queue = !snapshots ? [] : [...dist]
            .filter(([v]) => !settled.has(v))
            .sort((a, b) => a[1] - b[1])
            .slice(0, 6)
            .map(([id, d]) => ({ id, dist: d }));

        steps.push({ node: u, dist: dist.get(u), relaxed, queue, work });
        if (u === goal) break;
    }

    const path = [];
    if (settled.has(goal)) {
        let v = goal;
        while (v !== start) {
            const p = prev.get(v);
            path.unshift({ from: p.node, to: v, edge: p.edge });
            v = p.node;
        }
    }
    return { steps, dist, prev, path, work };
}

// Stopwatch
function timeIt(fn, runs = 30) {
    fn();
    const times = [];
    for (let i = 0; i < runs; i++) {
        const t0 = performance.now();
        fn();
        times.push(performance.now() - t0);
    }
    return d3.median(times);
}
