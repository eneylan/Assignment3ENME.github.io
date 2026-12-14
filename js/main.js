// Load data and start both views

Promise.all([
    d3.csv("data/airports.csv", d => ({ ...d, lat: +d.lat, lon: +d.lon })),
    d3.csv("data/routes.csv", d => ({ ...d, miles: +d.miles })),
    d3.json("data/states-10m.json")
]).then(([airports, routes, us]) => {
    const states = topojson.feature(us, us.objects.states);

    // Build the graph
    const projection = d3.geoAlbersUsa().fitSize([MAP_W, MAP_H], states);

    const nodes = airports
        .map(a => {
            const p = projection([a.lon, a.lat]);
            return p ? { id: a.iata, name: a.name, city: a.city, x: p[0], y: p[1] } : null;
        })
        .filter(Boolean);
    const byId = new Map(nodes.map(n => [n.id, n]));
    const edges = routes
        .filter(r => byId.has(r.source) && byId.has(r.target))
        .map((r, i) => ({ id: i, source: r.source, target: r.target, miles: r.miles }));

    const graph = { nodes, edges, byId, path: d3.geoPath(projection) };

    const players = {
        mst: initMstView(graph, states),
        sp: initDijkstraView(graph, states)
    };

    // Tabs
    d3.selectAll(".view-tabs .nav-link").on("click", function () {
        const view = this.dataset.view;
        d3.selectAll(".view-tabs .nav-link").classed("active", function () { return this.dataset.view === view; });
        d3.select("#view-mst").attr("hidden", view === "mst" ? null : true);
        d3.select("#view-sp").attr("hidden", view === "sp" ? null : true);
        Object.entries(players).forEach(([k, p]) => { if (k !== view) p.stop(); });
    });
});
