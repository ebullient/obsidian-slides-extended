window.ObsidianMarkdown = window.ObsidianMarkdown || {
    id: "ObsidianMarkdown",

    init: (deck) => {
        // Create the markdown plugin (this is confusing with binds)
        const self = window.ObsidianMarkdown;
        const revealMarkdownPlugin = RevealMarkdown();
        const marked = revealMarkdownPlugin.marked;

        // Special Obsidian markdown parsing that should be done
        // when reveal.js is rendering slides
        marked.use({
            walkTokens(token) {
                if (token.type === "blockquote") {
                    return self.processCallout(this, self, token);
                }
            },
            extensions: [
                {
                    name: "callout",
                    level: "block",
                    renderer({ meta, tokens = [] }) {
                        // Parse the title as inline markdown (for bold, italic, etc.)
                        const parsedTitle = marked.parseInline(meta.title);

                        let tmpl = `<div class="callout ${meta.color}" data-type="${meta.type}">\n`;

                        tmpl += '<div class="callout-title">';
                        tmpl += `<div class="callout-icon">${meta.icon}</div>`;
                        tmpl += `<div class="callout-title-inner">${parsedTitle}</div>`;
                        tmpl += "</div>\n";

                        if (tokens.length > 0) {
                            tmpl += '<div class="callout-content">';
                            tmpl += this.parser.parse(tokens);
                            tmpl += "</div>\n";
                        }

                        tmpl += "</div>\n";
                        return tmpl;
                    },
                },
                {
                    // Decodes a fenced-code placeholder (see
                    // src/obsidian/fencedCode.ts) after reveal.js's own
                    // slidify() has already run, so a fence containing
                    // separator-like text can't be split by it. A block
                    // tokenizer (rather than a walkTokens scan over whole
                    // paragraph tokens) claims the placeholder before
                    // marked's own paragraph parsing can merge it with
                    // unrelated text on an adjacent, non-blank line.
                    // Dispatches to the normal code renderer so
                    // highlighting/line numbers still work.
                    name: "fencedcode",
                    level: "block",
                    start(src) {
                        return self.findPlaceholderStart(src);
                    },
                    tokenizer(src) {
                        return self.tokenizeFencedCodePlaceholder(src);
                    },
                    renderer({ meta }) {
                        return this.parser.renderer.code(
                            meta.text,
                            meta.lang,
                            meta.escaped,
                        );
                    },
                },
                {
                    // Mermaid needs its raw diagram source untouched, so
                    // (unlike other fence types) it's never decoded
                    // server-side — RevealMermaid finds and renders
                    // .mermaid elements itself, after this plugin runs.
                    name: "mermaid",
                    level: "block",
                    start(src) {
                        return self.findPlaceholderStart(src);
                    },
                    tokenizer(src) {
                        return self.tokenizeMermaidPlaceholder(src);
                    },
                    renderer({ meta }) {
                        return `<div class="mermaid">\n${meta.text}\n</div>`;
                    },
                },
            ],
        });

        return revealMarkdownPlugin.init(deck);
    },

    // Matches src/obsidian/fencedCode.ts's placeholder grammar. Anchored
    // only at the start (not the end) so a tokenizer can claim just the
    // placeholder out of source text that continues past it on the same
    // line or with no blank line before the next block — the situation a
    // walkTokens-based, whole-paragraph-text match can't handle, because
    // marked's own block parsing has already merged the placeholder with
    // that unrelated trailing text by the time walkTokens runs.
    fencedCodePlaceholderRegex:
        /^FENCEDCODE([^:]*):([01]):([A-Za-z0-9+/=]*)ECODDECNEF/,

    // Cheap pre-check so marked only invokes this extension's tokenizer
    // where a placeholder might actually start.
    findPlaceholderStart: (src) => {
        const index = src.indexOf("FENCEDCODE");
        return index === -1 ? undefined : index;
    },

    tokenizeFencedCodePlaceholder: (src) => {
        const match = window.ObsidianMarkdown.fencedCodePlaceholderRegex.exec(
            src,
        );
        if (!match) {
            return;
        }
        const [raw, type, closed, encoded] = match;
        // An unclosed fence (see src/obsidian/fencedCode.ts) is left as
        // inert placeholder text, matching transformFencedCodeByType's
        // server-side behavior for the same flag.
        if (closed !== "1" || type === "mermaid") {
            return;
        }
        const self = window.ObsidianMarkdown;
        const fenceText = self.base64ToUtf8(encoded);
        const content = self.fenceContent(fenceText);
        return {
            type: "fencedcode",
            raw,
            meta: {
                text: content,
                lang: self.codeLanguage(type, fenceText),
                escaped: false,
            },
        };
    },

    tokenizeMermaidPlaceholder: (src) => {
        const match = window.ObsidianMarkdown.fencedCodePlaceholderRegex.exec(
            src,
        );
        if (!match) {
            return;
        }
        const [raw, type, closed, encoded] = match;
        if (closed !== "1" || type !== "mermaid") {
            return;
        }
        const self = window.ObsidianMarkdown;
        const fenceText = self.base64ToUtf8(encoded);
        const content = self.fenceContent(fenceText);
        return {
            type: "mermaid",
            raw,
            meta: { text: content },
        };
    },

    // reveal.js's code renderer reads line numbers and step highlights
    // ("js [1|2-3]", "js [10: 1|2]") from the language argument, but the
    // placeholder's type is only the info string's first word. Re-attach
    // just the bracketed part so nothing else from the info string (e.g.
    // title="...") ends up in the rendered class attribute.
    codeLineNumberRegex: /\[\s*((\d*):)?\s*([\s\d,|-]*)\]/,

    codeLanguage: (type, fenceText) => {
        const self = window.ObsidianMarkdown;
        if (self.codeLineNumberRegex.test(type)) {
            return type; // no language, e.g. "``` [1|2]"
        }
        const opening = /^(?:`{3,}|~{3,})([^\r\n]*)/.exec(fenceText);
        const lineNumbers = opening
            ? self.codeLineNumberRegex.exec(opening[1])
            : null;
        return lineNumbers ? `${type} ${lineNumbers[0]}` : type;
    },

    // Mirrors src/obsidian/fencedCode.ts's extractFenceContent().
    fenceContent: (fenceText) => {
        const openingMatch = /^(`{3,}|~{3,})[^\r\n]*(?:\r\n|\r|\n|$)/.exec(
            fenceText,
        );
        if (!openingMatch) {
            return fenceText;
        }
        const contentStart = openingMatch[0].length;

        const closingRegex = new RegExp(
            `(?<=\\r\\n|\\r|\\n)${openingMatch[1][0]}{3,}[ \\t]*$`,
        );
        const closingMatch = closingRegex.exec(fenceText);
        const contentEnd = closingMatch ? closingMatch.index : fenceText.length;

        return fenceText.slice(contentStart, contentEnd);
    },

    base64ToUtf8: (base64) => {
        const binary = atob(base64);
        const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
        return new TextDecoder("utf-8").decode(bytes);
    },

    calloutRegex: /^\[!([^\]]+)\]([+-])?\s*([^\n]*)\n?/,

    processCallout: (marked, self, token) => {
        const regex = self.calloutRegex;
        const firstToken = token.tokens?.[0];
        if (!firstToken || firstToken.type !== "paragraph") {
            return;
        }
        const match = firstToken.raw.match(regex);
        if (!match) {
            return; // Not a callout
        }
        const type = match[1];
        const foldable = match[2];
        const color = self.colorFrom(type);
        const icon = self.iconFrom(type);
        const title = self.titleFrom(type, match[3]);

        const remainingContent = firstToken.raw.replace(regex, "").trim();
        if (remainingContent) {
            // Update the paragraph with remaining content
            firstToken.raw = firstToken.raw.replace(regex, "");
            firstToken.text = firstToken.text.replace(regex, "");

            // Re-parse inner content
            firstToken.tokens = marked.Lexer.lexInline(remainingContent);
        } else {
            // No content after marker, remove the paragraph entirely
            token.tokens.shift();
        }

        token.type = "callout";
        token.meta = {
            color,
            icon,
            title,
            type,
            foldable,
        };
        return token;
    },

    colorFrom: (type) => {
        const input = type.toLowerCase();

        switch (input) {
            case "abstract":
            case "summary":
            case "tldr":
            case "info":
                return "callout-color1";
            case "todo":
            case "tip":
            case "hint":
            case "important":
                return "callout-color2";
            case "success":
            case "check":
            case "done":
                return "callout-color3";
            case "question":
            case "help":
            case "faq":
                return "callout-color4";
            case "warning":
            case "caution":
            case "attention":
                return "callout-color5";
            case "failure":
            case "fail":
            case "missing":
                return "callout-color6";
            case "danger":
            case "error":
            case "bug":
                return "callout-color7";
            case "example":
                return "callout-color8";
            case "quote":
            case "cite":
                return "callout-color9";
            default:
                return "callout-color-default";
        }
    },

    titleFrom: (type, titleLine) => {
        if (titleLine) {
            return titleLine;
        }
        return type[0].toUpperCase() + type.substring(1).toLowerCase();
    },

    iconFrom: (type) => {
        const input = type.toLowerCase();

        switch (input) {
            case "abstract":
            case "summary":
            case "tldr":
                return '<i class="fas fa-clipboard-list"></i>';
            case "info":
                return '<i class="fas fa-info-circle"></i>';
            case "todo":
                return '<i class="fas fa-check-circle"></i>';
            case "tip":
            case "hint":
            case "important":
                return '<i class="fas fa-fire-alt"></i>';
            case "success":
            case "check":
            case "done":
                return '<i class="fas fa-check"></i>';
            case "question":
            case "help":
            case "faq":
                return '<i class="fas fa-question-circle"></i>';
            case "warning":
            case "caution":
            case "attention":
                return '<i class="fas fa-exclamation-triangle"></i>';
            case "failure":
            case "fail":
            case "missing":
                return '<i class="fas fa-times"></i>';
            case "danger":
            case "error":
                return '<i class="fas fa-bolt"></i>';
            case "bug":
                return '<i class="fas fa-bug"></i>';
            case "example":
                return '<i class="fas fa-list"></i>';
            case "quote":
            case "cite":
                return '<i class="fas fa-quote-left"></i>';
            default:
                return '<i class="fas fa-pencil-alt"></i>';
        }
    },
};
