import { decodeWord } from "../assembler";
export class VonNeumannCPU {
    constructor (ramSize = 16) {
        this.ramSize = ramSize;
        this.reset();
    }
    reset(programRam = null) {
        this.ram = new Array(this.ramSize).fill(0);

        if (Array.isArray(programRam)) {
            let i = 0;
            while (i<this.ramSize && i<programRam.lenght) {
                this.ram[i] = programRam[i];
                i=i+1;
            }
        }
        this.PC=0;
        this.MAR=0;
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

    setZeroFlag(value) {
        this.Z = value === 0;
    }

    recordTrace(message) {
        this.trace.unshift(message);
        if (this.trace.length >60) {
            this.trace.pop();
        }
    }
    step() {
        this.lastChanged = [];

        if (this.halted) {
            return {ok: false, reason: "CPU is halted. "};
        }
        if (this.phase === "FETCH") {
            if (this.PC <0 || this.PC >= this.ramSize) {
                this.halted = true;
                this.error = `PC out of bounds: ${this.PC}`;
                return {ok: false, reason: this.error };
            }

            this.MAR = this.PC;
            this.MDR = this.ram[this.MAR];
            this.IR = this.MDR;
            this.PC = this.PC + 1;
            this.phase = "DECODE";
            this.lastChanged = ["MAR", "MDR", "IR", "PC"];
            this.recordTrace(`FETCH: IR = RAM[0x${this.MAR.toString(16).padStart(2, "0")}]`);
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
        this.cycles = this.cycles +1;

        if (decoded.opcode === 0x0) {
            this.halted = true;
            this.lastChanged = ["halted"];
            this.recordTrace(`EXEC #${this.cycles}: HLT`);

        } else if (decoded.opcode === 0x1) {
            if (addr >= this.ramSize) {
                this.halted =true;
                this.error= `Memory read out of bounds: ${addr}`;
                return{ok: false, reason: this.error };
            }
            this.MDR = this.ram[addr];
            this.ACC = this.MDR;
            this.setZeroFlag(this.ACC);
            this.lastChanged = ["MDR", "ACC", "Z"];
            this.recordTrace(`EXEC #${this.cycles}: LDA [${addr}] -> ACC=${this.ACC}`);
        } else if (decoded.opcode === 0x2) {
            if (addr >= this.ramSize) {
                this.halted=true;
                this.error= `Memory write out of bounds: ${addr}`;
                return {ok: false, reason: this.error};
            }
            this.MDR = this.ACC;
            this.ram[addr] = this.MDR;
            this.lastChanged = ["MDR", "RAM"];
            this.recordTrace(`EXEC #${this.cycles}: STA [${addr}] <- ${this.ACC}`);
        } else if (decoded.opcode=== 0x3) {
            if (addr >= this.ramSize) {
                this.halted = true;
                this.error = `Memory read out of bounds: ${addr}`;
                return { ok: false, reason: this.error };
            }
            this.MDR = this.ram[addr];
            this.ACC = this.ACC + this.MDR;
            this.setZeroFlag(this.ACC);
            this.lastChanged = ["MDR", "ACC", "Z"];
            this.recordTrace(`EXEC #${this.cycles}: ADD [${addr}] -> ACC=${this.ACC}`);
        } else if (decoded.opcode === 0x4) {
            if (addr >= this.ramSize) {
                this.halted= true;
                this.error= `Memory read out of bounds: ${addr}`;
                return { ok: false, reason: this.error };
            }
            this.MDR = this.ram[addr];
            this.ACC = this.ACC - this.MDR;
            this.setZeroFlag(this.ACC);
            this.lastChanged = ["MDR", "ACC", "Z"];
            this.recordTrace(`EXEC #${this.cycles}: SUB [${addr}] -> ACC=${this.ACC}`);
        } else if (decoded.opcode === 0x5) {
            this.ACC = addr;
            this.setZeroFlag(this.ACC);
            this.lastChanged = ["ACC", "Z"];
            this.recordTrace(`EXEC #${this.cycles}: LDI ${addr} -> ACC=${this.ACC}`);
        } else if (decoded.opcode === 0x6) {
            this.PC = addr;
            this.lastChanged = ["PC"];
            this.recordTrace(`EXEC #${this.cycles}: JMP ${addr}`);
        } else if (decoded.opcode === 0x7) {
            if (this.Z) {
                this.PC = addr;
                this.lastChanged = ["PC"];
            }
            this.recordTrace(`EXEC #${this.cycles}: JZ ${addr} (Z=${this.Z})`);
        } else if (decoded.opcode === 0x8) {
            if (!this.Z) {
                this.PC = addr;
                this.lastChanged= ["PC"];
            }
            this.recordTrace(`EXEC #${this.cycles}: JNZ ${addr} (Z=${this.Z})`);
        } else if (decoded.opcode === 0x9) {
            this.recordTrace(`EXEC #${this.cycles}: DAT ${addr}`);
        } else {
            this.halted= true;
            this.error= `Unknown opcode: ${decoded.opcode}`;
            return { ok: false, reason: this.error};
        }

        if (!this.halted) {
            this.phase = "FETCH";
        }

        return {ok: true, phase: "EXECUTE", decoded};
    }
}