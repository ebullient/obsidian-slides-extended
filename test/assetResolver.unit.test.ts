import { expect, test } from "vitest";
import path from "node:path";
import {
    type AssetLookup,
    resolveAsset,
    resolveDeckRelativeAsset,
    withCssExtension,
} from "../src/reveal/assetResolver";
import { posixJoin } from "../src/util";

// The resolver returns canonical "/"-joined strings (posixJoin), so the
// expectations below use posixJoin too and the test is platform-agnostic.
// The lookup normalizes both sides before comparing, mirroring how
// NodeFsAssetLookup sees the canonical form in production (forward slashes
// are valid on Windows too).
function fakeLookup(existingPaths: string[]): AssetLookup {
    const normalized = new Set(
        existingPaths.map((p) => posixJoin(path.normalize(p))),
    );
    return {
        exists: (candidatePath) =>
            normalized.has(posixJoin(path.normalize(candidatePath))),
    };
}

const assetsCss = path.join("vaultRoot", "assets", "css");
const assetsRoot = path.join("vaultRoot", "assets");
const pluginDir = path.join("pluginRoot", "slides-extended");
const distTheme = path.join(pluginDir, "dist", "theme");

test("Asset Resolver > minimal css reference resolves against assetsDir/css", () => {
    const lookup = fakeLookup([path.join(assetsCss, "file.css")]);
    const searchPath = [assetsCss, assetsRoot, pluginDir];

    expect(resolveAsset("file.css", searchPath, lookup)).toBe(
        posixJoin(assetsCss, "file.css"),
    );
});

test("Asset Resolver > redundant css/ prefix reference resolves against assetsDir/css", () => {
    const lookup = fakeLookup([path.join(assetsCss, "file.css")]);
    const searchPath = [assetsCss, assetsRoot, pluginDir];

    expect(resolveAsset("css/file.css", searchPath, lookup)).toBe(
        posixJoin(assetsCss, "file.css"),
    );
});

// The resolver operates on plain strings and search-path arrays with no
// awareness of "css" or "js" as concepts, so this uses an arbitrary
// extension to assert that directly rather than only ever testing CSS.
test("Asset Resolver > resolution is not file-type-specific", () => {
    const assetsFonts = path.join("vaultRoot", "assets", "fonts");
    const lookup = fakeLookup([path.join(assetsFonts, "file.woff2")]);
    const searchPath = [assetsFonts, assetsRoot];

    expect(resolveAsset("file.woff2", searchPath, lookup)).toBe(
        posixJoin(assetsFonts, "file.woff2"),
    );
    expect(resolveAsset("fonts/file.woff2", searchPath, lookup)).toBe(
        posixJoin(assetsFonts, "file.woff2"),
    );
});

test("Asset Resolver > missing file does not resolve", () => {
    const lookup = fakeLookup([path.join(assetsCss, "file.css")]);
    const searchPath = [assetsCss, assetsRoot, pluginDir];

    expect(resolveAsset("missing.css", searchPath, lookup)).toBeNull();
});

test("Asset Resolver > theme search path prefers vault asset over bundled dist/theme", () => {
    const lookup = fakeLookup([
        path.join(assetsCss, "file.css"),
        path.join(distTheme, "file.css"),
    ]);
    const searchPath = [assetsCss, assetsRoot, pluginDir, distTheme];

    expect(resolveAsset("file.css", searchPath, lookup)).toBe(
        posixJoin(assetsCss, "file.css"),
    );
});

test("Asset Resolver > bundled theme resolves via dist/theme fallback when no vault match exists", () => {
    const lookup = fakeLookup([path.join(distTheme, "black.css")]);
    const searchPath = [assetsCss, assetsRoot, pluginDir, distTheme];

    expect(resolveAsset("black.css", searchPath, lookup)).toBe(
        posixJoin(distTheme, "black.css"),
    );
});

