import { assemble, decodeWord } from "../assembler";
import { VonNeumannCPU } from "./cpu";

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

const cpu = new VonNeumannCPU(16);
let timerId = null;
let lastAssembledRam = new Array(16).fill(0);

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

function stopAutoRun() {
    if (timerId !== null) {
        window.clearInterval(timerId);
        timerId= null;
        document.getElementById("runBtn").textContent = "Run";
    }
}

function setStatus(message, isError = false) {
    statusMsgEl.textContent = message;
    speedRangeEl.className = isError ? "status error" : "status";
}

function render() {
    phaseTextEl.textContent= cpu.phase;
    cycleTextEl.textContent= String(cpu.cycles);
    haltedTextEl.textContent= String(cpu.halted);

    const regs = [
        ["PC", cpu.PC],
        ["MAR", cpu.MAR],
        ["MDR", cpu.MDR],
        ["IR", `0x${cpu.IR.toString(16).padStart(3, "0")}`],
        ["ACC", cpu.ACC],
        ["Z", cpu.Z ? "1" : "0"]
    ];

    registersBoxEl.innerHTML="";
    let rIndex = 0;
    while (rIndex < regs.length) {
        const [name, value] = regs[rIndex];
        const card = document.createElement("div");
        const isHighlighted = cpu.lastChanged.includes(name);
        card.className = isHighlighted ? "reg-card highlight" : "reg-card";
        card.innerHTML = `<span>${name}</span><strong>${value}</strong>`;
        registersBoxEl.appendChild(card);
        rIndex= rIndex +1;
    }

    traceLogEl.innerHTML = "";
    let addr = 0;
    while (addr < cpu.ramSize) {
        const word = cpu.ram[addr];
        const decoded = decodeWord(word);
        const tr = document.createElement("tr");

        if (addr === cpu.PC && !cpu.halted) {
            tr.classList.add("mar-row");
        }

        const hex = `0x${word.toString(16).padStart(3, "0")}`;
        const label = `${decoded.mnemonic} ${decoded.operand} (val: ${word})`;
        tr.innerHTML = `<td>${addr}</td><td>${hex}</td><td>${label}</td>`;
        ramBodyEl.appendChild(tr);
        addr= addr +1;
    }
}

function handleAssemble() {
    stopAutoRun();
    const result = assemble(editorEl.value, cpu.ramSize);

    if (result.errors.length >0) {
        setStatus(result.errors[0], true);
        return;
    }

    lastAssembledRam = result.ram.slice();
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
        setStatus("Paused. ");
        return;
    }

    if (cpu.halted) {
        setStatus("CPU is halted. Click Reset or Assemble first.", true);
        return;
    }

    const delay = Number.parseInt(speedRangeEl.value, 10);
    document.getElementById("runBtn").textContent= "Pause";
    timerId = window.setInterval(handleStep, delay);
}

function handleReset() {
    stopAutoRun();
    cpu.reset(lastAssembledRam);
    setStatus("CPU reset to address 0.");
    render();
}

document.getElementById("assebleBtn").addEventListener("click", handleAssemble);
document.getElementById("stepBtn").addEventListener("click", handleStep);
document.getElementById("runBtn").addEventListener("click", toggleRun);
document.getElementById("resetBtn").addEventListener("click", handleReset);

presetSelectEl.addEventListener("change", () => {
    editorEl.value = PRESETS[presetSelectEl.value] || PRESETS.add;
    handleAssemble();
});

editorEl.value = PRESETS.add;
handleAssemble();