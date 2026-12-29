import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";

type FencedCodeToken = {
    type: string;
    meta: { text: string; lang: string; escaped: boolean };
};

type ObsidianMarkdownPlugin = {
    codeLanguage: (type: string, fenceText: string) => string;
    tokenizeFencedCodePlaceholder: (src: string) => FencedCodeToken | undefined;
};

function loadPlugin(): ObsidianMarkdownPlugin {
    const context = {
        window: {} as { ObsidianMarkdown?: ObsidianMarkdownPlugin },
        atob: (b64: string) => Buffer.from(b64, "base64").toString("binary"),
        TextDecoder,
        Uint8Array,
    };
    createContext(context);
    runInContext(readFileSync("./plugin/obsidian-markdown.js", "utf-8"), context);
    return context.window.ObsidianMarkdown as ObsidianMarkdownPlugin;
}

// Same grammar as makePlaceholder() in src/obsidian/fencedCode.ts (main branch)
function placeholder(fenceText: string): string {
    const info = fenceText.split("\n")[0].replace(/^(`{3,}|~{3,})/, "");
    const type = info.trim().split(/\s+/)[0].toLowerCase();
    const encoded = Buffer.from(fenceText, "utf8")
        .toString("base64")
        .replace(/=+$/, "");
    return `FENCEDCODE${type}:1:${encoded}ECODDECNEF`;
}

describe("ObsidianMarkdown fenced code", () => {
    const plugin = loadPlugin();

    it.each([
        ["```js [1|2-3]\na\nb\nc\n```", "js [1|2-3]"],
        ["```js [10: 1|2]\na\nb\n```", "js [10: 1|2]"],
        ["~~~python [1,3]\na\nb\nc\n~~~", "python [1,3]"],
        ["```JS [2]\na\nb\n```", "js [2]"],
    ])("keeps line-number syntax for %j", (fence, expected) => {
        const token = plugin.tokenizeFencedCodePlaceholder(placeholder(fence));
        expect(token?.meta.lang).toBe(expected);
    });

    it.each([
        ["```js\na\n```", "js"],
        ["```\na\n```", ""],
        ['```js title="Example code"\na\n```', "js"],
        ["``` [1|2]\na\nb\n```", "[1|2]"],
    ])("leaves other info strings unchanged for %j", (fence, expected) => {
        const token = plugin.tokenizeFencedCodePlaceholder(placeholder(fence));
        expect(token?.meta.lang).toBe(expected);
    });

    it("does not include the opening fence in the code text", () => {
        const token = plugin.tokenizeFencedCodePlaceholder(
            placeholder("```js [1|2]\nlet a = 1;\nlet b = 2;\n```"),
        );
        expect(token?.meta.text).toBe("let a = 1;\nlet b = 2;\n");
    });
});
