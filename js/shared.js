// Shared helpers: route map, tooltip, player controls

const MAP_W = 960;
const MAP_H = 560;

// Route map
function createRouteMap(selector, graph, states) {
    const svg = d3.select(selector)
        .append("svg")
        .attr("viewBox", `0 0 ${MAP_W} ${MAP_H}`)
        .attr("role", "img");

    svg.append("g")
        .selectAll("path")
        .data(states.features)
        .join("path")
        .attr("class", "state")
        .attr("d", graph.path);

    const routes = svg.append("g")
        .attr("class", "routes")
        .selectAll("line")
        .data(graph.edges, d => d.id)
        .join("line")
        .attr("class", "route")
        .attr("x1", d => graph.byId.get(d.source).x)
        .attr("y1", d => graph.byId.get(d.source).y)
        .attr("x2", d => graph.byId.get(d.target).x)
        .attr("y2", d => graph.byId.get(d.target).y);

    const overlay = svg.append("g").attr("class", "overlay-layer");

    const airports = svg.append("g")
        .selectAll("circle")
        .data(graph.nodes, d => d.id)
        .join("circle")
        .attr("class", "airport")
        .attr("cx", d => d.x)
        .attr("cy", d => d.y)
        .attr("r", 3);

    const labels = svg.append("g").attr("class", "labels");

    return { svg, routes, airports, overlay, labels };
}

function drawLabels(labelLayer, nodes) {
    labelLayer.selectAll("text")
        .data(nodes, d => d.id)
        .join("text")
        .attr("class", "airport-label")
        .attr("x", d => d.x + 7)
        .attr("y", d => d.y - 6)
        .text(d => d.id);
}

// Tooltip
const tooltip = d3.select("#tooltip");

function showTooltip(event, html) {
    tooltip.style("display", "block").html(html);
    moveTooltip(event);
}

function moveTooltip(event) {
    const tw = 240;
    const left = event.pageX + 14 + tw > window.scrollX + window.innerWidth
        ? event.pageX - tw - 14
        : event.pageX + 14;
    tooltip.style("left", `${left}px`).style("top", `${event.pageY + 14}px`);
}

function hideTooltip() {
    tooltip.style("display", "none");
}

// Player controls
function createPlayer(ids, onChange) {
    let step = 0;
    let max = 0;
    let timer = null;

    const slider = d3.select(`#${ids.slider}`);
    const playBtn = d3.select(`#${ids.play}`);

    function go(s) {
        step = Math.max(0, Math.min(max, s));
        slider.property("value", step);
        onChange(step);
    }

    function stop() {
        if (timer) timer.stop();
        timer = null;
        playBtn.html("&#9654; Play");
    }

    function play() {
        if (step >= max) go(0);
        playBtn.html("&#10074;&#10074; Pause");
        const delay = +d3.select(`#${ids.speed}`).property("value");
        timer = d3.interval(() => {
            if (step >= max) {
                stop();
            } else {
                go(step + 1);
            }
        }, delay);
    }

    playBtn.on("click", () => (timer ? stop() : play()));
    d3.select(`#${ids.back}`).on("click", () => { stop(); go(step - 1); });
    d3.select(`#${ids.fwd}`).on("click", () => { stop(); go(step + 1); });
    slider.on("input", function () { stop(); go(+this.value); });
    d3.select(`#${ids.speed}`).on("change", () => { if (timer) { stop(); play(); } });

    return {
        setMax(n, startAt = 0) {
            stop();
            max = n;
            slider.attr("max", n);
            go(startAt);
        },
        stop,
        get step() { return step; }
    };
}

const fmtMiles = d3.format(",.0f");
