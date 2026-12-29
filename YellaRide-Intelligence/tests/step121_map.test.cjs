const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const path = require("node:path");
const page = require("node:fs").readFileSync(
    path.join(__dirname, "../app/route_optimization/visualization/index.html"), "utf8"
);
const script = page.split("<script>")[1].split("</script>")[0];

test("select by card and path, retain the recommendation and reset on retry", async () => {
    const elements = {};
    const element = () => ({
        value: "1", style: {}, dataset: {}, children: [],
        appendChild(child) { this.children.push(child); },
        replaceChildren() { this.children = []; },
        addEventListener(name, fn) { this[name] = fn; },
        setAttribute(name, value) { this[name] = value; },
        classList: {toggle() {}}
    });
    const document = {
        createElement: element,
        getElementById(id) { return elements[id] ??= element(); }
    };
    const lines = [];
    const L = {
        map: () => ({setView(){return this;}, fitBounds(){}}),
        featureGroup: () => ({
            addTo(){return this;}, clearLayers(){lines.length = 0;},
            addLayer(line){lines.push(line);}, getBounds(){return {isValid:()=>true};}
        }),
        tileLayer: () => ({addTo(){}}),
        circleMarker: () => ({bindTooltip(){return this;}, addTo(){}}),
        geoJSON: (feature, options) => ({
            feature, options, on(name, fn){this[name] = fn;},
            setStyle(style){this.style = style;}, bringToFront(){}
        })
    };
    const features = ["osrm", "ors"].map((provider, i) => ({
        properties: {provider, selected: !i, route_id: provider + i,
            distance_meters: 5000, duration_seconds: 300, effective_duration_seconds: 360},
        geometry: {type:"LineString", coordinates:[[83,17],[83.2,17.2+i],[83.5,17.5]]}
    }));
    const fetch = async () => ({ok:true, json:async()=>({features, metadata:{total_routes:features.length}})});
    vm.runInNewContext(script, {document, L, fetch});
    await elements.optimizeButton.click();
    const cards = elements.routeResults.children;
    assert.equal(lines.length, 2);
    assert.notEqual(lines[0].options.style.color, lines[1].options.style.color);
    cards[1].click();
    assert.equal(elements.active.dataset.routeId, "ors1");
    assert.match(elements.active.textContent, /ORS.*5.00 km.*6.0 min/);
    assert.match(cards[0].children[0].textContent, /Recommended/);
    assert.ok(lines[1].style.weight > lines[0].style.weight);
    lines[0].click();
    assert.equal(cards[0]["aria-pressed"], "true");
    cards[1].click();
    features.pop();
    await elements.optimizeButton.click();
    assert.equal(elements.active.dataset.routeId, "osrm0");
    assert.equal(lines.length, 1);
    features.pop();
    await elements.optimizeButton.click();
    assert.equal(lines.length, 0);
    assert.equal(elements.active.dataset.routeId, undefined);
    assert.match(elements.status.textContent, /No road routes/);
});
