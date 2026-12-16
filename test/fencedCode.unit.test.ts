import {
    maskFencedCode,
    protectFencedCode,
    restoreFencedCode,
} from "../src/obsidian/fencedCode";

test("Fenced Code Primitive > backtick fence round trip", () => {
    const input = "\n```dockerfile\nFROM ubuntu\n```\n";
    const protectedText = protectFencedCode(input);

    expect(protectedText).not.toContain("```");
    expect(restoreFencedCode(protectedText)).toBe(input);
});

test("Fenced Code Primitive > tilde fence round trip", () => {
    const input = "\n~~~yaml\nkey: value\n~~~\n";
    const protectedText = protectFencedCode(input);

    expect(protectedText).not.toContain("~~~");
    expect(restoreFencedCode(protectedText)).toBe(input);
});

test("Fenced Code Primitive > multiple fences, no cross-contamination", () => {
    const input = [
        "Point one",
        "",
        "```yaml",
        "key: value",
        "```",
        "",
        "Point two",
        "",
        "~~~js",
        "const x = 1;",
        "~~~",
        "",
        "Point three",
        "",
    ].join("\n");

    const protectedText = protectFencedCode(input);

    expect(protectedText).not.toContain("```");
    expect(protectedText).not.toContain("~~~");
    expect(restoreFencedCode(protectedText)).toBe(input);
});

test("Fenced Code Primitive > reserved wrapper text inside fenced content round trips", () => {
    const trickyContent = "FENCEDCODEabc123ECODDECNEF";
    const input = `\n\`\`\`\n${trickyContent}\n\`\`\`\n`;

    const protectedText = protectFencedCode(input);

    expect(protectedText).not.toContain(trickyContent);
    expect(restoreFencedCode(protectedText)).toBe(input);
});

test("Fenced Code Primitive > fence content containing default separator", () => {
    const input =
        "\nPoint one\n\n```yaml\n---\nkey: value\n---\n```\n\nPoint two\n";

    const protectedText = protectFencedCode(input);

    // The only remaining `---`-shaped text in the protected document must be
    // none: the fenced separators are hidden inside the placeholder, and the
    // placeholder itself introduces no new separator-matching text.
    expect(protectedText).not.toMatch(/\r?\n---\r?\n/);
    expect(protectedText).not.toMatch(/\r?\n--\r?\n/);
    expect(restoreFencedCode(protectedText)).toBe(input);
});

test("Fenced Code Primitive > fence content containing a custom separator", () => {
    const customSeparator = "===SLIDE===";
    const input = `\n\`\`\`text\n${customSeparator}\nmore text\n\`\`\`\n`;

    const protectedText = protectFencedCode(input);

    expect(protectedText).not.toContain(customSeparator);
    expect(restoreFencedCode(protectedText)).toBe(input);
});

test("Fenced Code Primitive > CRLF line endings", () => {
    const input = "\r\n```dockerfile\r\nFROM ubuntu\r\n```\r\n";

    const protectedText = protectFencedCode(input);

    expect(protectedText).not.toContain("```");
    expect(restoreFencedCode(protectedText)).toBe(input);
});

test("Fenced Code Primitive > unclosed fence at end of document", () => {
    const input = "\nBefore\n\n```dockerfile\nFROM ubuntu\nRUN something\n";

    const protectedText = protectFencedCode(input);

    expect(protectedText).not.toContain("```");
    expect(restoreFencedCode(protectedText)).toBe(input);
});

test("Fenced Code Primitive > protect called twice, restore called once", () => {
    const input =
        "\n```dockerfile\nFROM ubuntu\n```\n\nSome text\n\n~~~yaml\nkey: value\n~~~\n";

    const firstPass = protectFencedCode(input);
    const secondPass = protectFencedCode(firstPass);

    expect(secondPass).toBe(firstPass);
    expect(restoreFencedCode(secondPass)).toBe(input);
});

test("Fenced Code Primitive > indented block without fence delimiters is left untouched", () => {
    const input =
        "\nParagraph text\n\n    indented code\n    more indented code\n\nMore text\n";

    const protectedText = protectFencedCode(input);

    expect(protectedText).toBe(input);
});

test("Fenced Code Primitive > placeholders omit base64 padding for all byte-length remainders", () => {
    const cases = [
        { remainder: 0, fence: "```js\nab\n```" },
        { remainder: 1, fence: "```js\nabc\n```" },
        { remainder: 2, fence: "```js\na\n```" },
        { remainder: 1, fence: "```js\n🎉!!\n```" },
    ];

    for (const { remainder, fence } of cases) {
        expect(Buffer.byteLength(fence, "utf8") % 3).toBe(remainder);

        const input = `\n${fence}\n`;
        const protectedText = protectFencedCode(input);

        expect(protectedText).not.toContain("=");
        expect(restoreFencedCode(protectedText)).toBe(input);

        // Mirror reveal-dist's browser-side ObsidianMarkdown decoder.
        const match =
            /^FENCEDCODE([^:]*):[01]:([A-Za-z0-9+/=]*)ECODDECNEF$/.exec(
                protectedText.trim(),
            );
        expect(match).not.toBeNull();
        const binary = atob(match[2]);
        const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
        expect(new TextDecoder("utf-8").decode(bytes)).toBe(fence);
    }
});

test("maskFencedCode > blanks fence interior, preserving line count and length", () => {
    const input =
        "\nSlide A\n\n```\n---\npaths:\n  - src/**\n---\n```\n\nSlide B\n";
    const masked = maskFencedCode(input);

    expect(masked.length).toBe(input.length);
    expect(masked.split(/\r?\n/).length).toBe(input.split(/\r?\n/).length);
    expect(masked).not.toMatch(/\r?\n---\r?\n/);
});

test("maskFencedCode > line-shaped offsets outside fences are unaffected", () => {
    const input =
        "\nSlide A\n---\nSlide B\n\n```\n---\n```\n\nSlide C\n---\nSlide D\n";
    const masked = maskFencedCode(input);

    expect(masked.indexOf("Slide A")).toBe(input.indexOf("Slide A"));
    expect(masked.indexOf("Slide D")).toBe(input.indexOf("Slide D"));
    expect(masked.match(/\r?\n---\r?\n/g)?.length).toBe(2);
});

test("maskFencedCode > CRLF line endings are preserved exactly", () => {
    const input = "\r\n```\r\n---\r\n```\r\n";
    const masked = maskFencedCode(input);

    expect(masked.length).toBe(input.length);
    expect(masked).not.toContain("---");
    expect(masked.match(/\r\n/g)?.length).toBe(input.match(/\r\n/g)?.length);
});
