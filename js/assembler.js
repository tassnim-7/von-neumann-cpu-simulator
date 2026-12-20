export const OPCODES = {
    HLT: 0x0,
    LDA: 0x1,
    STA: 0x2,
    ADD: 0x3,
    SUB: 0x4,
    LDI: 0x5,
    JMP: 0x6,
    JZ: 0x7,
    JNZ: 0x8,
    DAT: 0x9
};

const MNEMONICS = Object.fromEntries(
    Object.entries(OPCODES).map(([name, code]) => [code, name])
);

// A word is 12 bits: 4-bit opcode + 8-bit operand.
export function encodeWord(opcode, operand) {
    return ((opcode & 0x0f) << 8) | (operand & 0xff);
}

export function decodeWord(word) {
    const opcode = (word >> 8) & 0x0f;
    const operand = word & 0xff;
    return {
        opcode,
        mnemonic: MNEMONICS[opcode] || "UNK",
        operand
    };
}

// Accepts decimal ("12") or hex ("0x0C"); returns NaN if invalid.
function parseOperand(token) {
    if (!/^(0x[0-9a-f]+|\d+)$/i.test(token)) return NaN;
    return Number(token);
}

export function assemble(sourceText, ramSize = 16) {
    const ram = new Array(ramSize).fill(0);
    const errors = [];
    const rawLines = sourceText.split(/\r?\n/);
    const dataAddresses = [];
    let address = 0;

    for (let lineIndex = 0; lineIndex < rawLines.length; lineIndex++) {
        const lineNumber = lineIndex + 1;
        const line = rawLines[lineIndex].split(";")[0].trim();
        if (line.length === 0) continue;

        if (address >= ramSize) {
            errors.push(`Line ${lineNumber}: Program exceeds RAM size (${ramSize} words).`);
            break;
        }

        const parts = line.split(/\s+/);
        const mnemonic = parts[0].toUpperCase();
        const opcode = OPCODES[mnemonic];

        if (opcode === undefined) {
            errors.push(`Line ${lineNumber}: Unknown instruction "${parts[0]}".`);
            continue;
        }

        const needsOperand = mnemonic !== "HLT";
        const expectedParts = needsOperand ? 2 : 1;
        if (parts.length < expectedParts) {
            errors.push(`Line ${lineNumber}: ${mnemonic} requires an operand.`);
            continue;
        }
        if (parts.length > expectedParts) {
            errors.push(`Line ${lineNumber}: Too many operands for ${mnemonic}.`);
            continue;
        }

        let operand = 0;
        if (needsOperand) {
            operand = parseOperand(parts[1]);
            if (Number.isNaN(operand) || operand < 0 || operand > 255) {
                errors.push(`Line ${lineNumber}: Operand must be an integer from 0 to 255.`);
                continue;
            }
        }

        // DAT stores the raw value (so LDA on it returns exactly that number).
        if (mnemonic === "DAT") dataAddresses.push(address);
        ram[address] = mnemonic === "DAT" ? operand : encodeWord(opcode, operand);
        address++;
    }

    return { ram, errors, instructionCount: address, dataAddresses };
}
