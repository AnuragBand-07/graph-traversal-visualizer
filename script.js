let graphData = {
    nodes: [
        { id: 'A', x: 400, y: 80 },
        { id: 'B', x: 200, y: 200 },
        { id: 'C', x: 600, y: 200 },
        { id: 'D', x: 100, y: 350 },
        { id: 'E', x: 300, y: 350 },
        { id: 'F', x: 500, y: 350 },
        { id: 'G', x: 700, y: 350 },
        { id: 'H', x: 400, y: 450 } // additional depth
    ],
    edges: [
        ['A', 'B'],
        ['A', 'C'],
        ['B', 'D'],
        ['B', 'E'],
        ['C', 'F'],
        ['C', 'G'],
        ['E', 'F'], // Cycle/cross-edge
        ['E', 'H'],
        ['F', 'H']
    ]
};

// Build adjacency list for fast lookups
let adjacencyList = {};

function buildAdjacencyList() {
    adjacencyList = {};
    graphData.nodes.forEach(n => { adjacencyList[n.id] = []; });
    graphData.edges.forEach(([u, v]) => {
        if (!adjacencyList[u]) adjacencyList[u] = [];
        if (!adjacencyList[v]) adjacencyList[v] = [];
        if (!adjacencyList[u].includes(v)) adjacencyList[u].push(v);
        if (!adjacencyList[v].includes(u)) adjacencyList[v].push(u); // Undirected graph
    });
}
buildAdjacencyList();

// DOM Elements
const svgEdgesLayer = document.getElementById('edges-layer');
const svgNodesLayer = document.getElementById('nodes-layer');
const btnBFS = document.getElementById('btn-bfs');
const btnDFS = document.getElementById('btn-dfs');
const btnReset = document.getElementById('btn-reset');
const speedSlider = document.getElementById('speed-slider');
const statusText = document.getElementById('status-text');
const edgeInput = document.getElementById('edge-input');
const btnUpdateGraph = document.getElementById('btn-update-graph');
const startNodeInput = document.getElementById('start-node-input');

let isAnimating = false;
let currentDelay = 500;

// Update Delay from Slider (1 to 100 mapped to 1500ms down to 100ms)
function updateSpeed() {
    const sliderVal = parseInt(speedSlider.value, 10);
    // Inverse relationship: higher slider value = faster speed = lower delay
    currentDelay = 1500 - ((sliderVal - 1) / 99) * 1400; 
}
speedSlider.addEventListener('input', updateSpeed);
updateSpeed();

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Render Graph
function renderGraph() {
    svgEdgesLayer.innerHTML = '';
    svgNodesLayer.innerHTML = '';

    // Render Edges
    graphData.edges.forEach(([u, v]) => {
        const nodeU = graphData.nodes.find(n => n.id === u);
        const nodeV = graphData.nodes.find(n => n.id === v);
        
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', nodeU.x);
        line.setAttribute('y1', nodeU.y);
        line.setAttribute('x2', nodeV.x);
        line.setAttribute('y2', nodeV.y);
        line.setAttribute('class', 'edge');
        line.setAttribute('id', `edge-${u}-${v}`);
        
        // Also add reversed id so we can find undirected edges easily
        line.dataset.pair = `edge-${v}-${u}`;
        
        svgEdgesLayer.appendChild(line);
    });

    // Render Nodes
    graphData.nodes.forEach(node => {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'node-group');
        g.setAttribute('id', `node-${node.id}`);
        // Transform purely for hover scaling origin if we needed to, 
        // though we use css transform-origin. We'll set css var for origin.
        g.style.transformOrigin = `${node.x}px ${node.y}px`;

        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', node.x);
        circle.setAttribute('cy', node.y);
        circle.setAttribute('r', 25);
        circle.setAttribute('class', 'node-circle');

        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', node.x);
        text.setAttribute('y', node.y);
        text.setAttribute('class', 'node-text');
        text.textContent = node.id;

        g.appendChild(circle);
        g.appendChild(text);
        svgNodesLayer.appendChild(g);
    });
}

function resetGraph() {
    const nodes = document.querySelectorAll('.node-group');
    nodes.forEach(n => {
        n.classList.remove('visited', 'visiting');
    });

    const edges = document.querySelectorAll('.edge');
    edges.forEach(e => {
        e.classList.remove('visited');
    });
    
    statusText.textContent = 'Graph reset. Ready to traverse.';
}

function setControlsDisabled(disabled) {
    btnBFS.disabled = disabled;
    btnDFS.disabled = disabled;
    btnReset.disabled = disabled;
    isAnimating = disabled;
}

function highlightNode(id, state) {
    const node = document.getElementById(`node-${id}`);
    if (!node) return;
    
    if (state === 'visiting') {
        node.classList.add('visiting');
        node.classList.remove('visited');
    } else if (state === 'visited') {
        node.classList.remove('visiting');
        node.classList.add('visited');
    }
}

function highlightEdge(u, v) {
    const edge1 = document.getElementById(`edge-${u}-${v}`);
    const edge2 = document.querySelector(`[data-pair='edge-${u}-${v}']`);
    if (edge1) edge1.classList.add('visited');
    if (edge2) edge2.classList.add('visited');
}

