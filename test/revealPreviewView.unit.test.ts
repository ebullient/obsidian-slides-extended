import { RevealPreviewView } from "../src/reveal/revealPreviewView";
import { DEFAULT_SETTINGS } from "../src/slidesExtended-constants";
import { YamlParser } from "../src/yaml/yamlParser";

function makeView(): RevealPreviewView {
    const view = Object.create(
        RevealPreviewView.prototype,
    ) as RevealPreviewView;
    (view as unknown as { yaml: YamlParser }).yaml = new YamlParser(
        DEFAULT_SETTINGS,
    );
    return view;
}

test("getTargetSlide > --- inside a fenced code block is not a separator", () => {
    const view = makeView();
    const source = [
        "---",
        "Slide A",
        "---",
        "Example rules file:",
        "",
        "```",
        "---",
        "paths:",
        '  - "src/**"',
        "---",
        "```",
        "",
        "---",
        "Slide B",
        "---",
        "Slide C",
    ].join("\n");

    const lines = source.split("\n");
    const slideBLine = lines.indexOf("Slide B");

    const [indexh] = view.getTargetSlide(slideBLine, source);

    // Slides: [0] front matter + "Slide A", [1] "Example rules file..." fence,
    // [2] "Slide B", [3] "Slide C".
    expect(indexh).toBe(2);
});

test("getSlideLines > fenced --- lines do not inflate the slide count", () => {
    const view = makeView();
    const separators = new YamlParser(DEFAULT_SETTINGS).getSlideOptions({});
    const source = [
        "Slide A",
        "",
        "```",
        "---",
        "fenced",
        "---",
        "```",
        "",
        "---",
        "Slide B",
    ].join("\n");

    const slides = (
        view as unknown as {
            getSlideLines: (
                s: string,
                o: ReturnType<YamlParser["getSlideOptions"]>,
            ) => Map<string, number>;
        }
    ).getSlideLines(source, separators);

    expect(slides.size).toBe(2);
    expect([...slides.keys()]).toEqual(["0,0", "1,0"]);
});
