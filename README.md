# Von Neumann CPU Simulator

A browser-based Von Neumann architecture simulator built with **HTML, CSS, and vanilla JavaScript** (zero frameworks). Step through the **fetch–decode–execute** cycle, inspect registers and unified RAM in real time, and run custom assembly programs right in the browser.

**Live Demo:** https://tassnim-7.github.io/von-neumann-cpu-simulator/

## Features
- **Micro-step execution:** Advance one phase at a time (`FETCH` → `DECODE` → `EXECUTE`).
- **Unified RAM (16 words):** Instructions and data share the same memory address space. Addresses are shown in hex (`0x00`–`0x0F`), and data words are labelled `DATA`.
- **Built-in assembler:** Converts readable mnemonics (`LDA`, `STA`, `ADD`, `SUB`, `LDI`, `JMP`, `JZ`, `JNZ`, `HLT`, `DAT`) with bounds checking and clear error messages. Operands can be decimal or hex (`0x0C`).
- **Live highlighting:** Registers changed by the last step are highlighted, along with the next instruction (PC) and the RAM address being accessed.
- **Auto-run & trace log:** Run programs automatically with an adjustable speed slider (right = faster) and view a live execution trace.
- **Preset programs:** *Add Two Numbers* and *Countdown Loop (JNZ)* are built in.

## Instruction Set
Words are 12 bits: a 4-bit opcode followed by an 8-bit operand. `ACC` is 8 bits and wraps around on overflow/underflow (e.g. `0 - 1 = 255`).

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

The `Z` flag is set whenever `ACC` becomes 0 (after `LDA`, `ADD`, `SUB` or `LDI`). `STA` and jumps do not change it.

## Reading the Interface
- **Registers:** `PC` (next instruction), `MAR` (memory address), `MDR` (memory data), `IR` (current instruction), `ACC` (accumulator), `Z` (zero flag).
- **Unified RAM table:**
  - *Addr* — address in hex.
  - *Hex* — the raw 12-bit word.
  - *Decoded / Value* — the word read as an instruction (`LDI 7 (val: 1287)`), or `DATA n` for data words.
  - Blue row = PC (next instruction). Orange outline = address just accessed.
- **Trace log:** newest entries first, e.g. `EXEC #3: LDA [0x06] -> ACC=6`.

## Example Programs

**Loop with `DAT`, `JZ` and `JMP`** — counts 6 → 4 → 2 → 0, halts after 15 cycles with `ACC = 0`:
```
LDA 6      ; ACC = counter
SUB 7      ; ACC = ACC - step
STA 6      ; save counter
JZ 5       ; if zero, go to HLT
JMP 0      ; otherwise loop
HLT
DAT 6      ; address 6: counter
DAT 2      ; address 7: step
```

**Sum of 5 + 4 + 3 + 2 + 1** — halts after 36 cycles with `RAM[0x08] = 15`:
```
LDA 8      ; ACC = sum
ADD 9      ; ACC = sum + counter
STA 8      ; save sum
LDA 9      ; ACC = counter
SUB 10     ; counter - 1 (sets Z)
STA 9      ; save counter
JNZ 0      ; loop while counter != 0
HLT
DAT 0      ; address 8: sum
DAT 5      ; address 9: counter
DAT 1      ; address 10: step
```

**Error handling** — writing outside RAM stops the CPU and shows a red message:
```
LDI 5
STA 20     ; Memory access out of bounds: 20
HLT
```

## Project Structure
```
index.html
css/styles.css
js/assembler.js   # assembler: source text -> machine words
js/cpu.js         # CPU: registers, fetch-decode-execute cycle
js/main.js        # UI: rendering, buttons, auto-run
```

## Run Locally
ES modules require a web server (opening `index.html` directly via `file://` will not work).

```bash
git clone https://github.com/tassnim-7/von-neumann-cpu-simulator.git
cd von-neumann-cpu-simulator
python3 -m http.server 8080
```

Then open http://localhost:8080.