// algorithms 
async function startBFS() {
    if (isAnimating) return;
    setControlsDisabled(true);
    resetGraph();

    statusText.textContent = 'Starting Breadth-First Search...';
    await sleep(currentDelay);

    let startNode = startNodeInput.value.trim();
    if (startNode !== "") {
        if (!adjacencyList[startNode]) {
            statusText.textContent = `Error: Node '${startNode}' not found!`;
            setControlsDisabled(false);
            return;
        }
    } else {
        startNode = graphData.nodes.length > 0 ? graphData.nodes[0].id : null;
    }
    
    if (!startNode) {
        setControlsDisabled(false);
        return;
    }
    
    const queue = [startNode];
    const visited = new Set([startNode]);
    
    // To track where we came from to highlight edges
    const parents = { [startNode]: null }; 

    while (queue.length > 0) {
        const u = queue.shift();
        
        statusText.textContent = `Visiting Node ${u}`;
        highlightNode(u, 'visiting');
        
        if (parents[u]) {
            highlightEdge(parents[u], u);
        }

        await sleep(currentDelay);
        highlightNode(u, 'visited');

        // Explore neighbors
        // Sort for deterministic traversal order based on ID
        const neighbors = [...adjacencyList[u]].sort(); 
        
        for (let v of neighbors) {
            if (!visited.has(v)) {
                visited.add(v);
                parents[v] = u;
                queue.push(v);
            }
        }
    }

    statusText.textContent = 'BFS Complete.';
    setControlsDisabled(false);
}

async function startDFS() {
    if (isAnimating) return;
    setControlsDisabled(true);
    resetGraph();

    statusText.textContent = 'Starting Depth-First Search...';
    await sleep(currentDelay);

    let startNode = startNodeInput.value.trim();
    if (startNode !== "") {
        if (!adjacencyList[startNode]) {
            statusText.textContent = `Error: Node '${startNode}' not found!`;
            setControlsDisabled(false);
            return;
        }
    } else {
        startNode = graphData.nodes.length > 0 ? graphData.nodes[0].id : null;
    }
    
    if (!startNode) {
        setControlsDisabled(false);
        return;
    }
    
    const visited = new Set();
    
    async function dfsUtil(u, parent) {
        visited.add(u);
        
        statusText.textContent = `Visiting Node ${u}`;
        highlightNode(u, 'visiting');
        
        if (parent) {
            highlightEdge(parent, u);
        }
        
        await sleep(currentDelay);
        highlightNode(u, 'visited');
        
        const neighbors = [...adjacencyList[u]].sort();
        for (let v of neighbors) {
            if (!visited.has(v)) {
                await dfsUtil(v, u);
            }
        }
    }

    await dfsUtil(startNode, null);

    statusText.textContent = 'DFS Complete.';
    setControlsDisabled(false);
}

// Event Listeners
btnBFS.addEventListener('click', startBFS);
btnDFS.addEventListener('click', startDFS);
btnReset.addEventListener('click', () => {
    if (!isAnimating) resetGraph();
});

function applyCustomGraph() {
    if (isAnimating) return;
    const text = edgeInput.value.trim();
    if (!text) return;

    const lines = text.split('\n');
    const edges = [];
    const uniqueNodes = new Set();

    lines.forEach(line => {
        const parts = line.trim().split(/[\s,]+/); // Split by space or comma
        if (parts.length >= 2) {
            edges.push([parts[0], parts[1]]);
            uniqueNodes.add(parts[0]);
            uniqueNodes.add(parts[1]);
        }
    });

    const nodesArray = Array.from(uniqueNodes).sort();
    const numNodes = nodesArray.length;
    if (numNodes === 0) return;

    // Build temporary adjacency list for layout calculation
    const tempAdjacencyList = {};
    nodesArray.forEach(n => { tempAdjacencyList[n] = []; });
    edges.forEach(([u, v]) => {
        if (!tempAdjacencyList[u].includes(v)) tempAdjacencyList[u].push(v);
        if (!tempAdjacencyList[v].includes(u)) tempAdjacencyList[v].push(u);
    });

    const layerGroups = [];
    const visitedLayout = new Set();
    
    // Group nodes by BFS layers for clean hierarchical layout
    nodesArray.forEach(startNode => {
        if (!visitedLayout.has(startNode)) {
            const queue = [[startNode, 0]];
            visitedLayout.add(startNode);
            
            while(queue.length > 0) {
                const [node, layer] = queue.shift();
                
                if(!layerGroups[layer]) layerGroups[layer] = [];
                layerGroups[layer].push(node);
                
                const neighbors = [...tempAdjacencyList[node]].sort();
                for (let v of neighbors) {
                    if (!visitedLayout.has(v)) {
                        visitedLayout.add(v);
                        queue.push([v, layer + 1]);
                    }
                }
            }
        }
    });

    const width = 800;
    const height = 500;
    const numLayers = layerGroups.length;
    
    const nodes = [];
    layerGroups.forEach((group, layerIndex) => {
        const numNodesInLayer = group.length;
        group.sort(); // Sort alphanumerically for consistent ordering

        group.forEach((nodeId, nodeIndex) => {
            const x = width * ((nodeIndex + 1) / (numNodesInLayer + 1));
            // Vertically center with top/bottom padding
            const yOffset = (height * 0.8) / Math.max(1, numLayers - 1);
            const y = numLayers === 1 ? height / 2 : (height * 0.1) + (layerIndex * yOffset);
            
            nodes.push({ id: nodeId, x, y });
        });
    });

    graphData.nodes = nodes;
    graphData.edges = edges;
    buildAdjacencyList();
    
    // Clear the start node input if it's no longer in the graph
    const currentStart = startNodeInput.value.trim();
    if (currentStart !== "" && !adjacencyList[currentStart]) {
        startNodeInput.value = "";
    }
    
    resetGraph();
    renderGraph();
    statusText.textContent = 'Custom graph applied. Ready to traverse.';
}

btnUpdateGraph.addEventListener('click', applyCustomGraph);

// Initialize
if (edgeInput) {
    edgeInput.value = graphData.edges.map(e => e.join(' ')).join('\n');
}
renderGraph();