// theme/highlightTheme are configured as bare names with no extension (e.g.
// DEFAULT_SETTINGS.theme === "black"), unlike css/scripts. resolveAsset
// itself does no extension inference, so callers must expand the name with
// withCssExtension first.
test("withCssExtension > bare theme name resolves once expanded to a filename", () => {
    const lookup = fakeLookup([path.join(distTheme, "black.css")]);
    const searchPath = [assetsCss, assetsRoot, pluginDir, distTheme];

    expect(resolveAsset(withCssExtension("black"), searchPath, lookup)).toBe(
        posixJoin(distTheme, "black.css"),
    );
});

test("withCssExtension > name with an existing extension is left unchanged", () => {
    expect(withCssExtension("custom.css")).toBe("custom.css");
    expect(withCssExtension("custom.scss")).toBe("custom.scss");
});

test("withCssExtension > bare name gets .css appended", () => {
    expect(withCssExtension("black")).toBe("black.css");
});

test("withCssExtension > URLs are left unchanged", () => {
    const url = "https://example.com/theme";
    expect(withCssExtension(url)).toBe(url);
});

// Guard: a non-matching prefix must not spuriously resolve via the
// redundant-prefix rule - it is bounded to the search directory's own
// trailing segment, not a general glob match.
test("Asset Resolver > non-matching prefix does not spuriously resolve", () => {
    const lookup = fakeLookup([path.join(assetsCss, "file.css")]);
    const searchPath = [assetsCss, assetsRoot, pluginDir];

    expect(resolveAsset("other/file.css", searchPath, lookup)).toBeNull();
});

// Regression guard for the class of Windows path-separator bug fixed
// piecemeal (and separately, more than once) in 7ab6318, c6bee54, 414b63e.
test("Asset Resolver > redundant prefix written with backslash still resolves", () => {
    const lookup = fakeLookup([path.join(assetsCss, "file.css")]);
    const searchPath = [assetsCss, assetsRoot, pluginDir];

    expect(resolveAsset("css\\file.css", searchPath, lookup)).toBe(
        posixJoin(assetsCss, "file.css"),
    );
});

test("Asset Resolver > posix-style search path and name resolve correctly", () => {
    const posixCss = "/vaultRoot/assets/css";
    const lookup: AssetLookup = {
        exists: (candidatePath) =>
            candidatePath === "/vaultRoot/assets/css/file.css",
    };

    expect(resolveAsset("file.css", [posixCss], lookup)).toBe(
        "/vaultRoot/assets/css/file.css",
    );
    expect(resolveAsset("css/file.css", [posixCss], lookup)).toBe(
        "/vaultRoot/assets/css/file.css",
    );
});

// Guard: empty/blank name must never resolve to the bare search directory
// itself (path.join(dir, "") === dir, and a directory "exists" too).
test("Asset Resolver > empty name does not resolve", () => {
    const lookup: AssetLookup = { exists: () => true };

    expect(resolveAsset("", [assetsCss], lookup)).toBeNull();
    expect(resolveAsset("   ", [assetsCss], lookup)).toBeNull();
});

// Redundant-prefix rescue must not depend on the css/js-suffixed directory
// being the one currently being tried - it must check every directory's
// basename in the search path, since a file can live directly under a
// root fallback entry while a same-shaped subfolder exists elsewhere.
test("Asset Resolver > redundant prefix resolves even when matching directory is not first in search path", () => {
    const lookup = fakeLookup([path.join(assetsRoot, "file.css")]);
    const searchPath = [assetsRoot, assetsCss];

    expect(resolveAsset("css/file.css", searchPath, lookup)).toBe(
        posixJoin(assetsRoot, "file.css"),
    );
});

// Redundant-prefix rescue must fail cleanly (not throw, not match) when no
// directory in the search path has a basename matching the leading segment.
test("Asset Resolver > redundant prefix does not resolve when no directory basename matches", () => {
    const lookup = fakeLookup([path.join(assetsRoot, "file.css")]);
    const searchPath = [assetsRoot];

    expect(resolveAsset("css/file.css", searchPath, lookup)).toBeNull();
});

