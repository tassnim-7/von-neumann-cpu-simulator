import { assemble, decodeWord } from "./assembler.js";
import { VonNeumannCPU } from "./cpu.js";

const PRESETS = {
    add: `; ADD two numbers stored at the end of RAM
LDI 7       ; ACC = 7
STA 14      ; RAM[14] = 7
LDI 5       ; ACC = 5
STA 15      ; RAM[15] = 5
LDA 14      ; ACC = RAM[14]
ADD 15      ; ACC = ACC + RAM[15]
STA 13      ; RAM[13] = 12
HLT`,
    countdown: `; Countdown from 3 to 0 using JNZ
LDI 3       ; ACC = 3
STA 15      ; counter at RAM[15]
LDI 1       ; ACC = 1 (step)
STA 14      ; step at RAM[14]
LDA 15      ; loop start (addr 4): load counter
SUB 14      ; ACC = ACC - 1
STA 15      ; save updated counter
JNZ 4       ; if ACC != 0, jump back to addr 4
HLT`
};

const SPEED_MIN = 150;
const SPEED_MAX = 1400;

const cpu = new VonNeumannCPU(16);
let timerId = null;
let lastAssembledRam = new Array(16).fill(0);
let dataAddrs = new Set();   // addresses written with DAT
let programLength = 0;        // number of assembled lines

const editorEl = document.getElementById("editor");
const presetSelectEl = document.getElementById("presetSelect");
const statusMsgEl = document.getElementById("statusMsg");
const phaseTextEl = document.getElementById("phaseText");
const cycleTextEl = document.getElementById("cycleText");
const haltedTextEl = document.getElementById("haltedText");
const registersBoxEl = document.getElementById("registersBox");
const traceLogEl = document.getElementById("traceLog");
const ramBodyEl = document.getElementById("ramBody");
const speedRangeEl = document.getElementById("speedRange");
const runBtnEl = document.getElementById("runBtn");

// The slider shows "speed": right = faster = shorter delay.
function getDelay() {
    const value = Number.parseInt(speedRangeEl.value, 10);
    return SPEED_MIN + SPEED_MAX - value;
}

function stopAutoRun() {
    if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
    }
    runBtnEl.textContent = "Run";
}

function setStatus(message, isError = false) {
    statusMsgEl.textContent = message;
    statusMsgEl.className = isError ? "status error" : "status";
}

function renderRegisters() {
    const regs = [
        ["PC", cpu.PC],
        ["MAR", cpu.MAR],
        ["MDR", cpu.MDR],
        ["IR", `0x${cpu.IR.toString(16).padStart(3, "0")}`],
        ["ACC", cpu.ACC],
        ["Z", cpu.Z ? "1" : "0"]
    ];

    registersBoxEl.innerHTML = "";
    for (const [name, value] of regs) {
        const card = document.createElement("div");
        card.className = cpu.lastChanged.includes(name) ? "reg-card highlight" : "reg-card";
        card.innerHTML = `<span>${name}</span><strong>${value}</strong>`;
        registersBoxEl.appendChild(card);
    }
}

function renderTrace() {
    traceLogEl.innerHTML = "";
    for (const message of cpu.trace) {
        const li = document.createElement("li");
        li.textContent = message;
        traceLogEl.appendChild(li);
    }
}

function renderRam() {
    ramBodyEl.innerHTML = "";
    const memoryTouched = cpu.lastChanged.includes("MAR") || cpu.lastChanged.includes("MDR");

    for (let addr = 0; addr < cpu.ramSize; addr++) {
        const word = cpu.ram[addr];
        const decoded = decodeWord(word);
        const tr = document.createElement("tr");

        if (addr === cpu.PC && !cpu.halted) {
            tr.classList.add("pc-row");
        }
        if (addr === cpu.MAR && memoryTouched) {
            tr.classList.add("mar-row");
        }

        const addrHex = `0x${addr.toString(16).padStart(2, "0")}`;
        const hex = `0x${word.toString(16).padStart(3, "0")}`;
        const isData = dataAddrs.has(addr) || addr >= programLength;
        const label = isData
            ? `DATA ${word}`
            : `${decoded.mnemonic} ${decoded.operand} (val: ${word})`;
        tr.innerHTML = `<td>${addrHex}</td><td>${hex}</td><td>${label}</td>`;
        ramBodyEl.appendChild(tr);
    }
}

function render() {
    phaseTextEl.textContent = cpu.phase;
    cycleTextEl.textContent = String(cpu.cycles);
    haltedTextEl.textContent = String(cpu.halted);
    renderRegisters();
    renderTrace();
    renderRam();
}

function handleAssemble() {
    stopAutoRun();
    const result = assemble(editorEl.value, cpu.ramSize);

    if (result.errors.length > 0) {
        setStatus(result.errors[0], true);
        return;
    }

    lastAssembledRam = result.ram.slice();
    dataAddrs = new Set(result.dataAddresses);
    programLength = result.instructionCount;
    cpu.reset(lastAssembledRam);
    setStatus(`Assembled ${result.instructionCount} line(s) into RAM.`);
    render();
}

function handleStep() {
    const outcome = cpu.step();
    if (!outcome.ok) {
        stopAutoRun();
        setStatus(outcome.reason || "Execution stopped.", true);
    } else if (cpu.halted) {
        stopAutoRun();
        setStatus(`Halted after ${cpu.cycles} cycles. ACC = ${cpu.ACC}.`);
    } else {
        setStatus(`Phase: ${outcome.phase}`);
    }
    render();
}

function toggleRun() {
    if (timerId !== null) {
        stopAutoRun();
        setStatus("Paused.");
        return;
    }

    if (cpu.halted) {
        setStatus("CPU is halted. Click Reset or Assemble first.", true);
        return;
    }

    runBtnEl.textContent = "Pause";
    timerId = window.setInterval(handleStep, getDelay());
}

function handleReset() {
    stopAutoRun();
    cpu.reset(lastAssembledRam);
    setStatus("CPU reset to address 0.");
    render();
}

document.getElementById("assembleBtn").addEventListener("click", handleAssemble);
document.getElementById("stepBtn").addEventListener("click", handleStep);
runBtnEl.addEventListener("click", toggleRun);
document.getElementById("resetBtn").addEventListener("click", handleReset);

// Apply a new speed immediately while running.
speedRangeEl.addEventListener("input", () => {
    if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = window.setInterval(handleStep, getDelay());
    }
});

presetSelectEl.addEventListener("change", () => {
    editorEl.value = PRESETS[presetSelectEl.value] || PRESETS.add;
    handleAssemble();
});

editorEl.value = PRESETS.add;
handleAssemble();
