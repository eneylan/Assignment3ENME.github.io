// Shortest path view (Dijkstra)

function initDijkstraView(graph, states) {
    let from = "BWI";
    let to = "BLI";
    let mode = "miles";

    const weights = {
        miles: e => e.miles,
        hops: () => 1
    };
    const unit = d => (mode === "miles" ? `${fmtMiles(d)} mi` : `${d} flight${d === 1 ? "" : "s"}`);

    const map = createRouteMap("#sp-map", graph, states);
    let run = null;
    let runTime = 0;

    let distColor = d3.scaleSequential(t => d3.interpolateBlues(0.95 - 0.6 * t));

    // Legend
    d3.select("#sp-legend").html(`
        <span class="item"><span class="swatch grad"></span>Finished (darker = closer to start)</span>
        <span class="item"><span class="swatch ring"></span>Waiting in line</span>
        <span class="item"><span class="swatch now"></span>Exploring now</span>
        <span class="item"><span class="swatch line-checked"></span>Route just checked</span>
        <span class="item"><span class="swatch line-path"></span>Shortest trip</span>`);

    // From / To
    const byCity = [...graph.nodes].sort((a, b) => d3.ascending(a.city, b.city));
    for (const id of ["sp-from", "sp-to"]) {
        d3.select(`#${id}`)
            .selectAll("option")
            .data(byCity)
            .join("option")
            .attr("value", d => d.id)
            .text(d => `${d.city} (${d.id})`);
    }
    d3.select("#sp-from").on("change", function () { from = this.value; rerun(); });
    d3.select("#sp-to").on("change", function () { to = this.value; rerun(); });

    d3.select("#sp-w-miles").on("click", () => setMode("miles"));
    d3.select("#sp-w-hops").on("click", () => setMode("hops"));
    function setMode(m) {
        mode = m;
        d3.select("#sp-w-miles").classed("active", m === "miles");
        d3.select("#sp-w-hops").classed("active", m === "hops");
        rerun();
    }

    map.airports
        .style("cursor", "pointer")
        .on("click", (event, d) => {
            if (event.shiftKey) from = d.id; else to = d.id;
            rerun();
        })
        .on("mouseenter", (event, d) => {
            const dist = currentDist.get(d.id);
            showTooltip(event, `<div class="tt-title">${d.id} &middot; ${d.city}</div><div>${d.name}</div>
                ${dist !== undefined ? `<div class="tt-value">${settledNow.has(d.id) ? "Final" : "Best so far"}: ${unit(dist)}</div>` : ""}`);
        })
        .on("mousemove", moveTooltip)
        .on("mouseleave", hideTooltip);

    let currentDist = new Map();
    let settledNow = new Set();

    function rerun() {
        if (from === to) {
            to = from === "KOA" ? "BWI" : "KOA";
        }
        d3.select("#sp-from").property("value", from);
        d3.select("#sp-to").property("value", to);
        run = dijkstra(graph.nodes, graph.edges, from, to, weights[mode]);
        runTime = timeIt(() => dijkstra(graph.nodes, graph.edges, from, to, weights[mode], false));
        distColor.domain([0, d3.max(run.steps, s => s.dist) || 1]);
        drawLabels(map.labels, [graph.byId.get(from), graph.byId.get(to)]);
        player.setMax(run.steps.length, 0);
    }

    // Draw a step
    function render(i) {
        const steps = run.steps.slice(0, i);
        settledNow = new Set(steps.map(s => s.node));
        const current = i > 0 ? steps[i - 1] : null;

        currentDist = new Map([[from, 0]]);
        for (const s of steps) {
            for (const r of s.relaxed) {
                if (r.improved) currentDist.set(r.other, r.newDist);
            }
        }
        const checked = new Set(current ? current.relaxed.map(r => r.edge.id) : []);
        const done = i === run.steps.length && run.path.length > 0;
        const pathEdges = new Set(done ? run.path.map(p => p.edge.id) : []);
        const treeEdges = new Set(steps.filter(s => s.node !== from).map(s => run.prev.get(s.node).edge.id));

        map.routes
            .classed("tree", d => treeEdges.has(d.id))
            .classed("checked", d => checked.has(d.id))
            .classed("path", d => pathEdges.has(d.id));
        map.routes.filter(".tree").raise();
        map.routes.filter(".checked").raise();
        map.routes.filter(".path").raise();

        map.airports
            .classed("settled", d => settledNow.has(d.id))
            .classed("waiting", d => currentDist.has(d.id) && !settledNow.has(d.id))
            .classed("now", d => current && d.id === current.node)
            .classed("endpoint", d => d.id === from || d.id === to)
            .style("fill", d => (settledNow.has(d.id) ? distColor(currentDist.get(d.id)) : null))
            .attr("r", d => (current && d.id === current.node ? 7 : d.id === from || d.id === to ? 5 : 3));
        map.airports.filter(".now").raise();

        d3.select("#sp-step").text(`Step ${i} of ${run.steps.length}`);
        drawPanel(i, current);
    }

    // Side panel
    function drawPanel(i, current) {
        const name = id => `${id} <span class="muted">${graph.byId.get(id).city}</span>`;

        d3.select("#sp-current").html(current
            ? `<b>${name(current.node)}</b><br>${unit(current.dist)} from ${from}. Checked ${current.relaxed.length}
               route${current.relaxed.length === 1 ? "" : "s"} to unfinished airports;
               ${current.relaxed.filter(r => r.improved).length} gave a shorter way there.`
            : `Press Play or step forward. Dijkstra starts at <b>${from}</b> with distance 0.`);

        const queue = current ? current.queue : [{ id: from, dist: 0 }];
        d3.select("#sp-queue").html(queue.length
            ? queue.map((q, j) => `<tr class="${j === 0 ? "next" : ""}"><td>${j === 0 ? "next →" : ""}</td>
                <td>${name(q.id)}</td><td class="num">${unit(q.dist)}</td></tr>`).join("")
            : `<tr><td class="muted">Empty</td></tr>`);

        const result = d3.select("#sp-result");
        if (i < run.steps.length) {
            result.html(`<p class="muted mb-0">Not yet. Dijkstra can stop as soon as <b>${to}</b> comes off the
                front of the line: nothing left in line can be closer.</p>`);
            return;
        }
        if (!run.path.length) {
            result.html(`<p class="muted mb-0">No route found.</p>`);
            return;
        }
        const totalMiles = d3.sum(run.path, p => p.edge.miles);
        const legs = run.path.map(p => `<li>${p.from} → ${p.to} <span class="muted">${fmtMiles(p.edge.miles)} mi</span></li>`).join("");
        result.html(`
            <p class="result-total">${fmtMiles(totalMiles)} miles · ${run.path.length} flight${run.path.length === 1 ? "" : "s"}</p>
            <ol class="legs">${legs}</ol>
            <p class="work-line">Work: <b>${d3.format(",")(run.work)}</b> comparisons and checks ·
               <b>${runTime.toFixed(2)} ms</b> <span class="muted">(median of 30 runs in your browser)</span></p>
            <p class="muted mb-0">Explored ${run.steps.length} of ${graph.nodes.length} airports to be sure.
            ${mode === "miles"
                ? "Switch to <b>Fewest flights</b> to see whether fewer connections means more miles."
                : "Switch to <b>Fewest miles</b> to compare."}</p>`);
    }

    const player = createPlayer(
        { play: "sp-play", back: "sp-back", fwd: "sp-fwd", slider: "sp-slider", speed: "sp-speed" },
        render
    );

    rerun();
    return player;
}
