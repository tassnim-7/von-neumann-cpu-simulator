# Von Neumann CPU Simulator

A browser-based Von Neumann architecture simulator built with **HTML, CSS, and vanilla JavaScript** (zero frameworks). Step through the **fetch–decode–execute** cycle, inspect registers and unified RAM in real time, and run custom assembly programs right in the browser.

**Live Demo:** https://tassnim-7.github.io/von-neumann-cpu-simulator/

## Features
- **Micro-step execution:** Advance one phase at a time (`FETCH` → `DECODE` → `EXECUTE`).
- **Unified RAM (16 words):** Instructions and data share the same memory address space.
- **Built-in assembler:** Converts readable mnemonics (`LDA`, `STA`, `ADD`, `SUB`, `LDI`, `JMP`, `JZ`, `JNZ`, `HLT`, `DAT`) with bounds checking and error messages. Operands can be decimal or hex (`0x0C`).
- **Auto-run & trace log:** Run programs automatically with an adjustable speed slider and view a live execution trace.

## Instruction Set
Words are 12 bits: a 4-bit opcode followed by an 8-bit operand. `ACC` is 8 bits and wraps around on overflow/underflow.

| Opcode | Syntax | Action |
| :--- | :--- | :--- |
| `0x0` | `HLT` | Halt execution |
| `0x1` | `LDA addr` | Load `RAM[addr]` into `ACC` |
| `0x2` | `STA addr` | Store `ACC` into `RAM[addr]` |
| `0x3` | `ADD addr` | `ACC = ACC + RAM[addr]` |
| `0x4` | `SUB addr` | `ACC = ACC - RAM[addr]` |
| `0x5` | `LDI val` | Load immediate value into `ACC` |
| `0x6` | `JMP addr` | Jump to `addr` |
| `0x7` | `JZ addr` | Jump to `addr` if `Z` flag is set |
| `0x8` | `JNZ addr` | Jump to `addr` if `Z` flag is not set |
| `0x9` | `DAT val` | Store raw integer data (0–255) in that word |

## Project Structure
```
index.html
css/styles.css
js/assembler.js
js/cpu.js
js/main.js
```

## Run Locally
ES modules require a web server (opening `index.html` directly via `file://` will not work).

```bash
git clone https://github.com/tassnim-7/von-neumann-cpu-simulator.git
cd von-neumann-cpu-simulator
python3 -m http.server 8080
```

Then open http://localhost:8080.