// Precedence: a direct match anywhere in the search path must win over a
// redundant-prefix match anywhere in it, not just within one directory.
test("Asset Resolver > direct match anywhere in search path beats redundant-prefix match anywhere in it", () => {
    const lookup = fakeLookup([
        path.join(assetsRoot, "css", "file.css"),
        path.join(assetsCss, "file.css"),
    ]);
    // assetsRoot has no direct "css/file.css" on disk in this fixture setup;
    // instead a literal nested "css" folder under assetsRoot holds it,
    // which is a genuine direct match for the literal name "css/file.css".
    const searchPath = [assetsRoot, assetsCss];

    expect(resolveAsset("css/file.css", searchPath, lookup)).toBe(
        posixJoin(assetsRoot, "css", "file.css"),
    );
});

const deckDirectory = path.join("vaultRoot", "talks");

test("resolveDeckRelativeAsset > ./-prefixed value resolves against the deck directory when the file exists there", () => {
    const lookup = fakeLookup([path.join(deckDirectory, "local.css")]);

    expect(resolveDeckRelativeAsset("./local.css", deckDirectory, lookup)).toBe(
        posixJoin(deckDirectory, "local.css"),
    );
});

test("resolveDeckRelativeAsset > nested ./-prefixed value resolves against a subdirectory of the deck directory", () => {
    const lookup = fakeLookup([
        path.join(deckDirectory, "nested", "local.css"),
    ]);

    expect(
        resolveDeckRelativeAsset("./nested/local.css", deckDirectory, lookup),
    ).toBe(posixJoin(deckDirectory, "nested", "local.css"));
});

// No fallback: a same-named file elsewhere (e.g. under assetsDirectory)
// must never rescue a miss at the deck-relative candidate path - only the
// single deck-relative path is ever tried.
test("resolveDeckRelativeAsset > missing file does not resolve even when a same-named file exists elsewhere", () => {
    const lookup = fakeLookup([path.join(assetsCss, "missing.css")]);

    expect(
        resolveDeckRelativeAsset("./missing.css", deckDirectory, lookup),
    ).toBeNull();
});

test("resolveDeckRelativeAsset > upward traversal via ../ is rejected regardless of whether the target exists", () => {
    const lookup = fakeLookup([path.join("vaultRoot", "shared", "local.css")]);

    expect(
        resolveDeckRelativeAsset(
            "./../shared/local.css",
            deckDirectory,
            lookup,
        ),
    ).toBeNull();
});

// The traversal guard checks the raw string for a ".." segment, not the
// path.join-normalized result - this value would net-resolve back into the
// deck directory itself, but it must still be rejected.
test("resolveDeckRelativeAsset > a value containing .. is rejected even when it would net-normalize into the deck directory", () => {
    const lookup = fakeLookup([path.join(deckDirectory, "local.css")]);

    expect(
        resolveDeckRelativeAsset("./sub/../local.css", deckDirectory, lookup),
    ).toBeNull();
});

test("resolveDeckRelativeAsset > a value without the ./ prefix returns null immediately", () => {
    const lookup = fakeLookup([path.join(deckDirectory, "local.css")]);

    expect(
        resolveDeckRelativeAsset("local.css", deckDirectory, lookup),
    ).toBeNull();
});

// Regression guard mirroring the existing separator-normalization tests in
// this file: the traversal guard must catch ".." segments written with
// Windows-style backslashes, not just forward slashes.
test("resolveDeckRelativeAsset > upward traversal written with backslashes is also rejected", () => {
    const lookup = fakeLookup([path.join("vaultRoot", "shared", "local.css")]);

    expect(
        resolveDeckRelativeAsset(
            ".\\..\\shared\\local.css",
            deckDirectory,
            lookup,
        ),
    ).toBeNull();
});
