const state = {
    gates: {},
    connections: []
};

let nextId = 1;

const workspace = document.getElementById("workspace");
const svgLayer = document.getElementById("svg-layer");
const toolbar = document.getElementById("toolbar");
const clearBoardBtn = document.getElementById("clear-board");

let draggingNode = null;
let offsetX = 0;
let offsetY = 0;
let activeSrcPin = null; 


toolbar.addEventListener("click", (e) => {
    const type = e.target.getAttribute("data-type");
    if (type) {
        createGateNode(type, 100, 100);
    }
});

clearBoardBtn.addEventListener("click", clearBoard);


function createGateNode(type, x, y) {
    const id = `gate-${nextId++}`;
    
    let inputCount = 0;
    if (type === "AND" || type === "OR") inputCount = 2;
    if (type === "NOT" || type === "OUTPUT") inputCount = 1;

    state.gates[id] = {
        id: id,
        type: type,
        x: x,
        y: y,
        inputs: Array(inputCount).fill(0),
        output: 0
    };

    const node = document.createElement("div");
    node.className = "gate-node";
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    node.setAttribute("data-id", id);
    node.setAttribute("data-type", type);

    if (inputCount === 2) {
        node.innerHTML += `<div class="pin pin-input pin-input-0" data-index="0"></div>`;
        node.innerHTML += `<div class="pin pin-input pin-input-1" data-index="1"></div>`;
    } else if (inputCount === 1) {
        node.innerHTML += `<div class="pin pin-input pin-input-single" data-index="0"></div>`;
    }

    let bodyContent = "";
    if (type === "INPUT") bodyContent = `<button class="switch-btn">OFF</button>`;
    else if (type === "OUTPUT") bodyContent = `<div class="bulb"></div>`;
    else if (type === "AND") bodyContent = "&amp;";
    else if (type === "OR") bodyContent = "OR";
    else if (type === "NOT") bodyContent = "NOT";

    
    node.innerHTML += `
        <div class="gate-header">
            ${type}
            <span class="delete-btn" data-id="${id}">&times;</span>
        </div>
        <div class="gate-body">${bodyContent}</div>
    `;

    if (type !== "OUTPUT") {
        node.innerHTML += `<div class="pin pin-output"></div>`;
    }

    node.addEventListener("mousedown", startDragNode);
    workspace.appendChild(node);
    
    evaluateCircuit();
}


function deleteGateNode(id) {

    state.connections = state.connections.filter(conn => conn.sourceId !== id && conn.targetId !== id);

   
    delete state.gates[id];

   
    const nodeEl = workspace.querySelector(`.gate-node[data-id="${id}"]`);
    if (nodeEl) nodeEl.remove();

   
    evaluateCircuit();
}


function startDragNode(e) {
    if (e.target.classList.contains("pin") || e.target.classList.contains("switch-btn") || e.target.classList.contains("delete-btn")) return;

    draggingNode = e.currentTarget;
    const rect = draggingNode.getBoundingClientRect();
    
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;

    document.addEventListener("mousemove", dragNode);
    document.addEventListener("mouseup", stopDragNode);
}

function dragNode(e) {
    if (!draggingNode) return;

    const workspaceRect = workspace.getBoundingClientRect();
    let x = e.clientX - workspaceRect.left - offsetX;
    let y = e.clientY - workspaceRect.top - offsetY;

    draggingNode.style.left = `${x}px`;
    draggingNode.style.top = `${y}px`;

    const id = draggingNode.getAttribute("data-id");
    state.gates[id].x = x;
    state.gates[id].y = y;

    drawWires();
}

function stopDragNode() {
    draggingNode = null;
    document.removeEventListener("mousemove", dragNode);
    document.removeEventListener("mouseup", stopDragNode);
}


