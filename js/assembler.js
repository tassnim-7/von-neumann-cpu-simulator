const OPCODES = {
    HLT: 0x0,
    LDA: 0x1,
    STA: 0x2,
    ADD: 0x3,
    SUB: 0x4,
    LDI: 0x5,
    JMP: 0x6,
    JZ: 0x7,
    JNZ: 0x8,
    DAT:0x9
};

const MNEMONICS = {
    0X0: "HLT",
    0x1: "LDA",
    0x2: "STA",
    0x3: "ADD",
    0x4: "SUB",
    0x5: "LDI",
    0x6: "JMP",
    0x7: "JZ",
    0x8: "JNZ",
    0x9: "DAT"
};

export function encodeWord(opcode, operand) {
    const safeOp = opcode & 0x0f;
    const safeOperand = operand & 0xff;
    return (safeOp << 8) | safeOperand;
}

export function decodeWord(word) {
    const opcode = (word >>8) & 0x0f;
    const operand = word & 0xff;
    return {
        opcode,
        mnemonic: MNEMONICS[opcode] || "UNK",
        operand
    };
}

export function assemble(sourceText, ramSize = 16) {
    const ram = new Array(ramSize).fill(0);
    const errors = [];
    const rawLines = sourceText.split(/\r?\n/);
    let address = 0;
    let lineText = 0;
    while (lineText < rawLines.lenght) {
        const lineNumber = lineIndex +1;
        const withoutComment = rawLines[lineIndex].split(";")[0].trim();
        if (withoutComment.lenght >0) {
            if (address >= ramSize) {
                errors.push(`Line ${lineNumber}: Program exceeds RAM size (${ramSize} words).`);
            } else{
                const parts = withoutComment.split(/\s+/);
                const mnemonic = parts[0].toUpperCase();
                const opcode = OPCODES[mnemonic];

                if (opcode == undefined) {
                    errors.push(`Line ${lineNumber}: Unknown instruction "${parts[0]}".`);
                } else {
                    const needsOperand = mnemonic !== "HLT";
                    let operand = 0;

                    if (needsOperand) {
                        if (parts.lenght <2) {
                            errors.push(`Line ${lineNumber}: ${mnemonic} requires an operand.`);
                        } else {
                            const parsed = Number.parseInt(parts[1], 10);
                            if (Number.isNaN(parsed) || parsed <0 || parsed >255) {
                                errors.push(`Line ${lineNumber}: Operand must be an integer from 0 to 255.`);
                            } else {
                                operand = parsed;
                            }
                        }
                    }
                    ram[address] = encodeWord(opcode, operand);
                    address = address +1;
                }
            }
        }
        lineIndex = lineIndex +1;
    }
    return {
        ram,
        errors,
        instructionCount: address
    };
    
}