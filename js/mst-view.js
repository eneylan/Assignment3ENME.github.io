// Minimum spanning tree view (Prim vs Kruskal)

const PRIM_COLOR = "#2563eb";
const KRUSKAL_COLOR = "#d97706";

function initMstView(graph, states) {
    const N = graph.nodes.length - 1;
    let primStart = "BWI";

    // Maps
    const primMap = createRouteMap("#prim-map", graph, states);
    const kruskalMap = createRouteMap("#kruskal-map", graph, states);

    for (const m of [primMap, kruskalMap]) {
        m.airports
            .on("mouseenter", (event, d) => showTooltip(event,
                `<div class="tt-title">${d.id} &middot; ${d.city}</div><div>${d.name}</div>`))
            .on("mousemove", moveTooltip)
            .on("mouseleave", hideTooltip);
    }
    primMap.airports.style("cursor", "pointer").on("click", (event, d) => {
        primStart = d.id;
        runPrim();
        player.setMax(N, 0);
    });

    // Kruskal steps
    const kEvents = kruskal(graph.nodes, graph.edges);
    const kOrder = new Map();
    const kRejectAt = new Map();
    const kNodeOrder = new Map();
    const kMiles = [0];
    const kSkipped = [0];
    const kLargest = [1];
    {
        const parent = new Map(graph.nodes.map(n => [n.id, n.id]));
        const size = new Map(graph.nodes.map(n => [n.id, 1]));
        const find = x => (parent.get(x) === x ? x : find(parent.get(x)));
        let step = 0;
        let skipped = 0;
        let largest = 1;
        for (const ev of kEvents) {
            if (!ev.accepted) {
                skipped += 1;
                kRejectAt.set(ev.edge.id, step + 1);
                continue;
            }
            step += 1;
            kOrder.set(ev.edge.id, step);
            for (const v of [ev.edge.source, ev.edge.target]) {
                if (!kNodeOrder.has(v)) kNodeOrder.set(v, step);
            }
            const ra = find(ev.edge.source);
            const rb = find(ev.edge.target);
            parent.set(ra, rb);
            size.set(rb, size.get(ra) + size.get(rb));
            largest = Math.max(largest, size.get(rb));
            kMiles.push(kMiles[step - 1] + ev.edge.miles);
            kSkipped.push(skipped);
            kLargest.push(largest);
        }
    }
    const kSequence = kEvents.filter(e => e.accepted).map(e => e.edge);
    const kWork = [kEvents.sortWork, ...kEvents.filter(e => e.accepted).map(e => e.work)];
    const kTime = timeIt(() => kruskal(graph.nodes, graph.edges));

    // Prim steps
    let pOrder, pNodeOrder, pMiles, pSequence, pWork, pTime;
    function runPrim() {
        const added = prim(graph.nodes, graph.edges, primStart);
        pOrder = new Map(added.map((a, i) => [a.edge.id, i + 1]));
        pNodeOrder = new Map([[primStart, 0], ...added.map((a, i) => [a.to, i + 1])]);
        pMiles = [0];
        added.forEach((a, i) => pMiles.push(pMiles[i] + a.edge.miles));
        pSequence = added.map(a => a.edge);
        pWork = [added.startWork, ...added.map(a => a.work)];
        pTime = timeIt(() => prim(graph.nodes, graph.edges, primStart));
        drawLabels(primMap.labels, [graph.byId.get(primStart)]);
        drawOrderChart();
        drawWorkChart();
    }

    // Miles chart
    const cW = 960;
    const cH = 200;
    const cM = { top: 14, right: 90, bottom: 30, left: 72 };
    const chart = d3.select("#order-chart")
        .append("svg")
        .attr("viewBox", `0 0 ${cW} ${cH}`);

    const cx = d3.scaleLinear().domain([0, N]).range([cM.left, cW - cM.right]);
    const cy = d3.scaleLinear().range([cH - cM.bottom, cM.top]);
    const yAxisG = chart.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(${cM.left},0)`);
    const gridG = chart.append("g")
        .attr("class", "grid")
        .attr("transform", `translate(${cM.left},0)`);

    chart.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(0,${cH - cM.bottom})`)
        .call(d3.axisBottom(cx).ticks(10).tickSize(3));
    chart.append("text")
        .attr("class", "axis-title")
        .attr("x", cW - cM.right)
        .attr("y", cH - 2)
        .attr("text-anchor", "end")
        .text("Routes kept so far →");
    chart.append("text")
        .attr("class", "axis-title")
        .attr("x", cM.left + 6)
        .attr("y", cM.top + 4)
        .text("Total miles kept");

    const chartLines = chart.append("g");
    const marker = chart.append("line")
        .attr("class", "step-marker")
        .attr("y1", cM.top)
        .attr("y2", cH - cM.bottom);
    const markerDots = chart.append("g");

    const totalLine = d3.line()
        .x((d, i) => cx(i))
        .y(d => cy(d));

    function drawOrderChart() {
        const series = [
            { id: "prim", label: "Prim", color: PRIM_COLOR, totals: pMiles },
            { id: "kruskal", label: "Kruskal", color: KRUSKAL_COLOR, totals: kMiles }
        ];
        cy.domain([0, pMiles[N]]).nice();
        yAxisG.call(d3.axisLeft(cy).ticks(4).tickFormat(d => `${fmtMiles(d)} mi`).tickSize(3))
            .call(g => g.select(".domain").remove());
        gridG.call(d3.axisLeft(cy).ticks(4).tickSize(-(cW - cM.left - cM.right)).tickFormat(""))
            .call(g => g.select(".domain").remove());
        chartLines.selectAll("path")
            .data(series, d => d.id)
            .join("path")
            .attr("class", "order-line")
            .attr("stroke", d => d.color)
            .attr("d", d => totalLine(d.totals));

        const mid = d3.maxIndex(pMiles, (v, i) => v - kMiles[i]);
        const ends = series.map(s => ({ ...s, y: cy(s.totals[mid]) }))
            .sort((a, b) => a.y - b.y);
        if (ends[1].y - ends[0].y < 14) ends[1].y = ends[0].y + 14;
        chartLines.selectAll("text")
            .data(ends, d => d.id)
            .join("text")
            .attr("class", "end-label")
            .attr("fill", d => d.color)
            .attr("x", cx(mid) + 8)
            .attr("y", d => d.y + (d.id === "prim" ? -6 : 14))
            .text(d => d.label);

        const total = pMiles[N];
        d3.select("#order-note").html(
            `Kruskal grabs the shortest routes anywhere in the country first, so its total stays lower. Prim can only
             use routes that touch its network, so it sometimes has to take a longer one to reach the next airport.
             Yet both end at exactly <b>${fmtMiles(total)} miles</b>, the same minimum (about
             ${Math.round(100 * total / d3.sum(graph.edges, e => e.miles))}% of the miles in the full network).`);
    }

    chart.append("rect")
        .attr("class", "chart-overlay")
        .attr("x", cM.left)
        .attr("y", cM.top)
        .attr("width", cW - cM.left - cM.right)
        .attr("height", cH - cM.top - cM.bottom)
        .on("mousemove", event => {
            const k = Math.max(1, Math.min(N, Math.round(cx.invert(d3.pointer(event)[0]))));
            const p = pSequence[k - 1];
            const q = kSequence[k - 1];
            showTooltip(event, `<div class="tt-title">Route #${k}</div>
                <div><span class="swatch" style="background:${PRIM_COLOR}"></span>Prim: ${p.source}–${p.target}, ${fmtMiles(p.miles)} mi
                    <span class="muted">(total ${fmtMiles(pMiles[k])})</span></div>
                <div><span class="swatch" style="background:${KRUSKAL_COLOR}"></span>Kruskal: ${q.source}–${q.target}, ${fmtMiles(q.miles)} mi
                    <span class="muted">(total ${fmtMiles(kMiles[k])})</span></div>
                <div class="tt-hint">Click to jump to this step</div>`);
        })
        .on("mouseleave", hideTooltip)
        .on("click", event => {
            player.stop();
            const k = Math.max(1, Math.min(N, Math.round(cx.invert(d3.pointer(event)[0]))));
            player.setMax(N, k);
        });

    // Work chart
    const wW = 960;
    const wH = 200;
    const wM = { top: 14, right: 90, bottom: 30, left: 72 };
    const workSvg = d3.select("#work-chart")
        .append("svg")
        .attr("viewBox", `0 0 ${wW} ${wH}`);

    const wx = d3.scaleLinear().domain([0, N]).range([wM.left, wW - wM.right]);
    const wy = d3.scaleLinear().range([wH - wM.bottom, wM.top]);
    const workGrid = workSvg.append("g").attr("class", "grid").attr("transform", `translate(${wM.left},0)`);
    const workYAxis = workSvg.append("g").attr("class", "axis").attr("transform", `translate(${wM.left},0)`);
    workSvg.append("g")
        .attr("class", "axis")
        .attr("transform", `translate(0,${wH - wM.bottom})`)
        .call(d3.axisBottom(wx).ticks(10).tickSize(3));
    workSvg.append("text")
        .attr("class", "axis-title")
        .attr("x", wW - wM.right)
        .attr("y", wH - 2)
        .attr("text-anchor", "end")
        .text("Routes kept so far →");
    workSvg.append("text")
        .attr("class", "axis-title")
        .attr("x", wM.left + 6)
        .attr("y", wM.top + 4)
        .text("Work done so far (comparisons and checks)");

    const workLines = workSvg.append("g");
    const workMarker = workSvg.append("line")
        .attr("class", "step-marker")
        .attr("y1", wM.top)
        .attr("y2", wH - wM.bottom);
    const workDots = workSvg.append("g");
    const workLine = d3.line().x((d, i) => wx(i)).y(d => wy(d));
    const fmtWork = d3.format(",");

    function drawWorkChart() {
        const series = [
            { id: "prim", label: "Prim", color: PRIM_COLOR, work: pWork },
            { id: "kruskal", label: "Kruskal", color: KRUSKAL_COLOR, work: kWork }
        ];
        wy.domain([0, d3.max(series, s => s.work[N])]).nice();
        workYAxis.call(d3.axisLeft(wy).ticks(4).tickFormat(d3.format("~s")).tickSize(3))
            .call(g => g.select(".domain").remove());
        workGrid.call(d3.axisLeft(wy).ticks(4).tickSize(-(wW - wM.left - wM.right)).tickFormat(""))
            .call(g => g.select(".domain").remove());

        workLines.selectAll("path")
            .data(series, d => d.id)
            .join("path")
            .attr("class", "order-line")
            .attr("stroke", d => d.color)
            .attr("d", d => workLine(d.work));

        const ends = series.map(s => ({ ...s, y: wy(s.work[N]) })).sort((a, b) => a.y - b.y);
        if (ends[1].y - ends[0].y < 14) ends[1].y = ends[0].y + 14;
        workLines.selectAll("text")
            .data(ends, d => d.id)
            .join("text")
            .attr("class", "end-label")
            .attr("fill", d => d.color)
            .attr("x", wx(N) + 6)
            .attr("y", d => d.y + 4)
            .text(d => d.label);

        const row = (label, color, work, time) => `<tr>
            <td><span class="swatch" style="background:${color}"></span>${label}</td>
            <td class="num">${fmtWork(work)}</td>
            <td class="num">${time.toFixed(2)} ms</td></tr>`;
        d3.select("#work-stats").html(`
            <table class="work-table">
                <tr><th></th><th class="num">Work</th><th class="num">Time</th></tr>
                ${row("Prim", PRIM_COLOR, pWork[N], pTime)}
                ${row("Kruskal", KRUSKAL_COLOR, kWork[N], kTime)}
            </table>
            <p class="hint">Time: median of 30 runs in your browser.</p>`);

        const sortShare = Math.round(100 * kWork[0] / kWork[N]);
        d3.select("#work-note").html(
            `Kruskal does most of its work up front (<b>${sortShare}%</b> is sorting the routes).
             Prim spreads its work out, checking the airports waiting to join at every step.
             With fewer routes per airport, Kruskal has less to sort and usually wins.`);
    }

    function drawWorkMarker(k) {
        workMarker.attr("x1", wx(k)).attr("x2", wx(k));
        workDots.selectAll("circle")
            .data([
                { color: PRIM_COLOR, work: pWork[k] },
                { color: KRUSKAL_COLOR, work: kWork[k] }
            ])
            .join("circle")
            .attr("class", "marker-dot")
            .attr("r", 4.5)
            .attr("fill", d => d.color)
            .attr("cx", wx(k))
            .attr("cy", d => wy(d.work));
    }

    // Draw a step
    function render(k) {
        primMap.routes
            .classed("kept", d => (pOrder.get(d.id) ?? Infinity) <= k)
            .classed("newest", d => pOrder.get(d.id) === k);
        primMap.airports
            .classed("joined", d => (pNodeOrder.get(d.id) ?? Infinity) <= k)
            .classed("start", d => d.id === primStart);
        primMap.routes.filter(".kept").raise();
        primMap.routes.filter(".newest").raise();

        kruskalMap.routes
            .classed("kept", d => (kOrder.get(d.id) ?? Infinity) <= k)
            .classed("newest", d => kOrder.get(d.id) === k)
            .classed("rejected", d => kRejectAt.get(d.id) === k);
        kruskalMap.airports
            .classed("joined", d => (kNodeOrder.get(d.id) ?? Infinity) <= k);
        kruskalMap.routes.filter(".rejected").raise();
        kruskalMap.routes.filter(".kept").raise();
        kruskalMap.routes.filter(".newest").raise();

        const skippedNow = k > 0 ? kSkipped[k] - kSkipped[k - 1] : 0;
        d3.select("#prim-stats").html(statsHtml([
            ["Routes kept", `${k} / ${N}`],
            ["Total miles", fmtMiles(pMiles[k])],
            ["Airports in network", `${k + 1}`],
            ["Separate pieces", "1"]
        ]));
        d3.select("#kruskal-stats").html(statsHtml([
            ["Routes kept", `${k} / ${N}`],
            ["Total miles", fmtMiles(kMiles[k])],
            ["Largest piece", `${kLargest[k]} airports`],
            ["Skipped (loops)", `${kSkipped[k]}${skippedNow ? ` <span class="delta">+${skippedNow}</span>` : ""}`]
        ]));

        d3.select("#mst-step").text(`Step ${k} of ${N}`);
        drawWorkMarker(k);
        marker.attr("x1", cx(k)).attr("x2", cx(k));
        markerDots.selectAll("circle")
            .data([
                { color: PRIM_COLOR, miles: pMiles[k] },
                { color: KRUSKAL_COLOR, miles: kMiles[k] }
            ])
            .join("circle")
            .attr("class", "marker-dot")
            .attr("r", 4.5)
            .attr("fill", d => d.color)
            .attr("cx", cx(k))
            .attr("cy", d => cy(d.miles));
    }

    function statsHtml(items) {
        return items.map(([label, value]) =>
            `<div class="stat"><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div>`).join("");
    }

    // Skipped routes toggle
    d3.select("#show-rejected").on("change", function () {
        d3.select("#kruskal-map").classed("hide-rejected", !this.checked);
    });

    const player = createPlayer(
        { play: "mst-play", back: "mst-back", fwd: "mst-fwd", slider: "mst-slider", speed: "mst-speed" },
        render
    );

    runPrim();
    player.setMax(N, 0);
    return player;
}