workspace.addEventListener("click", (e) => {
    
    if (e.target.classList.contains("delete-btn")) {
        const id = e.target.getAttribute("data-id");
        deleteGateNode(id);
        return; 
    }

    
    if (e.target.classList.contains("switch-btn")) {
        const nodeEl = e.target.closest(".gate-node");
        const id = nodeEl.getAttribute("data-id");
        const gateData = state.gates[id];

        gateData.output = gateData.output === 1 ? 0 : 1;
        
        if (gateData.output === 1) {
            e.target.textContent = "ON";
            e.target.classList.add("active");
        } else {
            e.target.textContent = "OFF";
            e.target.classList.remove("active");
        }

        evaluateCircuit();
    }

  
    if (e.target.classList.contains("pin")) {
        const nodeEl = e.target.closest(".gate-node");
        const gateId = nodeEl.getAttribute("data-id");

        if (e.target.classList.contains("pin-output")) {
            activeSrcPin = { gateId: gateId };
            e.target.style.borderColor = "var(--signal-on)";
        } 
        else if (e.target.classList.contains("pin-input") && activeSrcPin) {
            const inputIndex = parseInt(e.target.getAttribute("data-index"));

            if (activeSrcPin.gateId !== gateId) {
                state.connections = state.connections.filter(conn => !(conn.targetId === gateId && conn.targetInput === inputIndex));

                state.connections.push({
                    sourceId: activeSrcPin.gateId,
                    targetId: gateId,
                    targetInput: inputIndex
                });

                activeSrcPin = null;
                document.querySelectorAll(".pin").forEach(p => p.style.borderColor = "");

                evaluateCircuit();
            }
        }
    } else {
        if (activeSrcPin) {
            activeSrcPin = null;
            document.querySelectorAll(".pin").forEach(p => p.style.borderColor = "");
        }
    }
});


function evaluateCircuit() {
    for (let id in state.gates) {
        if (state.gates[id].type !== "INPUT") {
            state.gates[id].inputs.fill(0);
        }
    }

    const iterations = Object.keys(state.gates).length;
    for (let i = 0; i < iterations; i++) {
        state.connections.forEach(conn => {
            const sourceGate = state.gates[conn.sourceId];
            const targetGate = state.gates[conn.targetId];
            if (sourceGate && targetGate) {
                targetGate.inputs[conn.targetInput] = sourceGate.output;
            }
        });

        for (let id in state.gates) {
            const gate = state.gates[id];
            if (gate.type === "AND") {
                gate.output = (gate.inputs[0] === 1 && gate.inputs[1] === 1) ? 1 : 0;
            } else if (gate.type === "OR") {
                gate.output = (gate.inputs[0] === 1 || gate.inputs[1] === 1) ? 1 : 0;
            } else if (gate.type === "NOT") {
                gate.output = gate.inputs[0] === 0 ? 1 : 0;
            } else if (gate.type === "OUTPUT") {
                gate.output = gate.inputs[0];
            }
        }
    }

    updateUIStates();
    drawWires();
}

function updateUIStates() {
    for (let id in state.gates) {
        const gate = state.gates[id];
        const nodeEl = workspace.querySelector(`.gate-node[data-id="${id}"]`);
        if (!nodeEl) continue;

        if (gate.type === "OUTPUT") {
            const bulb = nodeEl.querySelector(".bulb");
            if (gate.output === 1) bulb.classList.add("active");
            else bulb.classList.remove("active");
        }
    }
}


function drawWires() {
    svgLayer.innerHTML = "";

    state.connections.forEach(conn => {
        const srcGate = state.gates[conn.sourceId];
        const tgtGate = state.gates[conn.targetId];

        const srcNodeEl = workspace.querySelector(`.gate-node[data-id="${conn.sourceId}"]`);
        const tgtNodeEl = workspace.querySelector(`.gate-node[data-id="${conn.targetId}"]`);

        if (!srcNodeEl || !tgtNodeEl) return;

        const srcPin = srcNodeEl.querySelector(".pin-output");
        let tgtPin;
        
      
        if (tgtGate.type === "AND" || tgtGate.type === "OR") {
            tgtPin = workspace.querySelector(`.gate-node[data-id="${conn.targetId}"] .pin-input-${conn.targetInput}`);
        } else {
            tgtPin = workspace.querySelector(`.gate-node[data-id="${conn.targetId}"] .pin-input-single`);
        }

        if (!srcPin || !tgtPin) return;

        const x1 = srcGate.x + srcPin.offsetLeft + 6;
        const y1 = srcGate.y + srcPin.offsetTop + 6;
        const x2 = tgtGate.x + tgtPin.offsetLeft + 6;
        const y2 = tgtGate.y + tgtPin.offsetTop + 6;

        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", x1);
        line.setAttribute("y1", y1);
        line.setAttribute("x2", x2);
        line.setAttribute("y2", y2);
        line.setAttribute("class", `wire ${srcGate.output === 1 ? 'active' : ''}`);

        svgLayer.appendChild(line);
    });
}

function clearBoard() {
    state.gates = {};
    state.connections = [];
    nextId = 1;
    svgLayer.innerHTML = "";
    const nodes = workspace.querySelectorAll(".gate-node");
    nodes.forEach(n => n.remove());
}