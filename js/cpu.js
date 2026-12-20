import { decodeWord } from "./assembler.js";

const ACC_MASK = 0xff; // accumulator is 8 bits

const hex2 = (n) => `0x${n.toString(16).padStart(2, "0")}`;

export class VonNeumannCPU {
    constructor(ramSize = 16) {
        this.ramSize = ramSize;
        this.reset();
    }

    reset(programRam = null) {
        this.ram = new Array(this.ramSize).fill(0);

        if (Array.isArray(programRam)) {
            for (let i = 0; i < this.ramSize && i < programRam.length; i++) {
                this.ram[i] = programRam[i];
            }
        }

        this.PC = 0;
        this.MAR = 0;
        this.MDR = 0;
        this.IR = 0;
        this.ACC = 0;
        this.Z = true;
        this.phase = "FETCH";
        this.cycles = 0;
        this.halted = false;
        this.error = null;
        this.lastChanged = [];
        this.trace = [];
    }

    setACC(value) {
        this.ACC = value & ACC_MASK; // wraps on overflow / negative results
        this.Z = this.ACC === 0;
    }

    recordTrace(message) {
        this.trace.unshift(message);
        if (this.trace.length > 60) {
            this.trace.pop();
        }
    }

    fail(reason) {
        this.halted = true;
        this.error = reason;
        this.phase = "HALTED";
        this.recordTrace(`ERROR: ${reason}`);
        return { ok: false, reason };
    }

    step() {
        this.lastChanged = [];

        if (this.halted) {
            return { ok: false, reason: "CPU is halted." };
        }

        if (this.phase === "FETCH") {
            if (this.PC < 0 || this.PC >= this.ramSize) {
                return this.fail(`PC out of bounds: ${this.PC}`);
            }
            this.MAR = this.PC;
            this.MDR = this.ram[this.MAR];
            this.IR = this.MDR;
            this.PC = this.PC + 1;
            this.phase = "DECODE";
            this.lastChanged = ["MAR", "MDR", "IR", "PC"];
            this.recordTrace(`FETCH: IR = RAM[${hex2(this.MAR)}]`);
            return { ok: true, phase: "FETCH" };
        }

        if (this.phase === "DECODE") {
            const decoded = decodeWord(this.IR);
            this.MAR = decoded.operand;
            this.phase = "EXECUTE";
            this.lastChanged = ["MAR"];
            this.recordTrace(`DECODE: ${decoded.mnemonic} ${decoded.operand}`);
            return { ok: true, phase: "DECODE", decoded };
        }

        // EXECUTE phase
        const decoded = decodeWord(this.IR);
        const addr = decoded.operand;
        this.cycles++;
        const tag = `EXEC #${this.cycles}`;

        // Instructions that read or write RAM need a valid address.
        const usesRam = [0x1, 0x2, 0x3, 0x4].includes(decoded.opcode);
        if (usesRam && addr >= this.ramSize) {
            return this.fail(`Memory access out of bounds: ${addr}`);
        }

        switch (decoded.opcode) {
            case 0x0: // HLT
                this.halted = true;
                this.phase = "HALTED";
                this.lastChanged = [];
                this.recordTrace(`${tag}: HLT`);
                return { ok: true, phase: "EXECUTE", decoded };

            case 0x1: // LDA
                this.MDR = this.ram[addr];
                this.setACC(this.MDR);
                this.lastChanged = ["MDR", "ACC", "Z"];
                this.recordTrace(`${tag}: LDA [${hex2(addr)}] -> ACC=${this.ACC}`);
                break;

            case 0x2: // STA
                this.MDR = this.ACC;
                this.ram[addr] = this.MDR;
                this.lastChanged = ["MDR", "RAM"];
                this.recordTrace(`${tag}: STA [${hex2(addr)}] <- ${this.ACC}`);
                break;

            case 0x3: // ADD
                this.MDR = this.ram[addr];
                this.setACC(this.ACC + this.MDR);
                this.lastChanged = ["MDR", "ACC", "Z"];
                this.recordTrace(`${tag}: ADD [${hex2(addr)}] -> ACC=${this.ACC}`);
                break;

            case 0x4: // SUB
                this.MDR = this.ram[addr];
                this.setACC(this.ACC - this.MDR);
                this.lastChanged = ["MDR", "ACC", "Z"];
                this.recordTrace(`${tag}: SUB [${hex2(addr)}] -> ACC=${this.ACC}`);
                break;

            case 0x5: // LDI
                this.setACC(addr);
                this.lastChanged = ["ACC", "Z"];
                this.recordTrace(`${tag}: LDI ${addr} -> ACC=${this.ACC}`);
                break;

            case 0x6: // JMP
                this.PC = addr;
                this.lastChanged = ["PC"];
                this.recordTrace(`${tag}: JMP ${addr}`);
                break;

            case 0x7: // JZ
                if (this.Z) {
                    this.PC = addr;
                    this.lastChanged = ["PC"];
                }
                this.recordTrace(`${tag}: JZ ${addr} (Z=${this.Z ? 1 : 0}, ${this.Z ? "taken" : "not taken"})`);
                break;

            case 0x8: // JNZ
                if (!this.Z) {
                    this.PC = addr;
                    this.lastChanged = ["PC"];
                }
                this.recordTrace(`${tag}: JNZ ${addr} (Z=${this.Z ? 1 : 0}, ${!this.Z ? "taken" : "not taken"})`);
                break;

            case 0x9: // DAT executed as code: no-op
                this.recordTrace(`${tag}: DAT ${addr} (no-op)`);
                break;

            default:
                return this.fail(`Unknown opcode: ${decoded.opcode}`);
        }

        this.phase = "FETCH";
        return { ok: true, phase: "EXECUTE", decoded };
    }
}
