// The pure parts of the page copy (src/copy.js). Taking the copy itself needs
// a real page — a browser check covers it, as for the rest of the DOM work.
//
//   node --test test/

import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  copyOtherPage,
  cssUrlsAbsolute,
  cssUrlsIn,
  lighter,
  scrubText,
  sideFor,
  SHRINK_MAX_SIDE,
  SHRINK_MIN_SIDE,
  SHRINK_OVER_BYTES,
} from "../src/copy.js";

describe("scrubText", () => {
  it("replaces emails and phone numbers", () => {
    const out = scrubText("Mail anna.svensson@foretag.se or call +46 70 123 45 67, (08) 123 45 67");
    assert.ok(!out.includes("anna.svensson"));
    assert.ok(!out.includes("123 45 67"));
    assert.ok(out.includes("name@example.com"));
  });

  it("leaves prices, dates and plain numbers alone", () => {
    const text = "$76 a month · 2026-10-28 · 1 440 000 visits · Order 12345678";
    assert.equal(scrubText(text), text);
  });
});

describe("cssUrlsAbsolute", () => {
  it("makes a sheet's urls absolute against the sheet", () => {
    const css = `@font-face{src:url(../fonts/a.woff2)} .x{background:url('/img/b.png')} .y{background:url("data:image/png;base64,AA")}`;
    const out = cssUrlsAbsolute(css, "https://site.test/assets/css/main.css");
    assert.ok(out.includes('url("https://site.test/assets/fonts/a.woff2")'));
    assert.ok(out.includes('url("https://site.test/img/b.png")'));
    assert.ok(out.includes('url("data:image/png;base64,AA")'));
  });
});

describe("cssUrlsIn", () => {
  it("lists each absolute url once, and no data: urls", () => {
    const css = 'a{b:url("https://s.test/f.woff2")} c{d:url("https://s.test/f.woff2")} e{f:url("data:x")}';
    assert.deepEqual(cssUrlsIn(css), ["https://s.test/f.woff2"]);
  });
});

describe("lighter", () => {
  const heavy = SHRINK_OVER_BYTES + 1;

  it("keeps a picture that is light already", async () => {
    const blob = new Blob([new Uint8Array(1000)], { type: "image/png" });
    assert.equal(await lighter(blob, 800), blob);
  });

  it("keeps fonts, drawings and GIFs as they are, however heavy", async () => {
    for (const type of ["font/woff2", "image/svg+xml", "image/gif"]) {
      const blob = new Blob([new Uint8Array(heavy)], { type });
      assert.equal(await lighter(blob, 800), blob, type);
    }
  });

  it("keeps a picture where the browser cannot draw it again", async () => {
    // Node has no createImageBitmap: as an old browser, nothing is drawn.
    const blob = new Blob([new Uint8Array(heavy)], { type: "image/png" });
    assert.equal(await lighter(blob, 800), blob);
  });
});

describe("sideFor", () => {
  const img = (w, h, nw, nh) => ({
    getBoundingClientRect: () => ({ width: w, height: h }),
    naturalWidth: nw,
    naturalHeight: nh,
  });

  it("is twice what a cover picture is shown at, by the scale it is drawn at", () => {
    // 1200 x 896 in a 395 x 395 card is drawn at 395 / 896: 529 px wide.
    assert.equal(sideFor(img(395, 395, 1200, 896)), Math.round(1200 * (395 / 896) * 2));
  });

  it("stays between the smallest and largest side", () => {
    assert.equal(sideFor(img(40, 40, 1200, 1200)), SHRINK_MIN_SIDE);
    assert.equal(sideFor(img(1338, 753, 1376, 768)), SHRINK_MAX_SIDE);
  });

  it("is the largest side for a picture not loaded or not shown", () => {
    assert.equal(sideFor(img(370, 277, 0, 0)), SHRINK_MAX_SIDE);
    assert.equal(sideFor(img(0, 0, 1200, 896)), SHRINK_MAX_SIDE);
  });
});

describe("copyOtherPage", () => {
  it("copies only a page of this site, named by a path from its root (AVO-1371)", async () => {
    for (const path of ["https://x.test/a", "//x.test/a", "/\\x.test", "about", "", "/" + "a".repeat(400), 7]) {
      await assert.rejects(copyOtherPage(path), /^Error: path$/, String(path));
    }
  });
});
