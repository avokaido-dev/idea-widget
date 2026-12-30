/**
 * Avokaido idea widget 1.29.0 — one script tag on your page.
 *
 *   <script src="https://app-avokaido-eu.web.app/widget/v1.js"
 *           data-key="avk_YOUR_KEY" defer></script>
 *
 * GENERATED FILE — edit src/theme.js, src/copy.js, src/page.js, src/watch.js, src/intro.js, src/widget.js or src/script-tag.js and run
 * `npm run build`. Source, licence and docs: https://github.com/avokaido-dev/idea-widget
 *
 * VERSIONED IN THE PATH. You paste this once and never touch it again, so
 * `v1.js` has to keep meaning what it meant the day you pasted it. A change
 * that would break an existing embed goes to `v2.js`.
 */
(function () {
  "use strict";

/**
 * Looking like the site it sits on — the theme matcher.
 *
 * The box sits on somebody else's page, and a dark-green card with a
 * lightbulb on a blue booking app reads as an advert for somebody else. So
 * the widget reads the page's look — its primary colour, text colour,
 * background, fonts, text size and corner radius — puts them into the roles
 * avo-design-tokens uses, and works out the rest from those with contrast
 * checks. The launcher and the dock take the result as CSS variables, and the
 * chat inside the frame is handed the same set (`avokaido:theme`).
 *
 * A PORT, NOT A REWRITE. The maths is the design handoff's reference matcher
 * (`tokens/theme-matcher.js`) line for line, because that file is what drew
 * the approved pictures: every example theme in them is reproduced exactly by
 * `derive`, and `test/theme.test.mjs` holds it to that. Change a number here
 * and the widget stops matching its own design.
 *
 * AVO DEFAULT IS THE ANSWER WHENEVER THERE IS DOUBT. A site counts as matched
 * only when a primary colour is found; otherwise every value is Avo's. Half a
 * match — a found font with Avo's green — looks worse than not matching at
 * all. And nothing here may break the widget: `matchTheme` catches everything
 * and answers Avo default, because a page whose styles cannot be read is not a
 * reason somebody cannot make a suggestion.
 *
 * READ-ONLY ON THE HOST PAGE. Computed styles and bounding boxes, nothing
 * written, no listener added. What is read goes into the widget's own shadow
 * root and into the frame; it is never put in a URL.
 *
 * Pure functions, no class, no DOM outside `readPage` and `pageFacts` — so all
 * of the rest can be tested in a package that deliberately has no jsdom.
 */

/** Avo default: layer-2 roles from avokaido-dev/avo-design-tokens (main). */
var AVO = {
  primary: "#2C4112",
  primaryHover: "#445A2C",
  onPrimary: "#F5F3EC",
  primarySubtle: "#E3FACE",
  text: "#231502",
  background: "#F5F3EC",
  accent1: "#C5DC6B",
  fontHead: "'Space Grotesk', sans-serif",
  fontBody: "'Instrument Sans', Inter, sans-serif",
};

/** The seven values a theme is read as, from the page or the app's code. */
var THEME_KEYS = [
  "primary",
  "text",
  "background",
  "fontHead",
  "fontBody",
  "size",
  "radius",
];

/**
 * Where a page states its brand colour outright, checked in this order before
 * any button is looked at. A design system's own name first, then the common
 * ones: Bootstrap's, Material's, and the bare names people reach for.
 */
var PRIMARY_VARS = [
  "--avo-color-primary",
  "--color-primary",
  "--primary",
  "--brand",
  "--brand-primary",
  "--bs-primary",
  "--md-sys-color-primary",
];

/**
 * THE MOST ELEMENTS ONE READ LOOKS AT, per kind. Not part of the reference,
 * and not a change to its maths: a page of ten thousand divs is somebody
 * else's, and reading the style of every one of them on every open is a pause
 * we would be adding to their app. Document order puts the header and the
 * main content first, which is where the buttons and panels worth reading are.
 */
var MAX_SCAN = 4000;

/** "The app's theme" — the source named for a value given as a plain value. */
var APP_THEME = "the app's theme";

function parseColour(s) {
  if (!s) return null;
  s = String(s).trim();
  var m = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    var h = m[1];
    if (h.length === 3) {
      h = h
        .split("")
        .map(function (c) { return c + c; })
        .join("");
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }
  m = s.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  return null;
}

function colourOf(x) {
  return typeof x === "string" ? parseColour(x) : x;
}

function hexOf(c) {
  return (
    "#" +
    [c.r, c.g, c.b]
      .map(function (v) {
        return Math.max(0, Math.min(255, Math.round(v)))
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
      .toUpperCase()
  );
}

function mixColour(a, b, t) {
  a = colourOf(a);
  b = colourOf(b);
  return hexOf({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

function linear(v) {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function luminance(c) {
  c = colourOf(c);
  return 0.2126 * linear(c.r) + 0.7152 * linear(c.g) + 0.0722 * linear(c.b);
}

function contrastOf(a, b) {
  var x = luminance(a);
  var y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** OKLab chroma: how much colour there is, so a grey is never a brand. */
function chromaOf(c) {
  c = colourOf(c);
  var r = linear(c.r);
  var g = linear(c.g);
  var b = linear(c.b);
  var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  var A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  var B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return Math.sqrt(A * A + B * B);
}

/**
 * Whether a page's elements can be read, from what `pageFacts` found on it.
 *
 * EXPORTED FOR ITS TESTS: the decision is the half that can be checked
 * without a DOM, so it is out here, apart from the measuring.
 *
 * A CANVAS HAS NO ELEMENTS TO READ. A Flutter web app — and anything else
 * that draws itself into a canvas — leaves the page with one element and
 * nothing on it: no buttons, no panels, a body font nobody sees. Reading it
 * would "find" the browser's defaults and match the box to those, which is
 * worse than Avo default. So the page says so with `data-render="canvas"`, or
 * it is a Flutter app (`flutter-view` or `flt-glass-pane` on it), or a canvas
 * covers at least 60% of the window — and then its pixels are read instead
 * (`readCanvas`), and the app's code (the `theme` option) still wins.
 */
function pageReadable(facts) {
  if (!facts) return false;
  if (String(facts.render || "").trim().toLowerCase() === "canvas") return false;
  if (facts.flutter) return false;
  if (Number(facts.canvasShare) >= 0.6) return false;
  return true;
}

/**
 * What `pageReadable` decides on, measured: the root's `data-render`, whether
 * Flutter is on the page, and the largest share of the window one canvas
 * covers (only the part inside the window counts).
 */
function pageFacts(root) {
  var doc = root.ownerDocument || document;
  var win = doc.defaultView || window;
  var vw = win.innerWidth || doc.documentElement.clientWidth || 0;
  var vh = win.innerHeight || doc.documentElement.clientHeight || 0;
  var share = 0;
  if (vw > 0 && vh > 0) {
    var canvases = doc.querySelectorAll("canvas");
    for (var i = 0; i < canvases.length && i < MAX_SCAN; i++) {
      var r = canvases[i].getBoundingClientRect();
      var w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
      var h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      share = Math.max(share, (w * h) / (vw * vh));
    }
  }
  return {
    render: root.getAttribute ? root.getAttribute("data-render") : null,
    flutter: Boolean(doc.querySelector("flutter-view, flt-glass-pane")),
    canvasShare: share,
  };
}

/**
 * HOW MANY PIXELS A CANVAS READ LOOKS AT. The app's screen is drawn small
 * into a canvas of our own — about 438 × 274 for a 1440 × 900 window — and
 * every pixel of that is counted: enough for a line of text to leave its
 * colour behind, small enough to count in a few milliseconds on an open.
 */
var SAMPLE_PIXELS = 120000;

/**
 * THE SMALLEST BRAND, ON THE REAL SCREEN: about a 20 × 20 badge. The sample
 * is a fixed size, so on a big window every shape in it is smaller — on a
 * 2400 × 1300 window an avatar that is 60 sample pixels at 1440 × 900 is 24 —
 * and a floor counted only in sample pixels turns a screen's one brand mark
 * into nothing as the window grows. A colour passes when it covers 0.03% of
 * the sample (the floor up to about 1440 × 900) or this many CSS pixels,
 * whichever is less.
 */
var BRAND_AREA = 400;

/**
 * What an app drawn in a canvas shows, from its pixels: `{ primary, text,
 * background }`, each `{ v, src }` and each only when found — or null when
 * the canvas has not been drawn yet.
 *
 * EXPORTED FOR ITS TESTS: pixels in, colours out, no DOM — `readCanvas` does
 * the drawing and hands the bytes here.
 *
 * EXACT COLOURS, COUNTED. An app's flat colours — its background, its
 * panels, its buttons — come out of the drawing as the very same value
 * hundreds of times; the edges between them and the photos on them come out
 * as a scatter of values a few times each. So nothing is rounded or grouped:
 * a colour is counted only where it is exactly itself, and the scatter falls
 * under every threshold below.
 *
 * THE READ-OFF-THE-PAGE RULES, ON PIXELS. The background is the most-drawn
 * neutral colour covering at least 15% — the "largest neutral panel" of
 * `readPage`. The primary is the strongest colour, colour strength times the
 * square root of its area, as for a button, with the same 0.06 floor, so a
 * grey or a sage that is nearly grey is never a brand — and at least a small
 * badge's worth of the screen ([BRAND_AREA], `scale` being sample pixels per
 * CSS pixel), so the scatter at the edges of shapes is not one either. The text is the
 * most-drawn colour under that floor that holds 4.5:1 on that background —
 * under it, because a filled button outdraws the words on a screen, and a
 * colour strong enough to be a brand is not what an app writes in. Fonts,
 * size and corners are not in the pixels, so they stay Avo's.
 *
 * NOT YET DRAWN IS NOT A THEME: under half of what the canvases cover
 * opaque — an app still loading, a WebGL canvas that hands back an empty
 * picture — gives null, and Avo default stands until the next read.
 */
function paletteOf(data, covered, scale) {
  if (!data || !data.length) return null;
  var counts = new Map();
  var n = 0;
  for (var i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 250) continue;
    n++;
    var key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  if (n < 1000 || n < (covered || data.length / 4) * 0.5) return null;
  var cols = [];
  counts.forEach(function (count, key) {
    cols.push({ r: (key >> 16) & 255, g: (key >> 8) & 255, b: key & 255, n: count });
  });
  cols.sort(function (a, b) { return b.n - a.n; });
  var out = {};
  var bg = null;
  var j;
  for (j = 0; j < cols.length && cols[j].n >= n * 0.15; j++) {
    if (chromaOf(cols[j]) <= 0.04) {
      bg = cols[j];
      out.background = {
        v: hexOf(bg),
        src: "the app's screen, " + Math.round((bg.n / n) * 100) + "% of it",
      };
      break;
    }
  }
  var best = null;
  var minBrand = n * 0.0003;
  if (scale > 0) minBrand = Math.min(minBrand, BRAND_AREA * scale * scale);
  minBrand = Math.max(4, minBrand);
  for (j = 0; j < cols.length && cols[j].n >= minBrand; j++) {
    var ch = chromaOf(cols[j]);
    if (ch < 0.06) continue;
    var score = ch * Math.sqrt(cols[j].n);
    if (!best || score > best.score) best = { score: score, c: cols[j] };
  }
  if (best) out.primary = { v: hexOf(best.c), src: "the app's strongest colour, on its screen" };
  var under = bg || cols[0];
  var minText = Math.max(3, n * 0.0002);
  for (j = 0; j < cols.length && cols[j].n >= minText; j++) {
    if (chromaOf(cols[j]) < 0.06 && contrastOf(cols[j], under) >= 4.5) {
      out.text = { v: hexOf(cols[j]), src: "the app's text, on its screen" };
      break;
    }
  }
  return out;
}

/**
 * The canvases an app draws its screen into, in the order they are stacked.
 *
 * A FLUTTER APP'S OWN, NOT ANY ON THE PAGE: its canvases sit in
 * `flt-glass-pane`'s shadow root, and a canvas outside it — confetti thrown
 * over the app for a second, somebody's chart library — is not the app's
 * look. Anything else drawn into a canvas gives its largest one.
 */
function appCanvases(doc, win) {
  var found = [];
  var hosts = doc.querySelectorAll("flutter-view, flt-glass-pane");
  for (var i = 0; i < hosts.length; i++) {
    [hosts[i], hosts[i].shadowRoot].forEach(function (scope) {
      if (!scope) return;
      var list = scope.querySelectorAll("canvas");
      for (var k = 0; k < list.length && found.length < 16; k++) {
        if (found.indexOf(list[k]) < 0) found.push(list[k]);
      }
    });
  }
  if (found.length) return found;
  var vw = win.innerWidth || 0;
  var vh = win.innerHeight || 0;
  var biggest = null;
  var all = doc.querySelectorAll("canvas");
  for (var j = 0; j < all.length && j < MAX_SCAN; j++) {
    var r = all[j].getBoundingClientRect();
    var area =
      Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) *
      Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    if (area && (!biggest || area > biggest.area)) biggest = { area: area, el: all[j] };
  }
  return biggest ? [biggest.el] : [];
}

/**
 * What an app drawn in a canvas shows — `readPage`'s answer for a page whose
 * elements cannot be read: `{ readable: true, primary, text, background }`
 * as found, or `{ readable: false }` when nothing could be.
 *
 * THE APP'S SCREEN, DRAWN SMALL INTO A CANVAS OF OUR OWN — made here, never
 * put on the page, and gone when this returns — and handed to `paletteOf` as
 * bytes. Only the canvases are drawn, so the widget's own launcher and box,
 * which are elements, are never in what is read.
 *
 * WHAT IS ON THE SCREEN STAYS HERE. Three colours come out; the pixels —
 * which are somebody's bookings, somebody's name — are counted and dropped,
 * never kept, posted or put in a URL.
 *
 * A CANVAS WE MAY NOT READ IS NOT AN ERROR: one with a picture from another
 * site on it refuses `getImageData`, and that page simply gets Avo default.
 *
 * NOT DRAWN YET SAYS SO: `{ readable: false, waiting: true }` when there is
 * no canvas yet, or nothing on it — an app still loading, or one in a tab
 * nobody has looked at, which the browser does not draw. A later read can
 * find what this one could not, so the widget reads again (`matchTheme`'s
 * `waiting`). A refusal is final and does not wait.
 */
function readCanvas(doc) {
  try {
    var win = doc.defaultView || window;
    var vw = win.innerWidth || doc.documentElement.clientWidth || 0;
    var vh = win.innerHeight || doc.documentElement.clientHeight || 0;
    var canvases = appCanvases(doc, win);
    if (!vw || !vh || !canvases.length) return { readable: false, waiting: true };
    var k = Math.min(1, Math.sqrt(SAMPLE_PIXELS / (vw * vh)));
    var w = Math.max(1, Math.round(vw * k));
    var h = Math.max(1, Math.round(vh * k));
    var sample = doc.createElement("canvas");
    sample.width = w;
    sample.height = h;
    var ctx = sample.getContext("2d", { willReadFrequently: true });
    if (!ctx) return { readable: false };
    var covered = 0;
    for (var i = 0; i < canvases.length; i++) {
      var r = canvases[i].getBoundingClientRect();
      if (!r.width || !r.height || !canvases[i].width || !canvases[i].height) continue;
      ctx.drawImage(canvases[i], r.left * k, r.top * k, r.width * k, r.height * k);
      var cw = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0));
      var chh = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      covered = Math.max(covered, cw * chh * k * k);
    }
    if (!covered) return { readable: false, waiting: true };
    var found = paletteOf(ctx.getImageData(0, 0, w, h).data, covered, k);
    if (!found) return { readable: false, waiting: true };
    found.readable = true;
    return found;
  } catch (e) {
    return { readable: false };
  }
}

/**
 * What the page shows: the seven values, each `{ v, src }`, where `src` says
 * where on the page it came from. For a page drawn in a canvas (see
 * `pageReadable`) the colours read off its pixels, or `{ readable: false }`
 * — see `readCanvas`; null for no root.
 *
 * The reference's rules, in its order: a page variable for the primary if it
 * is a real colour; then the most prominent coloured button — colour strength
 * times the square root of its area, at least 60% opaque — for the primary
 * (when no variable gave one) and the corner radius; the page's text colour;
 * the largest neutral panel covering 15% of the page, else the page
 * background; the body font, the first h1 or h2's font, and the text size.
 */
function readPage(root) {
  if (!root) return null;
  var doc = root.ownerDocument || document;
  if (!pageReadable(pageFacts(root))) return readCanvas(doc);
  var win = doc.defaultView || window;
  var styleOf = function (el) { return win.getComputedStyle(el); };
  var cs = styleOf(root);
  var out = { readable: true };
  var i;
  for (i = 0; i < PRIMARY_VARS.length; i++) {
    var n = PRIMARY_VARS[i];
    var pv = parseColour(cs.getPropertyValue(n));
    if (pv && chromaOf(pv) >= 0.06) {
      out.primary = { v: hexOf(pv), src: n + " (page variable)" };
      break;
    }
  }
  var best = null;
  var buttons = root.querySelectorAll('button, a, [role="button"], input[type="submit"]');
  for (i = 0; i < buttons.length && i < MAX_SCAN; i++) {
    var el = buttons[i];
    var st = styleOf(el);
    var c = parseColour(st.backgroundColor);
    if (!c || c.a < 0.6) continue;
    var r = el.getBoundingClientRect();
    var area = r.width * r.height;
    if (!area) continue;
    var ch = chromaOf(c);
    if (ch < 0.06) continue;
    var score = ch * Math.sqrt(area);
    if (!best || score > best.score) best = { score: score, c: c, el: el, st: st };
  }
  if (best) {
    var label = "button “" + (best.el.textContent || "").trim().slice(0, 26) + "”";
    if (!out.primary) out.primary = { v: hexOf(best.c), src: label };
    var rad = parseFloat(best.st.borderTopLeftRadius);
    if (!isNaN(rad)) out.radius = { v: rad, src: label };
  }
  var tc = parseColour(cs.color);
  if (tc) out.text = { v: hexOf(tc), src: "page text" };
  var surf = null;
  var rootArea = root.clientWidth * root.clientHeight;
  var panels = root.querySelectorAll("header, main, section, div");
  for (i = 0; i < panels.length && i < MAX_SCAN; i++) {
    var pc = parseColour(styleOf(panels[i]).backgroundColor);
    if (!pc || pc.a < 0.9 || chromaOf(pc) > 0.04) continue;
    var pr = panels[i].getBoundingClientRect();
    var parea = pr.width * pr.height;
    if (parea < rootArea * 0.15) continue;
    if (!surf || parea > surf.area) surf = { area: parea, c: pc };
  }
  var bg = parseColour(cs.backgroundColor);
  if (surf) out.background = { v: hexOf(surf.c), src: "largest panel on the page" };
  else if (bg && bg.a > 0.9) out.background = { v: hexOf(bg), src: "page background" };
  out.fontBody = { v: cs.fontFamily, src: "page text" };
  var head = root.querySelector("h1, h2");
  if (head) {
    out.fontHead = {
      v: styleOf(head).fontFamily,
      src: head.tagName.toLowerCase() + " “" + head.textContent.trim().slice(0, 20) + "”",
    };
  }
  var fs = parseFloat(cs.fontSize);
  if (fs) out.size = { v: fs, src: "page text" };
  return out;
}

/**
 * The page's values and the app's code's, as one set: each `{ v, src, from }`
 * with `from` either `"repo"` or `"page"`.
 *
 * THE APP'S CODE WINS, value by value. A theme read from the repository is
 * what the app was written to look like; the page is what one screen of it
 * happens to show — a promo banner's button can outscore the real primary.
 * A page that cannot be read gives nothing, so the code alone themes it.
 */
function merge(page, repo) {
  var found = {};
  THEME_KEYS.forEach(function (k) {
    if (repo && repo[k]) found[k] = { v: repo[k].v, src: repo[k].src, from: "repo" };
    else if (page && page.readable && page[k]) {
      found[k] = { v: page[k].v, src: page[k].src, from: "page" };
    }
  });
  return found;
}

/**
 * Everything else, worked out from what was found — the reference's rules,
 * exactly, which is what makes the pictures and the widget agree.
 *
 * The text keeps 4.5:1 on the background or becomes Avo's ink (or Avo's paper
 * on a dark page); the primary is deepened toward the text in 10% steps until
 * it holds 3:1; on-primary is white when white holds 4.5:1; the rest — hover,
 * subtle, bubble, muted, borders, input, accent, radii, shadow — are mixes of
 * those, each checked where it carries text. `src` says, per role, whether
 * the value was read (`"page"` or `"repo"`), worked out (`"derived"`), or is
 * Avo's (`"avo"`), and from where.
 */
function derive(found) {
  found = found || {};
  var A = AVO;
  var matched = !!found.primary;
  var R = {};
  var src = {};
  var set = function (k, v, tag, text) {
    R[k] = v;
    src[k] = { tag: tag, text: text };
  };
  var avo = "avo-design-tokens";
  if (!matched) {
    set("primary", A.primary, "avo", avo);
    set("onPrimary", A.onPrimary, "avo", avo);
    set("primaryHover", A.primaryHover, "avo", avo);
    set("primarySubtle", A.primarySubtle, "avo", avo);
    set("text", A.text, "avo", avo);
    set("background", A.background, "avo", avo);
    set("fontHead", A.fontHead, "avo", avo);
    set("fontBody", A.fontBody, "avo", avo);
    set("size", 16, "avo", "text.body-regular");
    set("radius", 12, "avo", "widget default, no token yet");
  } else {
    var bg0 = found.background ? found.background.v : A.background;
    if (found.background) set("background", bg0, found.background.from, found.background.src);
    else set("background", bg0, "avo", avo);
    var dark0 = luminance(bg0) < 0.3;
    var text0;
    if (found.text && contrastOf(found.text.v, bg0) >= 4.5) {
      text0 = found.text.v;
      set("text", text0, found.text.from, found.text.src);
    } else {
      text0 = dark0 ? "#F5F3EC" : A.text;
      set("text", text0, "avo", found.text ? "page text was too faint" : avo);
    }
    var pr0 = found.primary.v;
    var n = 0;
    while (contrastOf(pr0, bg0) < 3 && n < 24) {
      pr0 = mixColour(pr0, text0, 0.1);
      n++;
    }
    set(
      "primary",
      pr0,
      found.primary.from,
      found.primary.src + (n ? ", deepened to pass 3:1" : ""),
    );
    var onP = contrastOf("#FFFFFF", pr0) >= 4.5 ? "#FFFFFF" : dark0 ? bg0 : text0;
    set(
      "onPrimary",
      onP,
      "derived",
      (onP === "#FFFFFF" ? "white" : "dark ink") +
        " on primary, " +
        contrastOf(onP, pr0).toFixed(1) +
        ":1",
    );
    set(
      "primaryHover",
      dark0 ? mixColour(pr0, "#FFFFFF", 0.16) : mixColour(pr0, "#000000", 0.14),
      "derived",
      dark0 ? "primary, a step lighter" : "primary, a step darker",
    );
    set(
      "primarySubtle",
      mixColour(bg0, pr0, dark0 ? 0.2 : 0.1),
      "derived",
      "primary at " + (dark0 ? 20 : 10) + "% over the background",
    );
    if (found.fontBody) set("fontBody", found.fontBody.v, found.fontBody.from, found.fontBody.src);
    else set("fontBody", A.fontBody, "avo", avo);
    if (found.fontHead) set("fontHead", found.fontHead.v, found.fontHead.from, found.fontHead.src);
    else if (found.fontBody) set("fontHead", found.fontBody.v, "derived", "same as body");
    else set("fontHead", A.fontHead, "avo", avo);
    if (found.size) {
      set("size", Math.max(14, Math.min(18, Math.round(found.size.v))), found.size.from, found.size.src);
    } else set("size", 16, "avo", "text.body-regular");
    if (found.radius) {
      set(
        "radius",
        Math.max(0, Math.min(24, Math.round(found.radius.v))),
        found.radius.from,
        found.radius.src,
      );
    } else set("radius", 12, "avo", "widget default, no token yet");
  }
  var bg = R.background;
  var text = R.text;
  var pr = R.primary;
  var dark = luminance(bg) < 0.3;
  var nearWhite = luminance(bg) > 0.97;
  var bubble = dark
    ? mixColour(bg, text, 0.06)
    : nearWhite
      ? mixColour(bg, text, 0.04)
      : mixColour(bg, "#FFFFFF", 0.6);
  var mt = 0.35;
  var muted = mixColour(text, bg, mt);
  while (contrastOf(muted, bubble) < 4.5 && mt > 0.05) {
    mt -= 0.05;
    muted = mixColour(text, bg, mt);
  }
  var pt = pr;
  var k = 0;
  while (contrastOf(pt, bg) < 4.5 && k < 24) {
    pt = mixColour(pt, text, 0.1);
    k++;
  }
  var tc = parseColour(text);
  return {
    matched: matched,
    src: src,
    dark: dark,
    primary: pr,
    primaryHover: R.primaryHover,
    onPrimary: R.onPrimary,
    primarySubtle: R.primarySubtle,
    primaryText: pt,
    text: text,
    muted: muted,
    bg: bg,
    bubble: bubble,
    border: mixColour(bg, text, dark ? 0.16 : 0.13),
    borderStrong: mixColour(bg, text, 0.45),
    inputBg: dark ? mixColour(bg, text, 0.04) : nearWhite ? "#FFFFFF" : mixColour(bg, "#FFFFFF", 0.7),
    accent: matched ? mixColour(pr, bg, dark ? 0.5 : 0.62) : A.accent1,
    fontHead: R.fontHead,
    fontBody: R.fontBody,
    size: R.size,
    radius: R.radius,
    chipRadius: matched ? (R.radius >= 18 ? 999 : R.radius) : 999,
    panelRadius: Math.min(24, Math.max(8, R.radius + 8)),
    bubbleRadius: Math.min(20, Math.max(6, R.radius + 4)),
    shadow: dark
      ? "0 24px 56px -16px rgba(0,0,0,.65), 0 2px 8px rgba(0,0,0,.35)"
      : "0 24px 56px -16px rgba(" + tc.r + "," + tc.g + "," + tc.b + ",.30), 0 2px 8px rgba(" +
        tc.r + "," + tc.g + "," + tc.b + ",.08)",
  };
}

/**
 * The widget's tokens: the only names its styles, and the chat's, read. Any
 * theme is just a different set of values for the same names.
 */
function toCssVars(t) {
  return {
    "--w-primary": t.primary,
    "--w-primary-hover": t.primaryHover,
    "--w-on-primary": t.onPrimary,
    "--w-primary-subtle": t.primarySubtle,
    "--w-primary-text": t.primaryText,
    "--w-text": t.text,
    "--w-muted": t.muted,
    "--w-bg": t.bg,
    "--w-bubble": t.bubble,
    "--w-border": t.border,
    "--w-border-strong": t.borderStrong,
    "--w-input-bg": t.inputBg,
    "--w-accent": t.accent,
    "--w-font-head": t.fontHead,
    "--w-font-body": t.fontBody,
    "--w-size": t.size + "px",
    "--w-radius": t.radius + "px",
    "--w-radius-chip": t.chipRadius + "px",
    "--w-radius-bubble": t.bubbleRadius + "px",
    "--w-shadow": t.shadow,
    "--p-radius": t.panelRadius + "px",
    "--p-border": "1px solid " + t.border,
    "--p-shadow": t.shadow,
  };
}

/**
 * The theme for the widget right now: `{ vars, matched, from, src, waiting,
 * brand }`.
 *
 * `from` says what themed it — `"repo"` when the primary came from the app's
 * code, `"page"` when it was read off the page, `"avo"` when nothing was
 * found and Avo default stands. `src` is `derive`'s, role by role. `waiting`
 * is true when Avo default — or a remembered look — stands only because a
 * canvas app has not drawn its screen yet (see `readCanvas`) — worth reading
 * again soon. `brand` is what to remember of this read for the next one, or
 * null (see `fillFromBrand`).
 *
 * `repo` is the `theme` option as `themeOption` leaves it: read values from
 * the app's code, which win over the page; `"avo"`, which switches matching
 * off; or null. `remembered` is a `brand` from an earlier read of this site,
 * or null.
 *
 * NEVER THROWS. A host page whose styles cannot be read — a browser quirk, a
 * getter somebody overrode, a document mid-teardown — gets Avo default, not a
 * widget that failed to open.
 */
function matchTheme(root, repo, remembered) {
  try {
    if (repo === "avo") return themeResult(derive({}), {});
    var page = readPage(root);
    var found = merge(page, repo && typeof repo === "object" ? sideOf(repo, page) : null);
    var waiting = Boolean(page && page.waiting);
    var kept = fillFromBrand(found, page, brandOf(remembered), waiting);
    var theme = derive(found);
    // A canvas not drawn yet is read again while the look still leans on it:
    // nothing matched, memory standing in, or a primary from the code or the
    // design system with the page's own background still to come.
    return themeResult(theme, found, waiting && (!theme.matched || kept || !found.background));
  } catch (err) {
    if (typeof console !== "undefined" && console.warn) {
      console.warn("[avokaido] could not read the page's theme; using Avo default", err);
    }
    return themeResult(derive({}), {});
  }
}

function themeResult(theme, found, waiting) {
  return {
    vars: toCssVars(theme),
    matched: theme.matched,
    from: theme.matched ? found.primary.from : "avo",
    src: theme.src,
    waiting: Boolean(waiting),
    brand: brandToKeep(found),
  };
}

var REMEMBERED = "remembered from another screen of this site";

/**
 * A remembered brand, cleaned: `{ primary, background, text }` as #RRGGBB
 * (text may be null), or null. It comes back out of the host page's storage,
 * which anything on that page can write, so it is taken only in the exact
 * shape it was kept in: six-digit hex colours, and a primary that is a colour.
 */
function brandOf(b) {
  if (!b || typeof b !== "object") return null;
  var hex = function (v) {
    return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : null;
  };
  var p = hex(b.primary);
  var bg = hex(b.background);
  if (!p || !bg || chromaOf(p) < 0.06) return null;
  return { primary: p, background: bg, text: hex(b.text) };
}

/** The same background, give or take what a resize blends into it. */
function sameColour(a, b) {
  a = colourOf(a);
  b = colourOf(b);
  return (
    Math.abs(a.r - b.r) <= 8 && Math.abs(a.g - b.g) <= 8 && Math.abs(a.b - b.b) <= 8
  );
}

/**
 * ONE SITE, ONE LOOK, FROM SCREEN TO SCREEN. A brand read off one screen of a
 * site is remembered (`brand`, kept by the widget in that site's own storage),
 * and fills in for a later read that found none:
 *
 * - The page shows the SAME BACKGROUND but no colour strong enough for a
 *   brand — Courtside's booking week, where the green is one small avatar and
 *   everything else is sage — so it is the same site on a quieter screen.
 *   The primary comes from memory; everything else is read now.
 * - The page has NOT DRAWN YET (`waiting`): a Flutter app after a refresh.
 *   The remembered look stands — every role the code or the design system
 *   did not give — until the read that follows finds the real one, rather
 *   than Avo's green flashing first. It stays `waiting`, so that read still
 *   happens.
 *
 * A different background is a different look — a site switched to light
 * mode — and memory is not used: half a match is still worse than none.
 * Returns whether memory filled anything.
 */
function fillFromBrand(found, page, brand, waiting) {
  if (!brand) return false;
  if (waiting) {
    var filled = false;
    var fill = function (k, v) {
      if (found[k] || !v) return;
      found[k] = { v: v, src: REMEMBERED, from: "page" };
      filled = true;
    };
    fill("primary", brand.primary);
    fill("background", brand.background);
    fill("text", brand.text);
    return filled;
  }
  if (found.primary) return false;
  if (!page || !page.readable || !found.background || found.background.from !== "page") return false;
  if (!sameColour(found.background.v, brand.background)) return false;
  found.primary = { v: brand.primary, src: REMEMBERED, from: "page" };
  return true;
}

/**
 * What to remember of this read: the primary and background read off the
 * page now (and its text), or null — nothing from the app's code, which is
 * there on every screen anyway, and nothing that was itself remembered.
 */
function brandToKeep(found) {
  var p = found.primary;
  var bg = found.background;
  if (!p || !bg || p.from !== "page" || bg.from !== "page") return null;
  if (p.src === REMEMBERED || bg.src === REMEMBERED) return null;
  return {
    primary: p.v,
    background: bg.v,
    text: found.text && found.text.from === "page" ? found.text.v : null,
  };
}

/**
 * The `theme` option, cleaned: `"avo"`, read values `{ key: { v, src } }`, or
 * null.
 *
 * TWO SHAPES IN, ONE OUT. A future scan of the repository hands over read
 * values with where each came from (`{ primary: { v: "#3451D1", src:
 * "app_theme.dart · colorScheme.primary" } }`); a person writing
 * `data-theme='{"primary":"#3451D1","radius":10}'` writes plain values, each
 * credited to "the app's theme".
 *
 * A BAD VALUE IS DROPPED, NOT TRUSTED. These go straight into colour maths
 * that cannot take "blue" and into CSS that must not take a brace, so a colour
 * must be a hex or rgb() colour, a size or radius a number ("15px" is 15),
 * and a font a plain font list. One wrong value costs that value, not the
 * theme: the page, then Avo default, fills the gap.
 */
function themeOption(value) {
  if (value == null) return null;
  if (typeof value === "string") {
    return value.trim().toLowerCase() === "avo" ? "avo" : null;
  }
  if (typeof value !== "object" || Array.isArray(value)) return null;
  var out = {};
  var any = false;
  THEME_KEYS.forEach(function (k) {
    var entry = value[k];
    if (entry == null) return;
    var boxed = typeof entry === "object" && !Array.isArray(entry);
    var v = cleanThemeValue(k, boxed ? entry.v : entry);
    if (v === null) {
      if (typeof console !== "undefined" && console.warn) {
        console.warn("[avokaido] theme." + k + " is not usable; ignoring it");
      }
      return;
    }
    var src = boxed && entry.src ? String(entry.src).slice(0, 120) : APP_THEME;
    out[k] = { v: v, src: src };
    any = true;
  });
  return any ? out : null;
}

/**
 * The design system saved in Avokaido for the link's app, as the audience
 * check hands it over — `{ primary, background, text, fontBody, fontHead,
 * radius, app }`, `app` null for the design system for all apps — cleaned
 * like a `theme` option and credited to it; or null.
 *
 * THE TEAM'S DESIGN SYSTEM, BETWEEN THE CODE AND THE PAGE. It is what the
 * team saved in Settings → Design system, the one Cloud Runner builds read,
 * so it outranks what one screen of the page happens to show — fonts and
 * corners included, which a canvas app's pixels never give. A `theme` in
 * the app's own code outranks it, value by value (`withSystem`). It comes
 * from our server, but through a public response, so every value is held
 * to the same rules as one written in a page's script tag.
 */
function systemTheme(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  var app =
    typeof value.app === "string" && /^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/.test(value.app)
      ? value.app
      : null;
  var src = (app ? app + "'s" : "all apps'") + " design system, in Avokaido";
  var boxed = {};
  THEME_KEYS.forEach(function (k) {
    var v = value[k];
    if (v != null && typeof v !== "object") boxed[k] = { v: v, src: src };
  });
  var out = themeOption(boxed);
  // ITS DARK SIDE, when the brand sheet has one: the primary, background
  // and text for dark screens, worn when the page is dark (`sideOf`).
  var dark = value.dark;
  if (dark && typeof dark === "object" && !Array.isArray(dark)) {
    var darkBoxed = {};
    ["primary", "background", "text"].forEach(function (k) {
      if (typeof dark[k] === "string") darkBoxed[k] = { v: dark[k], src: src + ", for dark screens" };
    });
    var darkOut = themeOption(darkBoxed);
    if (darkOut) {
      out = out || {};
      out.dark = darkOut;
    }
  }
  return out;
}

/** Whether the browser asks for dark screens. Never throws. */
function prefersDark() {
  try {
    return Boolean(
      typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
  } catch (e) {
    return false;
  }
}

/**
 * The side of a design system this page wears: its dark values on a dark
 * page, its light ones on a light page.
 *
 * THE PAGE SAYS WHICH. A read background — off the elements, or a canvas
 * app's pixels — decides; before there is one, the browser's own dark-mode
 * preference does, which is what a Flutter app on `ThemeMode.system`
 * follows. And a background (with its text) for the other kind of screen is
 * not this page's: a sheet with only light colours on a page that is dark
 * keeps its primary and leaves the background and text to the page.
 */
function sideOf(repo, page) {
  if (!repo || typeof repo !== "object") return repo;
  var read = page && page.readable && page.background ? page.background.v : null;
  var dark = read ? luminance(read) < 0.3 : prefersDark();
  var side = dark ? repo.dark || {} : {};
  var out = {};
  THEME_KEYS.forEach(function (k) {
    var v = side[k] || repo[k];
    if (v) out[k] = v;
  });
  if (read && out.background && luminance(out.background.v) < 0.3 !== dark) {
    delete out.background;
    delete out.text;
  }
  return out;
}

/**
 * The theme a read uses when the team has a design system: the app's code
 * ([code], a cleaned `theme` option) over the design system ([system]),
 * value by value. `"avo"` stays `"avo"`.
 */
function withSystem(code, system) {
  if (!system || code === "avo") return code;
  if (!code) return system;
  var out = {};
  THEME_KEYS.forEach(function (k) {
    if (code[k]) out[k] = code[k];
    else if (system[k]) out[k] = system[k];
  });
  // The dark side only for what the code left to the design system.
  if (system.dark) {
    var dark = {};
    var any = false;
    THEME_KEYS.forEach(function (k) {
      if (!code[k] && system.dark[k]) {
        dark[k] = system.dark[k];
        any = true;
      }
    });
    if (any) out.dark = dark;
  }
  return out;
}

function cleanThemeValue(k, v) {
  if (k === "primary" || k === "text" || k === "background") {
    var c = typeof v === "string" ? parseColour(v) : null;
    if (!c || !isFinite(c.r) || !isFinite(c.g) || !isFinite(c.b)) return null;
    return hexOf(c);
  }
  if (k === "size" || k === "radius") {
    var n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
    return isFinite(n) && n >= 0 ? n : null;
  }
  // A font list: names, quotes, commas and hyphens, and nothing that could
  // end the declaration it is put in.
  if (typeof v !== "string") return null;
  var f = v.trim();
  if (!f || f.length > 200 || /[;{}<>\\]/.test(f)) return null;
  return f;
}

/** Families that name no font of the site's own — dropped by `launcherFont`. */
var GENERIC_FONTS = [
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "math",
  "emoji",
  "fangsong",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "-apple-system",
  "blinkmacsystemfont",
  "inherit",
  "initial",
  "unset",
];

/**
 * The launcher's font: the theme's body font, then the system's.
 *
 * THE SYSTEM FONT, NOT THE BROWSER'S DEFAULT, BEHIND IT. A font list read off
 * a page ends in a generic family — `sans-serif` — which always matches, so a
 * site font this page has not loaded (Avo's own Instrument Sans, on somebody
 * else's site) would land on Arial, where the launcher has always been
 * system-ui. So the generic families go, and the system stack goes after
 * whatever names are left.
 */
function launcherFont(fontBody) {
  var names = String(fontBody || "")
    .split(",")
    .map(function (part) { return part.trim(); })
    .filter(function (part) {
      if (!part || !/^(["'])?[\w .\-]+\1?$/.test(part)) return false;
      var bare = part.replace(/^["']|["']$/g, "").toLowerCase();
      return GENERIC_FONTS.indexOf(bare) < 0;
    })
    .slice(0, 4);
  return names.concat(["system-ui", "-apple-system", "'Segoe UI'", "sans-serif"]).join(", ");
}


/**
 * A COPY OF THE PAGE AS THE PERSON SEES IT — the half of a before-and-after
 * only this script can take, because only this script runs on your page.
 *
 * The chat asks for it (`avokaido:copy`) when somebody says "Yes, show me" to
 * seeing their suggestion on the page before sending it. The server draws the
 * change into the copy and shows the two side by side. Nothing is copied
 * before that answer, and nothing at all with `pageCopy: false`
 * (`data-page-copy="off"`).
 *
 * WHAT IS KEPT: the markup as it is NOW — menus open, tabs chosen, rows
 * loaded, not what the server first sent — with every stylesheet this page
 * can read inlined in order, and its own fonts and pictures inside the copy.
 * The copy is shown where nothing may be loaded from anywhere, so what is not
 * inside it is not shown: a picture from another site that does not allow
 * reading it becomes a blank of the same size.
 *
 * WHAT IS LEFT BEHIND: every script (a copy that runs would fetch, track and
 * redraw), frames, this widget, and anything somebody typed. Text that looks
 * like an email address or a phone number is replaced before it leaves, and
 * the server cleans the copy again as if nobody had (this page is not a trust
 * boundary, and it does not pretend to be one).
 */

/** The largest copy sent. Past it the pictures go, and then the copy does. */
var COPY_MAX_CHARS = 7500000;

/** One picture, inlined, at most; and at most this many pictures. */
var IMAGE_MAX_BYTES = 1500000;
var IMAGES_MAX = 120;

/**
 * A picture heavier than this is drawn again before it goes in: no bigger
 * than twice the size it is shown at (and never past [SHRINK_MAX_SIDE] on its
 * longest side), as a lighter kind of file. A site's own photos are often
 * far heavier than what is on screen — a 1200 × 896 PNG of 1.8 MB in a card
 * 400 pixels wide — and would otherwise be left out of the copy, or push it
 * past [COPY_MAX_CHARS] so that every picture goes.
 */
var SHRINK_OVER_BYTES = 200000;
var SHRINK_MAX_SIDE = 1600;
var SHRINK_MIN_SIDE = 480;
var SHRINK_QUALITY = 0.82;

/** A transparent pixel, for a picture that cannot come along. */
var BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

var EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
/** International numbers and ones written with an area code in brackets. */
var PHONE = /\+\d[\d\s().-]{7,}\d|\(\d{2,5}\)\s?\d[\d\s-]{4,}\d/g;

/** Text with emails and phone numbers swapped for made-up ones. */
function scrubText(text) {
  return String(text)
    .replace(EMAIL, "name@example.com")
    .replace(PHONE, "+46 70 000 00 00");
}

/** `url(…)` in a stylesheet, made absolute against the sheet it came from. */
function cssUrlsAbsolute(css, base) {
  return String(css).replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, function (all, q, u) {
    if (/^(data:|#)/.test(u)) return all;
    try {
      return 'url("' + new URL(u, base).href + '")';
    } catch (e) {
      return all;
    }
  });
}

/**
 * The `url("…")`s a stylesheet loads that may come along: fonts in
 * `@font-face` always, other pictures (backgrounds) too, each once. Only
 * absolute ones — see [cssUrlsAbsolute].
 */
function cssUrlsIn(css) {
  var found = [];
  String(css).replace(/url\("(https?:[^"]+)"\)/g, function (all, u) {
    if (found.indexOf(u) < 0) found.push(u);
    return all;
  });
  return found;
}

/** A `Blob` as a data: URL. */
function dataUrl(blob) {
  return new Promise(function (resolve) {
    var reader = new FileReader();
    reader.onload = function () {
      resolve(String(reader.result));
    };
    reader.onerror = function () {
      resolve(null);
    };
    reader.readAsDataURL(blob);
  });
}

/** A canvas as a `Blob` of [type], or null where the browser cannot. */
function canvasBlob(canvas, type, quality) {
  return new Promise(function (resolve) {
    try {
      canvas.toBlob(function (blob) {
        resolve(blob);
      }, type, quality);
    } catch (e) {
      resolve(null);
    }
  });
}

/**
 * Whether a drawn picture has parts you can see through: read from a small
 * copy of it, where any such part still shows as less than full cover.
 */
function seeThrough(canvas) {
  try {
    var small = document.createElement("canvas");
    small.width = 48;
    small.height = 48;
    var ctx = small.getContext("2d");
    ctx.drawImage(canvas, 0, 0, 48, 48);
    var px = ctx.getImageData(0, 0, 48, 48).data;
    for (var i = 3; i < px.length; i += 4) if (px[i] < 250) return true;
    return false;
  } catch (e) {
    return true;
  }
}

/**
 * A picture as a lighter file (see [SHRINK_OVER_BYTES]): drawn again with
 * its longest side at most [side] pixels, as WebP where the browser writes
 * it, else JPEG — or PNG for one with see-through parts, which JPEG would
 * fill with black. A picture already light, a drawing (SVG), a GIF that may
 * move, anything that is not a picture (a font), one this browser cannot
 * draw, and one that would not come out lighter all stay as they are.
 */
function lighter(blob, side) {
  var type = String(blob.type || "").toLowerCase();
  if (blob.size <= SHRINK_OVER_BYTES) return Promise.resolve(blob);
  if (/svg|gif/.test(type) || (type && type.indexOf("image/") !== 0)) return Promise.resolve(blob);
  if (typeof createImageBitmap !== "function") return Promise.resolve(blob);
  return createImageBitmap(blob)
    .then(function (bitmap) {
      var longest = Math.max(bitmap.width, bitmap.height);
      var k = longest > side ? side / longest : 1;
      var canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * k));
      canvas.height = Math.max(1, Math.round(bitmap.height * k));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      if (bitmap.close) bitmap.close();
      return canvasBlob(canvas, "image/webp", SHRINK_QUALITY).then(function (out) {
        if (out && out.type === "image/webp") return out;
        // Safari writes no WebP: it hands back a PNG instead.
        if (/png|webp|avif/.test(type) && seeThrough(canvas)) return canvasBlob(canvas, "image/png");
        return canvasBlob(canvas, "image/jpeg", SHRINK_QUALITY);
      });
    })
    .then(function (out) {
      return out && out.size < blob.size ? out : blob;
    })
    .catch(function () {
      return blob;
    });
}

/**
 * A URL's bytes as a data: URL, or null: from this page's own site as it
 * is, from anywhere else only if that site allows reading it. A picture
 * heavier than it needs to be comes as a lighter one ([lighter]), with its
 * longest side at most [side] pixels.
 *
 * ONCE MORE FROM THE NETWORK. A picture this page showed before its site
 * allowed reading it can sit in the browser's cache without that permission,
 * and the browser then refuses it from there; a second try skips the cache.
 */
function inline(url, cache, side) {
  if (cache[url] !== undefined) return cache[url];
  var sameSite = url.indexOf(location.origin + "/") === 0;
  var cross = { mode: "cors", credentials: "omit" };
  cache[url] = fetch(url, sameSite ? {} : cross)
    .catch(function (e) {
      if (sameSite) throw e;
      return fetch(url, { mode: "cors", credentials: "omit", cache: "reload" });
    })
    .then(function (r) {
      return r.ok ? r.blob() : null;
    })
    .then(function (blob) {
      return blob ? lighter(blob, side || SHRINK_MAX_SIDE) : null;
    })
    .then(function (blob) {
      return blob && blob.size <= IMAGE_MAX_BYTES ? dataUrl(blob) : null;
    })
    .catch(function () {
      return null;
    });
  return cache[url];
}

/**
 * The longest side a picture needs in the copy: twice what it is shown at
 * on this page — the copy is also seen at a second, larger size — between
 * [SHRINK_MIN_SIDE] and [SHRINK_MAX_SIDE]. A picture filling its box
 * (`object-fit: cover`) is shown larger than the box on one side, so it is
 * measured by the scale it is drawn at, not by the box.
 */
function sideFor(img) {
  var box = img.getBoundingClientRect();
  var w = img.naturalWidth;
  var h = img.naturalHeight;
  if (!w || !h || !box.width || !box.height) return SHRINK_MAX_SIDE;
  var shown = Math.max(w, h) * Math.max(box.width / w, box.height / h) * 2;
  return Math.round(Math.min(SHRINK_MAX_SIDE, Math.max(SHRINK_MIN_SIDE, shown)));
}

/** Every stylesheet [doc] can read, inlined in order, urls absolute. */
function styleText(doc) {
  var out = [];
  var sheets = Array.prototype.slice.call(doc.styleSheets);
  if (doc.adoptedStyleSheets) sheets = sheets.concat(doc.adoptedStyleSheets);
  sheets.forEach(function (sheet) {
    var owner = sheet.ownerNode;
    if (owner && owner.closest && owner.closest("[data-avokaido]")) return;
    try {
      var rules = Array.prototype.map
        .call(sheet.cssRules, function (r) {
          return r.cssText;
        })
        .join("\n");
      var css = cssUrlsAbsolute(rules, sheet.href || doc.location.href);
      var media = sheet.media && sheet.media.mediaText;
      out.push(media && media !== "all" ? "@media " + media + "{" + css + "}" : css);
    } catch (e) {
      /* Another site's sheet without CORS cannot be read. Its rules are
         missing from the copy; nothing else can be done from here. */
    }
  });
  return out.join("\n");
}

/** State held in properties rather than attributes, frozen into the copy. */
function freezeState(live, copy) {
  var a = live.querySelectorAll("input, textarea, select, details");
  var b = copy.querySelectorAll("input, textarea, select, details");
  for (var i = 0; i < a.length && i < b.length; i++) {
    var l = a[i];
    var c = b[i];
    if (l.tagName === "INPUT") {
      var type = (l.type || "text").toLowerCase();
      if (type === "checkbox" || type === "radio") {
        if (l.checked) c.setAttribute("checked", "");
        else c.removeAttribute("checked");
      } else if (/^(button|submit|reset|range|color)$/.test(type)) {
        c.setAttribute("value", l.value);
      } else {
        // What was typed stays on this page.
        c.setAttribute("value", "");
      }
    } else if (l.tagName === "TEXTAREA") {
      c.textContent = "";
    } else if (l.tagName === "SELECT") {
      Array.prototype.forEach.call(c.options, function (o, n) {
        if (l.options[n] && l.options[n].selected) o.setAttribute("selected", "");
        else o.removeAttribute("selected");
      });
    } else if (l.tagName === "DETAILS") {
      if (l.open) c.setAttribute("open", "");
      else c.removeAttribute("open");
    }
  }
}

/**
 * Pictures into the copy: `<img>` by what it shows now (`currentSrc`), and
 * canvases as pictures. Paired with the live page by position, before
 * anything is taken out of the copy.
 */
function pictures(live, copy, cache) {
  var waits = [];
  var a = live.querySelectorAll("img, canvas");
  var b = copy.querySelectorAll("img, canvas");
  var n = 0;
  for (var i = 0; i < a.length && i < b.length; i++) {
    (function (l, c) {
      if (l.tagName === "CANVAS") {
        var img = document.createElement("img");
        try {
          img.src = l.toDataURL();
        } catch (e) {
          img.src = BLANK;
        }
        img.style.cssText = l.style.cssText;
        img.className = l.className;
        img.width = l.width;
        img.height = l.height;
        c.parentNode.replaceChild(img, c);
        return;
      }
      var src = l.currentSrc || l.src || "";
      c.removeAttribute("srcset");
      c.removeAttribute("sizes");
      c.removeAttribute("loading");
      // Keeps its place whatever comes of the picture.
      if (!c.getAttribute("width") && l.width) c.setAttribute("width", String(l.width));
      if (!c.getAttribute("height") && l.height) c.setAttribute("height", String(l.height));
      if (/^data:/.test(src)) {
        c.setAttribute("src", src);
        return;
      }
      if (!src || ++n > IMAGES_MAX) {
        c.setAttribute("src", BLANK);
        return;
      }
      waits.push(
        inline(src, cache, sideFor(l)).then(function (url) {
          c.setAttribute("src", url || BLANK);
        }),
      );
    })(a[i], b[i]);
  }
  return Promise.all(waits);
}

/** Every `url("…")` in [css] that can come along, inside it. */
function inlineCss(css, cache) {
  var urls = cssUrlsIn(css);
  return Promise.all(
    urls.map(function (u) {
      return inline(u, cache);
    }),
  ).then(function (got) {
    var out = css;
    urls.forEach(function (u, i) {
      if (got[i]) out = out.split('url("' + u + '")').join('url("' + got[i] + '")');
    });
    return out;
  });
}

/**
 * The copy: one HTML document and the window it was seen in. Rejects with
 * `too_big` for a page that does not fit even without its pictures. [doc] is
 * this page, unless another page of the site was opened to be copied
 * ([copyOtherPage]).
 */
function copyPage(doc) {
  doc = doc || document;
  var win = doc.defaultView || window;
  var cache = {};
  var copy = doc.documentElement.cloneNode(true);
  freezeState(doc.documentElement, copy);
  return pictures(doc.documentElement, copy, cache)
    .then(function () {
      copy
        .querySelectorAll(
          "script, noscript, iframe, object, embed, template, [data-avokaido], " +
            "link, style, base, meta[http-equiv]",
        )
        .forEach(function (el) {
          el.parentNode.removeChild(el);
        });
      copy.querySelectorAll("*").forEach(function (el) {
        for (var i = el.attributes.length - 1; i >= 0; i--) {
          if (/^on/i.test(el.attributes[i].name)) el.removeAttribute(el.attributes[i].name);
        }
      });
      copy.querySelectorAll("a[href^='mailto:'], a[href^='tel:']").forEach(function (a) {
        a.setAttribute("href", "#");
      });
      pagePaths(doc, copy);
      var body = copy.querySelector("body") || copy;
      var walker = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT);
      var node;
      while ((node = walker.nextNode())) node.nodeValue = scrubText(node.nodeValue);
      return inlineCss(styleText(doc), cache);
    })
    .then(function (css) {
      var head = copy.querySelector("head");
      var meta = doc.createElement("meta");
      meta.setAttribute("charset", "utf-8");
      head.insertBefore(meta, head.firstChild);
      var style = doc.createElement("style");
      style.textContent = css;
      head.appendChild(style);
      // A copy is a picture: nothing moves, nothing waits to fade in.
      var still = doc.createElement("style");
      still.textContent =
        "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}";
      head.appendChild(still);
      var html = "<!doctype html>\n" + copy.outerHTML;
      if (html.length > COPY_MAX_CHARS) {
        // Too much with the pictures: without them, which keeps the layout.
        html = html.replace(/(<img\b[^>]*\bsrc=")data:[^"]*"/gi, '$1' + BLANK + '"');
        html = html.replace(/url\("data:image[^"]*"\)/gi, "none");
      }
      if (html.length > COPY_MAX_CHARS) throw new Error("too_big");
      return {
        html: html,
        width: win.innerWidth,
        height: win.innerHeight,
        scrollY: Math.round(win.scrollY),
        title: doc.title,
      };
    });
}

/**
 * A link to another page of this site, as a path from the site's root and
 * nothing after it: the copy keeps where it goes, and the canvas opens a copy
 * of that page when it is tried (AVO-1371). A link off the site, or within
 * the page, is left as it is, and goes nowhere in the copy.
 */
function pagePaths(doc, copy) {
  var here = doc.location.pathname;
  copy.querySelectorAll("a[href]").forEach(function (a) {
    var u;
    try {
      u = new URL(a.getAttribute("href"), doc.baseURI);
    } catch (e) {
      return;
    }
    if (u.origin !== doc.location.origin || !/^https?:$/.test(u.protocol)) return;
    // The path alone: a query is where `?token=` lives, and the copy never carries one along.
    if (u.pathname === here && u.hash) return;
    a.setAttribute("href", u.pathname);
  });
}

/** How long another page of the site may take to open, draw itself and be copied. */
var OTHER_PAGE_WAIT_MS = 20000;

/**
 * ANOTHER PAGE OF THIS SITE, copied like this one (AVO-1371: other pages on
 * the canvas). [path] is a path from the site's root; anything else is
 * refused. The page is opened out of sight in a frame the size of this
 * window — the same site, so it can be read like this page — given a moment
 * to draw itself ([drawn]), copied, and taken away. The widget in that frame
 * stays asleep (`data-avokaido-copy`, see script-tag.js). Rejects with
 * `path`, `timeout`, `too_big` or `failed`.
 */
function copyOtherPage(path) {
  return new Promise(function (resolve, reject) {
    var url = null;
    if (typeof path === "string" && path.length <= 400 && /^\/(?![\/\\])/.test(path)) {
      try {
        url = new URL(path, location.origin);
      } catch (e) {
        url = null;
      }
    }
    if (!url || url.origin !== location.origin) {
      reject(new Error("path"));
      return;
    }
    var w = window.innerWidth;
    var h = window.innerHeight;
    var frame = document.createElement("iframe");
    frame.setAttribute("data-avokaido-copy", "");
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("tabindex", "-1");
    frame.style.cssText =
      "position:fixed;top:0;left:" + -(w + 64) + "px;width:" + w + "px;height:" + h + "px;" +
      "border:0;margin:0;padding:0;visibility:hidden;pointer-events:none;z-index:-1";
    var done = false;
    var timer = setTimeout(function () {
      end(new Error("timeout"));
    }, OTHER_PAGE_WAIT_MS);
    function end(err, copy) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (frame.parentNode) frame.parentNode.removeChild(frame);
      if (err) reject(err);
      else resolve(copy);
    }
    frame.addEventListener("load", function () {
      var doc = null;
      try {
        doc = frame.contentDocument;
      } catch (e) {
        doc = null;
      }
      // Sent somewhere else on the way (another site's sign-in, say), or
      // refused in a frame: not a page of this site to copy.
      if (!doc || !doc.body || doc.location.origin !== location.origin) {
        end(new Error("failed"));
        return;
      }
      drawn(doc)
        .then(function () {
          return copyPage(doc);
        })
        .then(
          function (copy) {
            end(null, copy);
          },
          function (e) {
            end(e && e.message === "too_big" ? e : new Error("failed"));
          },
        );
    });
    frame.src = url.pathname;
    (document.body || document.documentElement).appendChild(frame);
  });
}

/** A page opened to be copied has drawn itself once it has been still this long… */
var DRAWN_QUIET_MS = 400;
/** …or once this long has passed: a page with a carousel is never still. */
var DRAWN_MAX_MS = 6000;

/**
 * Once a page opened in a frame has drawn itself: its fonts are in, it has
 * text, and nothing in it has changed for [DRAWN_QUIET_MS] — an app fills
 * itself in after it loads — or [DRAWN_MAX_MS] has passed.
 */
function drawn(doc) {
  return new Promise(function (resolve) {
    var start = Date.now();
    var last = start;
    var watch = null;
    try {
      watch = new doc.defaultView.MutationObserver(function () {
        last = Date.now();
      });
      watch.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
    } catch (e) {
      watch = null;
    }
    var fonts = doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve();
    Promise.resolve(fonts)
      .then(null, function () {})
      .then(function () {
        (function check() {
          var now = Date.now();
          var text = !!(doc.body && /\S/.test(doc.body.textContent || ""));
          if ((text && now - last >= DRAWN_QUIET_MS) || now - start >= DRAWN_MAX_MS) {
            if (watch) watch.disconnect();
            resolve();
            return;
          }
          setTimeout(check, 100);
        })();
      });
  });
}


/**
 * THE BOX'S HANDS ON THIS PAGE — reading it, pointing at it, and doing
 * what somebody asked, in their place.
 *
 * Somebody asks the box "how do I connect my Google Drive?" or "why does this
 * say Not connected yet?". The chat can only answer about the screen they are
 * looking at if it can read it, and the frame it lives in is another site: it
 * cannot. This script runs on the page, so it reads the page for the chat
 * (`avokaido:read`) as a short outline, and runs the one step at a time the
 * chat asks for (`avokaido:step`) — point at something, click it, type into
 * it, pick an option, scroll to it, go to a page, run one of the app's
 * actions.
 *
 * THE PERSON'S OWN HANDS, NOT MORE. Every step is something the person could
 * do themselves on the screen they are looking at: it clicks what they could
 * click, in their session, and the app's own checks decide what that is
 * allowed to do. Nothing here carries a credential or reaches past the page.
 * And because this page is where the step happens, this is where it is
 * refused — whatever the chat or the model behind it said:
 *
 *   - nothing hidden, disabled, gone, or inside this widget;
 *   - nothing inside `[data-avokaido-no-act]`, and nothing at all read from
 *     inside `[data-avokaido-private]`;
 *   - never a password, card, one-time code or other secret field: its value
 *     is not read and nothing is typed into it;
 *   - never another site, by a link or by a page to go to;
 *   - and before anything that submits, sends, pays, signs or deletes, the
 *     person says yes in the chat first (`confirmFor`) — the chat cannot
 *     skip it, because this script asks for it and only acts on a step that
 *     comes back marked as allowed.
 *
 * The app gets the last word too: a cancelable `avokaido:step` on the
 * document before every step, and `pageAgent: false` (`data-page-agent="off"`)
 * for a page the box must not read or touch at all.
 *
 * WHAT LEAVES: the outline — roles, names, the text on screen and the values
 * of ordinary fields — with emails and phone numbers replaced (`scrubText`,
 * from the page copy). The chat sends it to Avokaido with the question, where
 * it is used for the answer and not kept.
 *
 * Written over the DOM's plain properties (`childNodes`, `getAttribute`, …)
 * and an `env` for the parts only a browser knows — what is visible, what is
 * on screen — so the reading and the refusals can be tested without one.
 */

/** The longest outline sent. Past it, text off screen goes, then the end. */
var OUTLINE_MAX_CHARS = 30000;
/** The longest name, value or run of text in one line of it. */
var NAME_MAX = 100;
var VALUE_MAX = 120;
var TEXT_MAX = 240;
/** The most options listed for one select. */
var OPTIONS_MAX = 25;
/** The longest text the box may type in one step. */
var TYPE_MAX = 2000;
/** The longest note the box may pin to something it points at. */
var NOTE_MAX = 160;

/** Every step the chat may ask for. */
var STEP_TOOLS = ["point", "click", "type", "select", "scroll", "navigate", "action", "look_up"];

/**
 * HOW LONG A STEP WAITS BEFORE THE PAGE IS READ AGAIN. A click may open a
 * menu, add a row or route to the next screen, and the app needs a moment to
 * draw it; a typed field or a picked option is there at once, and a box
 * filling a form should not pause half a second between every field.
 */
function settleFor(tool) {
  if (tool === "click" || tool === "navigate" || tool === "action") return 450;
  if (tool === "look_up") return 0;
  return 60;
}

/**
 * A FLUTTER PAGE THAT CANNOT BE READ. Flutter draws on a canvas; what it puts
 * in the page for a reader is its accessibility tree, and that tree is only
 * built once accessibility is switched on — by a person's own key or click,
 * or by the app (`SemanticsBinding.instance.ensureSemantics()`), never by a
 * script on the page. Until then the page is one hidden "Enable
 * accessibility" button, and a reading that says nothing else reads as an
 * empty page still loading. This line says what it is instead; the server
 * matches it (`idea_agent.ts`), so change both together.
 */
var UNREADABLE_FLUTTER = "page could not be read: it is drawn on a canvas (Flutter) and its accessibility is off";

/**
 * `"none"` for a page that is not Flutter's, `"readable"` for one whose
 * accessibility tree is built, `"off"` for one whose is not.
 */
function flutterState(doc) {
  if (!doc || typeof doc.querySelector !== "function") return "none";
  if (!doc.querySelector("flutter-view, flt-glass-pane")) return "none";
  var host = doc.querySelector("flt-semantics-host");
  return host && host.querySelector("flt-semantics") ? "readable" : "off";
}

/**
 * A PAGE STILL LOADING SAYS SO (AVO-1222). A click that goes to the next
 * screen of a single-page app often draws a placeholder first and the real
 * content a moment later. The box read the page 450 ms after a click on a
 * shop's "All fruit", got the placeholder's hidden "Loading…", and told the
 * person the fruit was still loading while all twelve were on screen.
 *
 * Busy is what the page itself says: something shown with
 * `aria-busy="true"` (what Next.js' `loading.tsx` and most skeletons carry),
 * or a progress bar with no value, which is a spinner. A progress bar with a
 * value is a step counter or an upload, and can stay on the page for good.
 * Anything inside the widget's own [host] is not the page's.
 */
function pageBusy(doc, host) {
  if (!doc || typeof doc.querySelectorAll !== "function") return false;
  var marked = doc.querySelectorAll('[aria-busy="true"], [role="progressbar"]:not([aria-valuenow])');
  for (var i = 0; i < marked.length; i++) {
    var el = marked[i];
    if (host && typeof host.contains === "function" && host.contains(el)) continue;
    // Not drawn: `display: none`, or out of the page.
    if (typeof el.getClientRects === "function" && el.getClientRects().length === 0) continue;
    return true;
  }
  return false;
}

/**
 * WHEN AND WHERE THE PERSON IS ASKING: "today at 10" means their today, in
 * their time zone — `now: Thursday 12 November 2026, 10:02 (Europe/Stockholm,
 * UTC+01:00)`. The server matches the `now:` prefix.
 */
function nowLine(date, timeZone) {
  var d = date || new Date();
  var zone = timeZone;
  try {
    zone = zone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (e) {
    zone = "";
  }
  var day = "";
  try {
    var parts = new Intl.DateTimeFormat("en-GB", {
      weekday: "long", day: "numeric", month: "long", year: "numeric",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone || undefined,
    }).formatToParts(d);
    var get = function (t) {
      for (var i = 0; i < parts.length; i++) if (parts[i].type === t) return parts[i].value;
      return "";
    };
    day = get("weekday") + " " + get("day") + " " + get("month") + " " + get("year") + ", " + get("hour") + ":" + get("minute");
  } catch (e) {
    day = d.toISOString().slice(0, 16).replace("T", " ") + " UTC";
  }
  var off = -d.getTimezoneOffset();
  var sign = off >= 0 ? "+" : "-";
  var abs = Math.abs(off);
  var utc = "UTC" + sign + String(Math.floor(abs / 60)).padStart(2, "0") + ":" + String(abs % 60).padStart(2, "0");
  return "now: " + day + " (" + (zone ? zone + ", " : "") + utc + ")";
}

/** The longest description of a picked part of the page. */
var PICK_MAX_CHARS = 2000;
/** The most alerts a reading lists for the chat's suggestions. */
var ALERTS_MAX = 3;
var ALERT_ROLES = { alert: 1, status: 1, alertdialog: 0 };

var SKIP_TAGS = {
  SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, META: 1, LINK: 1, HEAD: 1,
  IFRAME: 1, FRAME: 1, OBJECT: 1, EMBED: 1, CANVAS: 1, VIDEO: 1, AUDIO: 1,
};

/** Text-like `<input>` types — the ones somebody types into. */
var TEXT_INPUTS = {
  "": 1, text: 1, search: 1, email: 1, url: 1, tel: 1, number: 1,
  date: 1, "datetime-local": 1, month: 1, week: 1, time: 1,
};

/** Landmarks: a line of their own, and what is inside indented under it. */
var LANDMARKS = {
  NAV: "navigation", MAIN: "main", FORM: "form", DIALOG: "dialog",
  ASIDE: "complementary", HEADER: "banner", FOOTER: "contentinfo",
  TABLE: "table", UL: "list", OL: "list",
};
var LANDMARK_ROLES = {
  navigation: 1, main: 1, form: 1, dialog: 1, alertdialog: 1, complementary: 1,
  banner: 1, contentinfo: 1, region: 1, table: 1, grid: 1, list: 1,
  menu: 1, menubar: 1, tablist: 1, listbox: 1, radiogroup: 1, toolbar: 1,
  tabpanel: 1, row: 1,
};

/** Roles a person acts on: a line each, with a ref. */
var CONTROL_ROLES = {
  button: 1, link: 1, textbox: 1, searchbox: 1, combobox: 1, checkbox: 1,
  radio: 1, switch: 1, slider: 1, spinbutton: 1, tab: 1, menuitem: 1,
  menuitemcheckbox: 1, menuitemradio: 1, option: 1, treeitem: 1,
};

/**
 * WORDS THAT MEAN THERE IS NO TAKING IT BACK. A click on something named with
 * one of them waits for the person's yes, whatever the model thought of it.
 * English and Swedish, the box's two languages so far; a submit button needs
 * no word at all.
 */
var CONFIRM_WORDS = new RegExp(
  "\\b(" + [
    "delete", "remove", "erase", "destroy", "discard", "revoke", "cancel",
    "archive", "deactivate", "disable", "unsubscribe", "terminate", "close account",
    "send", "submit", "publish", "post", "share", "invite", "transfer",
    "pay", "purchase", "buy", "order", "checkout", "subscribe", "upgrade", "downgrade",
    "sign", "approve", "reject", "confirm", "accept", "decline", "merge", "deploy",
    "reset", "log ?out", "sign ?out",
    "ta bort", "radera", "skicka", "betala", "köp", "beställ", "signera",
    "godkänn", "avbryt", "publicera", "bekräfta", "logga ut",
  ].join("|") + ")\\b",
  "i",
);

/** `autocomplete` tokens and field names that mark a secret. */
var SECRET_AUTOCOMPLETE = /\b(current-password|new-password|one-time-code|cc-[a-z-]+)\b/i;
var SECRET_NAME = /pass(word|wd|code)?|pwd|secret|token|api[-_ ]?key|otp|one[-_ ]?time|cvc|cvv|card[-_ ]?(number|no)|iban|ssn|personnummer|pin\b/i;

/** Emails and phone numbers out — the same rule as the page copy. */
var EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
var PHONE = /\+\d[\d\s().-]{7,}\d|\(\d{2,5}\)\s?\d[\d\s-]{4,}\d/g;

function scrub(text) {
  return String(text).replace(EMAIL, "name@example.com").replace(PHONE, "+46 70 000 00 00");
}

/** Whitespace collapsed, trimmed, cut to [max] with an ellipsis. */
function squash(text, max) {
  var s = String(text == null ? "" : text).replace(/\s+/g, " ").trim();
  return max && s.length > max ? s.slice(0, max - 1) + "…" : s;
}

/** A quoted, scrubbed, cut piece of text for one line of the outline. */
function quoted(text, max) {
  return JSON.stringify(squash(scrub(text), max));
}

function tagOf(el) {
  return el && el.tagName ? String(el.tagName).toUpperCase() : "";
}

function attr(el, name) {
  if (!el || typeof el.getAttribute !== "function") return null;
  var v = el.getAttribute(name);
  return v == null ? null : String(v);
}

function parentOf(node) {
  if (!node) return null;
  if (node.parentElement) return node.parentElement;
  var p = node.parentNode;
  // Out of an open shadow root, to the element hosting it.
  if (p && p.nodeType === 11 && p.host) return p.host;
  return p && p.nodeType === 1 ? p : null;
}

/** The nearest element, this one or above it, that [test] holds for. */
function closest(el, test) {
  for (var n = el; n; n = parentOf(n)) {
    if (n.nodeType === 1 && test(n)) return n;
  }
  return null;
}

function inputType(el) {
  return String(attr(el, "type") || el.type || "").toLowerCase();
}

/**
 * What the element is, as a screen reader would say: its `role`, else what
 * its tag means. Null for an element with no role worth a line of its own.
 */
function roleOf(el) {
  var explicit = attr(el, "role");
  if (explicit) return explicit.split(/\s+/)[0].toLowerCase();
  var tag = tagOf(el);
  if (tag === "A") return attr(el, "href") != null ? "link" : null;
  if (tag === "BUTTON" || tag === "SUMMARY") return "button";
  if (tag === "SELECT") return "combobox";
  if (tag === "TEXTAREA") return "textbox";
  if (tag === "INPUT") {
    var t = inputType(el);
    if (t === "hidden") return null;
    if (t === "checkbox") return "checkbox";
    if (t === "radio") return "radio";
    if (t === "range") return "slider";
    if (t === "submit" || t === "button" || t === "reset" || t === "image") return "button";
    if (t === "file") return "button";
    if (t === "search") return "searchbox";
    return "textbox";
  }
  if (/^H[1-6]$/.test(tag)) return "heading";
  if (tag === "IMG") return attr(el, "alt") ? "img" : null;
  if (LANDMARKS[tag]) return LANDMARKS[tag];
  if (tag === "SECTION" && (attr(el, "aria-label") || attr(el, "aria-labelledby"))) return "region";
  if (tag === "TR") return "row";
  var editable = attr(el, "contenteditable");
  if (editable === "" || editable === "true" || editable === "plaintext-only") return "textbox";
  return null;
}

/**
 * A secret: a field whose value is never read and never typed into — a
 * password, a card, a one-time code, a key — by its type, its
 * `autocomplete`, or its name.
 */
function isSecret(el) {
  if (!el || el.nodeType !== 1) return false;
  var tag = tagOf(el);
  if (tag !== "INPUT" && tag !== "TEXTAREA" && roleOf(el) !== "textbox") return false;
  var t = inputType(el);
  if (t === "password" || t === "hidden") return true;
  if (SECRET_AUTOCOMPLETE.test(attr(el, "autocomplete") || "")) return true;
  var names = [attr(el, "name"), attr(el, "id"), attr(el, "aria-label"), attr(el, "placeholder")]
    .filter(Boolean).join(" ");
  return SECRET_NAME.test(names);
}

/** Inside a part of the page the app marked as never read. */
function isPrivate(el) {
  return !!closest(el, function (n) {
    return attr(n, "data-avokaido-private") != null;
  });
}

/** Inside a part of the page the app marked as never acted on. */
function isNoAct(el) {
  return !!closest(el, function (n) {
    return attr(n, "data-avokaido-no-act") != null;
  });
}

/** Disabled, by the property, the attribute, `aria-disabled`, or a disabled fieldset. */
function isDisabled(el) {
  return !!closest(el, function (n) {
    if (n === el && (n.disabled === true || attr(n, "disabled") != null)) return true;
    if (attr(n, "aria-disabled") === "true") return true;
    return tagOf(n) === "FIELDSET" && (n.disabled === true || attr(n, "disabled") != null);
  });
}

/** The visible text inside [el], as a name for it. */
function textOf(el, env, depth) {
  if ((depth || 0) > 12) return "";
  var out = "";
  var kids = el.childNodes || [];
  for (var i = 0; i < kids.length; i++) {
    var k = kids[i];
    if (k.nodeType === 3) out += " " + (k.nodeValue || "");
    else if (k.nodeType === 1) {
      if (SKIP_TAGS[tagOf(k)] || (env && env.isHidden(k))) continue;
      var label = attr(k, "aria-label") || (tagOf(k) === "IMG" ? attr(k, "alt") : null);
      out += " " + (label || textOf(k, env, (depth || 0) + 1));
    }
    if (out.length > NAME_MAX * 3) break;
  }
  return out;
}

/**
 * What the element is called, the way assistive tech works it out, cut
 * short: `aria-labelledby`, `aria-label`, its `<label>`, its text, then
 * `placeholder`, `alt`, `title`, `value` for an input button.
 */
function nameOf(el, env) {
  var by = attr(el, "aria-labelledby");
  if (by && env && env.byId) {
    var parts = by.split(/\s+/).map(function (id) {
      var t = env.byId(id);
      return t ? textOf(t, env) : "";
    });
    var joined = squash(parts.join(" "));
    if (joined) return joined;
  }
  var label = attr(el, "aria-label");
  if (label && squash(label)) return squash(label);
  var tag = tagOf(el);
  var field = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
  if (field) {
    var labels = el.labels;
    if (labels && labels.length) {
      var l = squash(textOf(labels[0], env));
      if (l) return l;
    }
    var wrap = closest(parentOf(el), function (n) { return tagOf(n) === "LABEL"; });
    if (wrap) {
      var w = squash(textOf(wrap, env));
      if (w) return w;
    }
    var t = inputType(el);
    if (tag === "INPUT" && (t === "submit" || t === "button" || t === "reset")) {
      return squash(el.value || attr(el, "value") || (t === "submit" ? "Submit" : ""));
    }
  } else {
    var own = squash(textOf(el, env));
    if (own) return own;
  }
  return squash(attr(el, "placeholder") || attr(el, "alt") || attr(el, "title") || "");
}

/** A landmark's own label — never its text, which is what is inside it. */
function labelOf(el, env) {
  var by = attr(el, "aria-labelledby");
  if (by && env && env.byId) {
    var t = squash(by.split(/\s+/).map(function (id) {
      var n = env.byId(id);
      return n ? textOf(n, env) : "";
    }).join(" "));
    if (t) return t;
  }
  return squash(attr(el, "aria-label") || "");
}

/** A link's address as the outline says it: a path here, or "another site". */
function whereTo(el, env) {
  var href = attr(el, "href");
  if (href == null) return "";
  if (/^\s*javascript:/i.test(href)) return "";
  if (/^#/.test(href)) return href.length > 1 ? " → " + href.slice(0, 60) : "";
  try {
    var u = new URL(href, env && env.base ? env.base : "http://x.invalid/");
    if (env && env.origin && u.origin !== env.origin) return " → another site";
    return " → " + squash(u.pathname + u.hash, 120);
  } catch (e) {
    return "";
  }
}

/** The field's current value, as the outline says it — never a secret's. */
function valueOf(el) {
  if (isSecret(el)) return null;
  var tag = tagOf(el);
  if (tag === "SELECT") {
    var opts = el.options || [];
    var picked = [];
    for (var i = 0; i < opts.length; i++) {
      if (opts[i].selected) picked.push(squash(opts[i].text || opts[i].label || opts[i].value));
    }
    return picked.join(", ");
  }
  if (tag === "INPUT" || tag === "TEXTAREA") {
    var t = inputType(el);
    if (t === "checkbox" || t === "radio" || t === "submit" || t === "button" || t === "file") return null;
    return el.value == null ? "" : String(el.value);
  }
  if (roleOf(el) === "textbox") return textOf(el);
  return null;
}

/** The states worth saying after a control's name. */
function statesOf(el, role) {
  var out = [];
  if (role === "checkbox" || role === "radio" || role === "switch" || role === "menuitemcheckbox") {
    var aria = attr(el, "aria-checked");
    var on = el.checked === true || aria === "true";
    out.push(on ? "checked" : aria === "mixed" ? "mixed" : "unchecked");
  }
  if (attr(el, "aria-selected") === "true") out.push("selected");
  if (attr(el, "aria-current") && attr(el, "aria-current") !== "false") out.push("current");
  if (attr(el, "aria-expanded") === "true") out.push("expanded");
  if (attr(el, "aria-expanded") === "false") out.push("collapsed");
  if (attr(el, "aria-pressed") === "true") out.push("pressed");
  if (el.required === true || attr(el, "required") != null || attr(el, "aria-required") === "true") out.push("required");
  if (attr(el, "aria-invalid") === "true") out.push("invalid");
  if (isDisabled(el)) out.push("disabled");
  if (isSecret(el)) out.push("secret, not read");
  if (isNoAct(el)) out.push("not for the box");
  return out;
}

/**
 * THE PAGE AS AN OUTLINE: one line per thing on it, in reading order,
 * indented under the landmarks they are in — the shape of a screen reader's
 * view, which is what a model reads best and what costs least.
 *
 *   main
 *     heading 1 "Destinations"
 *     text "Where completed agreements are delivered besides Sign itself."
 *     form "Add a destination"
 *       [e3] combobox "Kind" = "Google Drive" options: "Google Drive", "Dropbox"
 *       [e4] textbox "Name" required
 *       [e6] button "Add destination"
 *
 * Every control gets a ref (`e1`, `e2`, …) the chat names in a step; `refs`
 * maps each back to its element, for this reading only. Text off screen is
 * marked `(off screen)` and is the first to go when the outline is too long.
 *
 * `env`: `{ isHidden(el), onScreen(el), skip(el), byId(id), origin, base }`.
 */
function outlinePage(start, env) {
  var lines = [];
  var refs = new Map();
  /** Each ref's role and name, to find it again after the app redraws. */
  var prints = new Map();
  /** What the page is saying — errors, notices — for the chat's suggestions. */
  var alerts = [];
  var next = 1;
  var textRun = null;

  function addAlert(text) {
    var a = squash(scrub(text), TEXT_MAX);
    if (a && alerts.length < ALERTS_MAX && alerts.indexOf(a) === -1) alerts.push(a);
  }

  function flush() {
    if (textRun && squash(textRun.text)) {
      lines.push({
        depth: textRun.depth,
        text: "text " + quoted(textRun.text, TEXT_MAX) + (textRun.off ? " (off screen)" : ""),
        off: textRun.off,
        soft: true,
      });
    }
    textRun = null;
  }

  function push(depth, text, el) {
    flush();
    var off = !!(el && env.onScreen && !env.onScreen(el));
    lines.push({ depth: depth, text: text + (off ? " (off screen)" : ""), off: off, soft: false });
  }

  function control(el, role, depth) {
    var ref = "e" + next++;
    refs.set(ref, el);
    var name = nameOf(el, env);
    prints.set(ref, { role: role, name: name });
    var line = "[" + ref + "] " + role;
    if (name) line += " " + quoted(name, NAME_MAX);
    if (role === "link") line += whereTo(el, env);
    var value = valueOf(el);
    if (value != null && squash(value)) line += " = " + quoted(value, VALUE_MAX);
    var states = statesOf(el, role);
    if (states.length) line += " " + states.join(", ");
    var said = errorOf(el, env);
    if (said) {
      line += " error " + quoted(said, TEXT_MAX);
      addAlert(said);
    }
    if (tagOf(el) === "SELECT") {
      var opts = el.options || [];
      var names = [];
      for (var i = 0; i < opts.length && i < OPTIONS_MAX; i++) {
        names.push(quoted(opts[i].text || opts[i].label || opts[i].value, 60));
      }
      if (names.length) line += " options: " + names.join(", ") + (opts.length > OPTIONS_MAX ? ", …" : "");
    }
    push(depth, line, el);
  }

  function walk(node, depth, quiet) {
    var kids = node.childNodes || [];
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.nodeType === 3) {
        if (quiet) continue;
        var t = k.nodeValue || "";
        if (!t.trim()) continue;
        var parent = parentOf(k);
        var off = !!(parent && env.onScreen && !env.onScreen(parent));
        if (textRun && textRun.depth === depth && textRun.off === off) textRun.text += " " + t;
        else {
          flush();
          textRun = { depth: depth, text: t, off: off };
        }
        continue;
      }
      if (k.nodeType !== 1) continue;
      var tag = tagOf(k);
      if (SKIP_TAGS[tag]) {
        if (tag === "IFRAME" || tag === "FRAME") {
          var fname = attr(k, "title") || attr(k, "aria-label");
          if (fname && !env.isHidden(k)) push(depth, "frame " + quoted(fname, NAME_MAX) + " (not read)", k);
        }
        continue;
      }
      if (env.skip && env.skip(k)) continue;
      if (attr(k, "data-avokaido-private") != null) {
        if (!env.isHidden(k)) push(depth, "private (not read)", k);
        continue;
      }
      if (attr(k, "aria-hidden") === "true" || attr(k, "hidden") != null || k.inert === true) continue;
      if (env.isHidden(k)) continue;
      var role = roleOf(k);
      if (role && CONTROL_ROLES[role]) {
        control(k, role, depth);
        // A control's own text is its name; what it holds is not read twice.
        // A listbox-like control still lists its options below.
        continue;
      }
      var live = attr(k, "aria-live");
      if ((role && ALERT_ROLES[role]) || live === "assertive" || live === "polite") {
        var said2 = squash(textOf(k, env));
        if (said2) {
          push(depth, "alert " + quoted(said2, TEXT_MAX), k);
          addAlert(said2);
        }
        continue;
      }
      if (role === "heading") {
        var level = attr(k, "aria-level") || (/^H([1-6])$/.exec(tag) || [])[1] || "";
        push(depth, "heading" + (level ? " " + level : "") + " " + quoted(textOf(k, env), NAME_MAX), k);
        continue;
      }
      if (role === "img") {
        push(depth, "img " + quoted(attr(k, "alt") || nameOf(k, env), NAME_MAX), k);
        continue;
      }
      if (role && LANDMARK_ROLES[role]) {
        var lname = role === "list" || role === "row" ? "" : labelOf(k, env);
        if (role === "form" && !lname) {
          // A form named by the heading at its top, as people say it.
          lname = formName(k, env);
        }
        var head = role + (lname && role !== "table" ? " " + quoted(lname, NAME_MAX) : "");
        if (role === "row") {
          flush();
          var cells = rowText(k, env);
          var cellOff = !!(env.onScreen && !env.onScreen(k));
          // A row is one line of its cells; one with buttons in it has them
          // under it, each with its ref, and its text is not read twice.
          var controls = hasControl(k, env);
          lines.push({ depth: depth, text: "row" + (cells ? " " + cells : "") + (cellOff ? " (off screen)" : ""), off: cellOff, soft: !controls });
          if (controls) {
            walk(k, depth + 1, true);
            flush();
          }
          continue;
        }
        push(depth, head, k);
        walk(k, depth + 1, quiet);
        flush();
        continue;
      }
      // A label's words are its field's name, said on the field's line.
      walk(k, depth, quiet || tag === "LABEL");
      // A block's end ends its run of text.
      if (!isInline(tag)) flush();
    }
    if (node.shadowRoot && !(env.skip && env.skip(node))) walk(node.shadowRoot, depth, quiet);
  }

  walk(start, 0);
  if (start.shadowRoot) walk(start.shadowRoot, 0);
  flush();
  return { text: fit(lines), refs: refs, prints: prints, alerts: alerts };
}

/** What the page says is wrong with a field: its `aria-errormessage` or
 *  `aria-describedby` text, when the field is marked invalid. */
function errorOf(el, env) {
  if (attr(el, "aria-invalid") !== "true" || !env || !env.byId) return "";
  var ids = (attr(el, "aria-errormessage") || attr(el, "aria-describedby") || "").split(/\s+/);
  var out = [];
  for (var i = 0; i < ids.length; i++) {
    var t = ids[i] ? env.byId(ids[i]) : null;
    if (t && !env.isHidden(t)) out.push(textOf(t, env));
  }
  return squash(out.join(" "));
}

/** The part of the page a picked element belongs to: its row, item, card,
 *  form or dialog — the thing somebody means when they point at a cell. */
function containerOf(el) {
  return closest(el, function (n) {
    var r = roleOf(n);
    var t = tagOf(n);
    return r === "row" || r === "listitem" || r === "form" || r === "dialog" ||
      r === "region" || t === "LI" || t === "ARTICLE" || t === "FORM" || t === "DIALOG";
  });
}

/**
 * WHAT SOMEBODY POINTED AT, for the question they ask about it: a label for
 * the chip in the chat, and the outline of the element's row, card or form
 * (the context a question about one cell needs). The same rules as a
 * reading — nothing private, no secret's value, contacts replaced — and
 * null for a part of the page the app keeps private.
 */
function pickContext(el, env) {
  if (!el || isPrivate(el) || (env.skip && closest(el, env.skip))) return null;
  var box = containerOf(el) || parentOf(el) || el;
  var role = roleOf(el) || tagOf(el).toLowerCase();
  var name = nameOf(el, env) || squash(textOf(el, env));
  var row = roleOf(box) === "row" ? rowText(box, env) : "";
  // A cell means little without its column: the table's first row, said once.
  var columns = "";
  if (row) {
    var table = closest(parentOf(box), function (n) {
      var r = roleOf(n);
      return r === "table" || r === "grid";
    });
    var first = table ? firstRow(table) : null;
    if (first && first !== box) columns = rowText(first, env);
  }
  var label = squash(scrub(row || (role + (name ? " " + name : ""))), 120);
  var inner = outlinePage(box, env).text;
  var context = "picked: " + role + (name ? " " + quoted(name, NAME_MAX) : "") +
    "\nin: " + (roleOf(box) || tagOf(box).toLowerCase()) +
    (row ? " " + row : "") +
    (columns ? "\ncolumns: " + columns : "") + "\n" + inner;
  if (context.length > PICK_MAX_CHARS) context = context.slice(0, PICK_MAX_CHARS - 1) + "…";
  return { label: label, context: context };
}

/** The first row of a table, its header when it has one. */
function firstRow(table) {
  var stack = [].slice.call(table.childNodes || []);
  var seen = 0;
  while (stack.length && seen < 40) {
    var n = stack.shift();
    seen++;
    if (n.nodeType !== 1) continue;
    if (roleOf(n) === "row") return n;
    stack = [].slice.call(n.childNodes || []).concat(stack);
  }
  return null;
}

/**
 * THE SAME CONTROL, AFTER THE APP REDREW IT. A ref is for one reading; an
 * app that renders again replaces the element it named. Found again by role
 * and name in a fresh reading — only when exactly one control matches, so
 * a step never lands on a look-alike.
 */
function refind(print, fresh) {
  if (!print) return null;
  var found = null;
  var count = 0;
  fresh.prints.forEach(function (p, ref) {
    if (p.role === print.role && p.name === print.name) {
      count++;
      found = ref;
    }
  });
  return count === 1 ? found : null;
}

var INLINE = { SPAN: 1, B: 1, STRONG: 1, I: 1, EM: 1, SMALL: 1, CODE: 1, MARK: 1, ABBR: 1, TIME: 1, SUP: 1, SUB: 1, U: 1, S: 1, BR: 1, LABEL: 1, Q: 1, CITE: 1, KBD: 1, DATA: 1 };
function isInline(tag) {
  return !!INLINE[tag];
}

function hasControl(el, env) {
  var kids = el.childNodes || [];
  for (var i = 0; i < kids.length; i++) {
    var k = kids[i];
    if (k.nodeType !== 1 || env.isHidden(k)) continue;
    var r = roleOf(k);
    if (r && CONTROL_ROLES[r]) return true;
    if (hasControl(k, env)) return true;
  }
  return false;
}

/** A row's cells, " | " between them. */
function rowText(row, env) {
  var cells = [];
  var kids = row.childNodes || [];
  for (var i = 0; i < kids.length; i++) {
    var k = kids[i];
    if (k.nodeType !== 1 || env.isHidden(k)) continue;
    cells.push(squash(scrub(textOf(k, env)), 80));
  }
  var filled = cells.filter(Boolean);
  return filled.length ? cells.join(" | ") : "";
}

/** The first heading inside a form, as its name. */
function formName(form, env) {
  var stack = [].slice.call(form.childNodes || []);
  var seen = 0;
  while (stack.length && seen < 60) {
    var n = stack.shift();
    seen++;
    if (n.nodeType !== 1) continue;
    if (roleOf(n) === "heading") return squash(textOf(n, env));
    stack = [].slice.call(n.childNodes || []).concat(stack);
  }
  return "";
}

/** The lines joined, kept under [OUTLINE_MAX_CHARS]: text off screen goes first. */
function fit(lines) {
  function join(list) {
    return list.map(function (l) {
      return new Array(l.depth + 1).join("  ") + l.text;
    }).join("\n");
  }
  var out = join(lines);
  if (out.length <= OUTLINE_MAX_CHARS) return out;
  var kept = lines.filter(function (l) { return !(l.off && l.soft); });
  out = join(kept);
  if (kept.length < lines.length) out += "\n(text further down the page left out)";
  if (out.length <= OUTLINE_MAX_CHARS) return out;
  return out.slice(0, OUTLINE_MAX_CHARS - 40) + "\n(the rest of the page left out)";
}

/** A plain path on this site: the rule `navigateFor` checks a page against. */
function isPlainPath(path) {
  return typeof path === "string" &&
    path.length <= 200 &&
    /^\/(?!\/)[A-Za-z0-9\-._~\/%]*$/.test(path) &&
    path.split("/").indexOf("..") === -1;
}

/**
 * WAITS FOR THE PERSON'S YES: the reason a step on [el] must be allowed in
 * the chat first, or null. This page's judgement, applied to every step
 * whatever the chat said: a submit, or anything
 * named with a word that cannot be taken back (`CONFIRM_WORDS`). Every one of
 * the app's actions waits too; the chat already asks for those.
 */
function confirmFor(tool, el, env) {
  if (tool === "action") return "runs something in the app";
  if (tool !== "click" || !el) return null;
  var tag = tagOf(el);
  var t = inputType(el);
  var form = closest(el, function (n) { return tagOf(n) === "FORM"; });
  if (tag === "INPUT" && (t === "submit" || t === "image")) return "submits a form";
  if (tag === "BUTTON" && form && (t === "" || t === "submit")) return "submits a form";
  var name = nameOf(el, env);
  var what = [name, attr(el, "title"), attr(el, "aria-label")].filter(Boolean).join(" ");
  var m = CONFIRM_WORDS.exec(what);
  if (m) return "says \"" + m[1].toLowerCase() + "\"";
  return null;
}

/**
 * WHY THIS STEP CANNOT HAPPEN, in a sentence for the chat — or null when it
 * may. Checked on the element the ref points to now, right before acting.
 */
function refusalFor(tool, el, env) {
  if (STEP_TOOLS.indexOf(tool) === -1) return "The box cannot do that kind of step.";
  if (tool === "navigate" || tool === "action" || tool === "look_up") return null;
  if (!el) return "That part of the page is not there any more. Read the page again.";
  if (el.isConnected === false) return "That part of the page is not there any more. Read the page again.";
  if (env.skip && closest(el, env.skip)) return "That is part of the box itself.";
  if (isPrivate(el)) return "This site keeps that part of the page out of the box's reach.";
  if (isNoAct(el)) return "This site does not let the box act there.";
  if (env.isHidden(el)) return "That is not showing on the page.";
  if (tool === "point" || tool === "scroll") return null;
  if (isDisabled(el)) return "That is switched off on the page right now.";
  if (isSecret(el)) return "The box never types into or picks for a password, card or code field. The person fills that in themselves.";
  var role = roleOf(el);
  var tag = tagOf(el);
  if (tool === "type" && !(role === "textbox" || role === "searchbox" || role === "combobox" && tag === "INPUT" || role === "spinbutton")) {
    return "That is not something to type into.";
  }
  if (tool === "type" && (attr(el, "readonly") != null || el.readOnly === true)) return "That field cannot be changed.";
  if (tool === "select" && tag !== "SELECT") return "That is not a list to pick from. Click it to open it instead.";
  // The box lives on this site, and cannot follow anybody off it: a link
  // elsewhere is the person's to open.
  if (tool === "click" && role === "link" && whereTo(el, env) === " → another site") {
    return "That goes to another site. The person can open it themselves.";
  }
  return null;
}

/** The option of a `<select>` matching [wanted] by its text or its value. */
function optionFor(select, wanted) {
  var want = squash(wanted).toLowerCase();
  if (!want) return null;
  var opts = select.options || [];
  var loose = null;
  for (var i = 0; i < opts.length; i++) {
    var text = squash(opts[i].text || opts[i].label || "").toLowerCase();
    var value = String(opts[i].value == null ? "" : opts[i].value).toLowerCase();
    if (text === want || value === want) return opts[i];
    if (!loose && text.indexOf(want) !== -1) loose = opts[i];
  }
  return loose;
}

/**
 * TYPED AS IF BY HAND, for the app's own code to notice. Frameworks keep
 * their own copy of a field's value (React's is behind the property's
 * setter), so setting `el.value` alone is ignored on the next render: the
 * prototype's own setter is called, and then `input` and `change` fire as
 * typing would.
 */
function setFieldValue(el, value, win) {
  var w = win || (typeof window !== "undefined" ? window : null);
  var tag = tagOf(el);
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    var proto = w && (tag === "INPUT" ? w.HTMLInputElement : tag === "TEXTAREA" ? w.HTMLTextAreaElement : w.HTMLSelectElement);
    var desc = proto && Object.getOwnPropertyDescriptor(proto.prototype, "value");
    if (desc && desc.set) desc.set.call(el, value);
    else el.value = value;
  } else {
    // contenteditable: replace what is there, as a paste would.
    el.textContent = value;
  }
  fire(el, "input", w);
  fire(el, "change", w);
}

function fire(el, type, w) {
  var Ev = w && w.Event ? w.Event : typeof Event !== "undefined" ? Event : null;
  if (!Ev || typeof el.dispatchEvent !== "function") return;
  el.dispatchEvent(new Ev(type, { bubbles: true }));
}

/**
 * The browser's half: an [outlinePage] environment for this document, and
 * the steps themselves. Used by the widget; not exported to the app.
 *
 * `host` is the widget's own element, which is never read nor acted on;
 * `draw(el, note)` points at an element (the widget's shadow root owns the
 * ring and the note); `navigate(path)` and `act(actionId, args)` are the
 * widget's own, already checked, ways to move the page and run an action.
 */
function createPageHands(cfg) {
  var doc = cfg.document;
  var win = cfg.window;
  var refs = new Map();

  function isHidden(el) {
    if (el === doc.body || el === doc.documentElement) return false;
    if (typeof el.checkVisibility === "function") {
      try {
        if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: false })) return true;
      } catch (e) {
        /* An old browser: the style check below. */
      }
    }
    var style = win.getComputedStyle ? win.getComputedStyle(el) : null;
    if (style && (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse")) return true;
    // `display: contents` has no box of its own and is still shown.
    if (style && style.display === "contents") return false;
    var rects = el.getClientRects ? el.getClientRects() : null;
    return !!rects && rects.length === 0 && tagOf(el) !== "OPTION";
  }

  function onScreen(el) {
    if (!el.getBoundingClientRect) return true;
    var r = el.getBoundingClientRect();
    var h = win.innerHeight || doc.documentElement.clientHeight;
    var w = win.innerWidth || doc.documentElement.clientWidth;
    return r.bottom > 0 && r.right > 0 && r.top < h && r.left < w;
  }

  var env = {
    isHidden: isHidden,
    onScreen: onScreen,
    skip: function (el) {
      return el === cfg.host;
    },
    byId: function (id) {
      return doc.getElementById(id);
    },
    origin: win.location.origin,
    base: win.location.href,
  };

  /** Reads the page now: `{ text, url, title, size }` for the chat. */
  var prints = new Map();

  function read() {
    var body = doc.body || doc.documentElement;
    var flutter = flutterState(doc);
    var out = flutter === "off"
      ? { text: "", refs: new Map(), prints: new Map(), alerts: [] }
      : outlinePage(body, env);
    refs = out.refs;
    prints = out.prints;
    var dialog = doc.querySelector && doc.querySelector("dialog[open], [role=dialog][aria-modal=true]");
    var header = [
      "page " + quoted(doc.title || "", NAME_MAX) + " at " + squash(win.location.pathname + win.location.hash, 160),
      "window " + (win.innerWidth || 0) + "×" + (win.innerHeight || 0) +
        ", scrolled " + Math.round(win.scrollY || 0) + " of " +
        Math.max(0, Math.round((doc.documentElement.scrollHeight || 0) - (win.innerHeight || 0))),
    ];
    if (dialog && !isHidden(dialog)) header.push("a dialog is open over the page");
    header.push(nowLine(new Date()));
    // Nothing to read, said as what it is: never an empty page that could be
    // taken for one still loading.
    if (flutter === "off") header.push(UNREADABLE_FLUTTER);
    return {
      unreadable: flutter === "off" ? "flutter" : undefined,
      text: header.join("\n") + (out.text ? "\n\n" + out.text : ""),
      path: squash(win.location.pathname + win.location.hash, 200),
      title: squash(doc.title || "", NAME_MAX),
      refs: refs.size,
      alerts: out.alerts,
    };
  }

  /** A short, scrubbed label for what a step is on: `button "Add destination"`. */
  function stepLabel(el) {
    if (!el) return "";
    var role = roleOf(el) || tagOf(el).toLowerCase();
    var name = nameOf(el, env);
    return squash(role + (name ? " " + JSON.stringify(squash(scrub(name), 60)) : ""), 90);
  }

  /** The center of [el] in window pixels, for the pointer events of a click. */
  function centerOf(el) {
    var r = el.getBoundingClientRect();
    return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
  }

  function press(el) {
    if (typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest", inline: "nearest" });
    var at = centerOf(el);
    var opts = { bubbles: true, cancelable: true, composed: true, view: win, button: 0, clientX: at.clientX, clientY: at.clientY };
    var Pointer = win.PointerEvent || win.MouseEvent;
    try {
      el.dispatchEvent(new Pointer("pointerdown", Object.assign({ pointerId: 1, pointerType: "mouse", isPrimary: true }, opts)));
      el.dispatchEvent(new win.MouseEvent("mousedown", opts));
      if (typeof el.focus === "function") el.focus({ preventScroll: true });
      el.dispatchEvent(new Pointer("pointerup", Object.assign({ pointerId: 1, pointerType: "mouse", isPrimary: true }, opts)));
      el.dispatchEvent(new win.MouseEvent("mouseup", opts));
    } catch (e) {
      /* An old browser without one of these: the click below still lands. */
    }
    // `click()` rather than a synthetic click event: it is the one a link or
    // a submit button follows.
    el.click();
  }

  /**
   * Does one step, `{ tool, ref, args, allowed }`, and settles to
   * `{ ok, message, label, confirm? }` — never a rejection. `allowed` is the
   * person's yes in the chat, for a step this page said waits for one.
   */
  function run(step) {
    var tool = step && typeof step.tool === "string" ? step.tool : "";
    var args = step && step.args && typeof step.args === "object" ? step.args : {};
    var ref = step && typeof step.ref === "string" ? step.ref : "";
    var el = ref ? refs.get(ref) || null : null;
    if (ref && (!el || el.isConnected === false)) {
      // Redrawn since the reading: the same control, if there is exactly one.
      var print = prints.get(ref);
      var fresh = outlinePage(doc.body || doc.documentElement, env);
      var again = refind(print, fresh);
      if (again) {
        refs = fresh.refs;
        prints = fresh.prints;
        el = refs.get(again) || null;
      }
    }
    var label = stepLabel(el);
    function done(ok, message, extra) {
      var out = { ok: ok, message: squash(message, 300), label: label };
      if (extra) for (var k in extra) out[k] = extra[k];
      return Promise.resolve(out);
    }
    var refused = refusalFor(tool, el, env);
    if (refused) return done(false, refused);

    var why = confirmFor(tool, el, env);
    if (why && step.allowed !== true) {
      return done(false, "Waiting for the person to allow it: it " + why + ".", { confirm: why });
    }

    if (cfg.ask && !cfg.ask({ tool: tool, label: label, path: tool === "navigate" ? String(args.path || "") : undefined })) {
      return done(false, "This site did not let the box do that.");
    }

    try {
      if (tool === "navigate") {
        var path = String(args.path || "");
        if (!isPlainPath(path)) return done(false, "The box only goes to pages on this site.");
        cfg.navigate(path, step.id);
        return done(true, "Went to " + path);
      }
      if (tool === "look_up") {
        if (!cfg.lookUp) return done(false, "This page has nothing to look up.");
        return cfg.lookUp(String(args.factId || ""), args.args).then(function (r) {
          return done(r.ok, r.message || (r.ok ? "Looked it up" : "It could not be looked up"), r.ok ? { data: r.data } : null);
        });
      }
      if (tool === "action") {
        return cfg.act(String(args.actionId || ""), args.args).then(function (r) {
          return done(r.ok, r.message || (r.ok ? "Done" : "It did not work"));
        });
      }
      if (tool === "point") {
        cfg.draw(el, squash(scrub(String(args.note || "")), NOTE_MAX));
        return done(true, "Pointed at " + label);
      }
      if (tool === "scroll") {
        if (typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "center", behavior: "smooth" });
        return done(true, "Scrolled to " + label);
      }
      cfg.draw(el, "");
      if (tool === "click") {
        press(el);
        return done(true, "Clicked " + label);
      }
      if (tool === "type") {
        var text = String(args.text == null ? "" : args.text);
        if (text.length > TYPE_MAX) return done(false, "That is too long to type in one go.");
        if (typeof el.focus === "function") el.focus({ preventScroll: true });
        setFieldValue(el, text, win);
        return done(true, "Typed into " + label);
      }
      if (tool === "select") {
        var option = optionFor(el, String(args.option || ""));
        if (!option) return done(false, "There is no option like that in " + label + ".");
        if (typeof el.focus === "function") el.focus({ preventScroll: true });
        setFieldValue(el, option.value, win);
        return done(true, "Picked " + JSON.stringify(squash(option.text || option.value, 60)) + " in " + label);
      }
    } catch (e) {
      return done(false, "It did not work on the page" + (e && e.message ? ": " + e.message : "."));
    }
    return done(false, "The box cannot do that kind of step.");
  }

  return {
    read: read,
    run: run,
    element: function (ref) {
      return refs.get(ref) || null;
    },
    /** What [el] is, for a question about it — see `pickContext`. */
    pick: function (el) {
      return pickContext(el, env);
    },
    isHidden: isHidden,
  };
}


/**
 * THE PROBLEM LOG — what went wrong on this page while somebody tested a flow.
 *
 * The box can test a flow with somebody: walk it for them, or watch them walk
 * it, and say where it got in the way. Half of what gets in the way never
 * shows on the screen the box reads — a script that threw, a request the
 * server refused, a button that did nothing at all. Only this script runs on
 * the page, so only it can notice them. While a test runs (`avokaido:watch
 * { on: true }` from the chat) it keeps a short log of:
 *
 *   - `error`    a script error, or a promise nobody caught;
 *   - `console`  a `console.error` the app wrote;
 *   - `request`  a request that failed: refused by the server (4xx, 5xx), or
 *                never answered; and a picture or script that did not load;
 *   - `dead_click` a click on a control after which nothing happened: no
 *                change on the page, no request, no new address;
 *   - `stall`    a field somebody sat in without typing, or one the page
 *                refused twice.
 *
 * ASKED FOR, NEVER ON BY ITSELF. Nothing here listens or wraps anything until
 * the chat starts a test, and everything is put back the moment it ends (or
 * after [WATCH_MAX_MS], should the chat never say). A page that never tests
 * a flow runs exactly as before. `debug: false` (`data-debug="off"`), or the
 * page agent switched off, and it never starts at all.
 *
 * WHAT IS KEPT, AND WHAT IS NOT. A request is its method, its address without
 * the query or the hash, and its status: never a header, a body or an answer.
 * An error is its message and where it was thrown (path and line), never its
 * stack. A control is named as the page outline names it, and not at all
 * inside `[data-avokaido-private]`. No field's value is ever read. Every
 * text goes through the same scrubbing as the page copy — emails and phone
 * numbers replaced — and is cut short. The log lives in this page only, is
 * handed to the chat once (`take`) and is gone when the test ends.
 *
 * The widget's own traffic is not the app's problem: requests to Avokaido,
 * lines this widget wrote (`[avokaido]`), and anything inside its own host.
 *
 * Written over an injected `window` and `document` and a clock, so it is
 * tested in node with hand-made fakes, as `page.js` is.
 */


/** The most entries one test keeps; past it they are counted, not kept. */
var LOG_MAX = 50;
/** The longest text of one entry. */
var LOG_TEXT_MAX = 200;
/** The longest address, after the query and hash are gone. */
var LOG_URL_MAX = 160;
/** How long after a click something has to have happened. */
var DEAD_CLICK_MS = 1500;
/**
 * A click followed by another this soon is not judged at all. Whatever the
 * page did next may answer either one, and a click that starts a request a
 * moment later (a debounce) should not be called dead because the next came
 * first.
 */
var CLICK_GAP_MS = 400;
/** Sitting in a field this long without typing is a stall. */
var STALL_MS = 30000;
/** A test the chat never ended ends by itself. */
var WATCH_MAX_MS = 30 * 60 * 1000;

/** Roles a click is expected to do something on. */
var ACTIVE_ROLES = {
  button: 1, link: 1, checkbox: 1, radio: 1, switch: 1, tab: 1,
  menuitem: 1, menuitemcheckbox: 1, menuitemradio: 1, option: 1, treeitem: 1,
  combobox: 1,
};

/** Fields somebody types into, where sitting without typing is a stall. */
var TYPED_ROLES = { textbox: 1, searchbox: 1, combobox: 1, spinbutton: 1 };

/** Scrubbed, squashed, cut. */
function clean(text, max) {
  return squash(scrubText(text == null ? "" : String(text)), max || LOG_TEXT_MAX);
}

/**
 * An address as the log keeps it: no query, no hash, no credentials; a path
 * for this site and `host/path` for another. Empty for one that cannot be
 * read, or a `data:` / `blob:` one, which says nothing about where.
 */
function logUrl(raw, base) {
  var u;
  try {
    u = new URL(String(raw), base);
  } catch (e) {
    return "";
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return "";
  var here = "";
  try {
    here = new URL(base).origin;
  } catch (e) {
    /* No base: every address is another site's. */
  }
  var where = u.origin === here ? u.pathname : u.host + u.pathname;
  return clean(where, LOG_URL_MAX);
}

/** The text of whatever was thrown or written: a message, never a stack. */
function errorText(value) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    if (typeof value.message === "string") {
      var name = typeof value.name === "string" && value.name !== "Error" ? value.name + ": " : "";
      return name + value.message;
    }
    try {
      return JSON.stringify(value);
    } catch (e) {
      return Object.prototype.toString.call(value);
    }
  }
  return String(value);
}

/**
 * A control as the log names it — `button "Send"` — or by its role alone
 * inside a part of the page the app marked private.
 */
function controlLabel(el, env) {
  var role = roleOf(el) || String(el.tagName || "element").toLowerCase();
  if (isPrivate(el)) return role;
  var name = nameOf(el, env);
  return squash(role + (name ? " " + JSON.stringify(clean(name, 60)) : ""), 90);
}

/**
 * Starts a log over `cfg = { window, document, host, origin, now?,
 * setTimeout?, clearTimeout? }` — `origin` is Avokaido's, whose requests are
 * the widget's own. Returns `{ start, stop, take, active }`.
 */
function createProblemLog(cfg) {
  var win = cfg.window;
  var doc = cfg.document;
  var now = cfg.now || function () { return Date.now(); };
  var later = cfg.setTimeout || function (fn, ms) { return setTimeout(fn, ms); };
  var cancel = cfg.clearTimeout || function (t) { clearTimeout(t); };
  var ownOrigin = String(cfg.origin || "");

  var on = false;
  var startedAt = 0;
  var entries = [];
  var dropped = 0;
  var undo = [];
  var endTimer = null;
  /** Requests and page changes seen so far, for telling a dead click. */
  var requests = 0;
  var changes = 0;
  /** The click still waiting to be judged: `{ before, label, disabled, at, timer }`. */
  var lastClick = null;
  /** The field somebody is in: `{ el, timer }`; and refusals per field. */
  var focused = null;
  var refusals = typeof WeakMap === "function" ? new WeakMap() : null;

  var env = {
    isHidden: function () { return false; },
    onScreen: function () { return true; },
    skip: function (el) { return el === cfg.host; },
    byId: function (id) { return doc.getElementById ? doc.getElementById(id) : null; },
  };

  function base() {
    return win.location && win.location.href ? win.location.href : "http://x.invalid/";
  }

  function here() {
    var l = win.location || {};
    return String(l.pathname || "") + String(l.hash || "").replace(/\?.*$/, "");
  }

  function ours(el) {
    if (!el || !cfg.host) return false;
    if (el === cfg.host) return true;
    return typeof cfg.host.contains === "function" && cfg.host.contains(el);
  }

  /** One entry; the same thing twice is one entry seen twice. */
  function add(kind, text) {
    if (!on) return;
    var t = clean(text);
    if (!t) return;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].kind === kind && entries[i].text === t) {
        entries[i].count++;
        return;
      }
    }
    if (entries.length >= LOG_MAX) {
      dropped++;
      return;
    }
    entries.push({ kind: kind, text: t, count: 1, at: now() - startedAt, path: clean(here(), LOG_URL_MAX) });
  }

  /** Replaces `obj[key]` for the test, and remembers how to put it back. */
  function wrap(obj, key, make) {
    if (!obj || typeof obj[key] !== "function") return;
    var original = obj[key];
    var wrapped = make(original);
    obj[key] = wrapped;
    undo.push(function () {
      // Only ours goes: something wrapped after us keeps its wrapper.
      if (obj[key] === wrapped) obj[key] = original;
    });
  }

  function listen(target, type, fn, capture) {
    if (!target || typeof target.addEventListener !== "function") return;
    target.addEventListener(type, fn, !!capture);
    undo.push(function () {
      target.removeEventListener(type, fn, !!capture);
    });
  }

  function ownRequest(url) {
    if (!ownOrigin) return false;
    try {
      return new URL(String(url), base()).origin === ownOrigin;
    } catch (e) {
      return false;
    }
  }

  function failedRequest(method, url, status) {
    var where = logUrl(url, base());
    if (!where) return;
    var m = String(method || "GET").toUpperCase().slice(0, 10);
    add("request", m + " " + where + " " + (status ? "answered " + status : "got no answer"));
  }

  // ─── What is listened to ───────────────────────────────────────────────

  function onError(event) {
    var target = event && event.target;
    // A picture, script or stylesheet that did not load: no message, a target.
    if (target && target !== win && target.nodeType === 1) {
      if (ours(target)) return;
      var src = target.currentSrc || target.src || target.href || "";
      if (!src || ownRequest(src)) return;
      var where = logUrl(src, base());
      if (where) add("request", String(target.tagName || "").toLowerCase() + " " + where + " did not load");
      return;
    }
    var message = errorText(event && (event.error || event.message));
    if (!message) return;
    var file = event && event.filename ? logUrl(event.filename, base()) : "";
    if (file && ownRequest(event.filename)) return;
    add("error", message + (file ? " (" + file + (event.lineno ? ":" + event.lineno : "") + ")" : ""));
  }

  function onRejection(event) {
    var message = errorText(event && event.reason);
    add("error", "Uncaught in a promise: " + (message || "no reason given"));
  }

  function wrapConsole() {
    wrap(win.console, "error", function (original) {
      return function () {
        try {
          var parts = [];
          for (var i = 0; i < arguments.length; i++) parts.push(errorText(arguments[i]));
          var line = parts.join(" ");
          if (line && line.indexOf("[avokaido]") !== 0) add("console", line);
        } catch (e) {
          /* The log never breaks the app's own console. */
        }
        return original.apply(this, arguments);
      };
    });
  }

  function wrapFetch() {
    wrap(win, "fetch", function (original) {
      return function (input, init) {
        var url = input && typeof input === "object" && "url" in input ? input.url : input;
        var method = (init && init.method) || (input && typeof input === "object" && input.method) || "GET";
        var mine = ownRequest(url);
        if (!mine) requests++;
        var result = original.apply(this, arguments);
        if (mine || !result || typeof result.then !== "function") return result;
        result.then(
          function (response) {
            if (response && typeof response.status === "number" && response.status >= 400) {
              failedRequest(method, url, response.status);
            }
          },
          function (err) {
            // Aborted on purpose is the app's choice, not a failure.
            if (err && err.name === "AbortError") return;
            failedRequest(method, url, 0);
          },
        );
        return result;
      };
    });
  }

  function wrapXhr() {
    var X = win.XMLHttpRequest;
    if (!X || !X.prototype) return;
    var marks = typeof WeakMap === "function" ? new WeakMap() : null;
    if (!marks) return;
    wrap(X.prototype, "open", function (original) {
      return function (method, url) {
        marks.set(this, { method: method, url: url });
        return original.apply(this, arguments);
      };
    });
    wrap(X.prototype, "send", function (original) {
      return function () {
        var mark = marks.get(this);
        if (mark && !ownRequest(mark.url)) {
          requests++;
          var xhr = this;
          var settled = function () {
            if (!on) return;
            if (xhr.status >= 400) failedRequest(mark.method, mark.url, xhr.status);
            else if (xhr.status === 0 && !mark.aborted) failedRequest(mark.method, mark.url, 0);
          };
          if (typeof xhr.addEventListener === "function") {
            xhr.addEventListener("loadend", settled);
            xhr.addEventListener("abort", function () { mark.aborted = true; });
          }
        }
        return original.apply(this, arguments);
      };
    });
  }

  function watchChanges() {
    var Observer = win.MutationObserver;
    var root = doc.body || doc.documentElement;
    if (!Observer || !root) return;
    var observer = new Observer(function (records) {
      for (var i = 0; i < records.length; i++) {
        if (!ours(records[i].target)) {
          changes++;
          return;
        }
      }
    });
    observer.observe(root, { childList: true, subtree: true, attributes: true, characterData: true });
    undo.push(function () {
      observer.disconnect();
    });
  }

  /** A click on a control: did anything happen after it? */
  function onClick(event) {
    var target = event && event.target;
    if (!target || target.nodeType !== 1 || ours(target)) return;
    var el = closest(target, function (n) {
      return !!ACTIVE_ROLES[roleOf(n)];
    });
    if (!el) return;
    // ONE CLICK'S WINDOW ENDS AT THE NEXT. What the page did after the second
    // click cannot be told apart from what it did for the first, so the first
    // is judged now — on what happened before this one — or, this soon after
    // it, not at all. Listened to in the capture phase: this runs before the
    // app's own handler for the new click has changed anything.
    if (lastClick) {
      var waiting = lastClick;
      endClick();
      if (now() - waiting.at >= CLICK_GAP_MS) judge(waiting);
    }
    var click = {
      before: { requests: requests, changes: changes, at: here() },
      label: controlLabel(el, env),
      disabled: isDisabled(el),
      at: now(),
      timer: null,
    };
    click.timer = later(function () {
      if (lastClick !== click) return;
      lastClick = null;
      judge(click);
    }, DEAD_CLICK_MS);
    lastClick = click;
  }

  function endClick() {
    if (lastClick) cancel(lastClick.timer);
    lastClick = null;
  }

  /** Nothing changed since [click]: no request, no change, no new address. */
  function judge(click) {
    if (!on) return;
    var b = click.before;
    if (requests !== b.requests || changes !== b.changes || here() !== b.at) return;
    add("dead_click", click.label + (click.disabled ? " (it is disabled, and nothing says why)" : "") +
      ": nothing happened after a click");
  }

  function endStall() {
    if (focused) cancel(focused.timer);
    focused = null;
  }

  function armStall(el) {
    endStall();
    var label = controlLabel(el, env);
    focused = {
      el: el,
      timer: later(function () {
        if (!on || !focused || focused.el !== el) return;
        add("stall", label + ": in the field " + Math.round(STALL_MS / 1000) + " seconds without typing");
      }, STALL_MS),
    };
  }

  function onFocusIn(event) {
    var el = event && event.target;
    if (!el || el.nodeType !== 1 || ours(el) || !TYPED_ROLES[roleOf(el)]) return;
    armStall(el);
  }

  function onInput(event) {
    if (focused && event && event.target === focused.el) armStall(focused.el);
  }

  function refused(el) {
    if (el.getAttribute && el.getAttribute("aria-invalid") === "true") return true;
    return !!(el.validity && el.validity.valid === false && el.value !== "" && el.value != null);
  }

  /** Left a field the page refuses: the second time is a stall. */
  function onFocusOut(event) {
    var el = event && event.target;
    if (focused && el === focused.el) endStall();
    if (!el || el.nodeType !== 1 || ours(el) || !TYPED_ROLES[roleOf(el)] || !refusals) return;
    if (!refused(el)) return;
    var n = (refusals.get(el) || 0) + 1;
    refusals.set(el, n);
    if (n === 2) add("stall", controlLabel(el, env) + ": the page refused what was entered, twice");
  }

  // ─── The test ──────────────────────────────────────────────────────────

  function start() {
    if (on) return;
    on = true;
    startedAt = now();
    entries = [];
    dropped = 0;
    requests = 0;
    changes = 0;
    listen(win, "error", onError, true);
    listen(win, "unhandledrejection", onRejection, false);
    listen(doc, "click", onClick, true);
    listen(doc, "focusin", onFocusIn, true);
    listen(doc, "input", onInput, true);
    listen(doc, "focusout", onFocusOut, true);
    wrapConsole();
    wrapFetch();
    wrapXhr();
    watchChanges();
    endTimer = later(stop, WATCH_MAX_MS);
  }

  function stop() {
    if (!on) return;
    on = false;
    endStall();
    endClick();
    if (endTimer) cancel(endTimer);
    endTimer = null;
    while (undo.length) {
      try {
        undo.pop()();
      } catch (e) {
        /* Put back what can be. */
      }
    }
    entries = [];
    dropped = 0;
  }

  /**
   * What was logged since the last take, handed over once: `{ entries,
   * dropped }`, or null when there is nothing new.
   */
  function take() {
    if (!on || (entries.length === 0 && dropped === 0)) return null;
    var out = { entries: entries, dropped: dropped };
    entries = [];
    dropped = 0;
    return out;
  }

  return {
    start: start,
    stop: stop,
    take: take,
    active: function () {
      return on;
    },
  };
}


/**
 * THE CHAT'S INTRO — a short, animated presentation of what the box is for,
 * shown once to each new visitor, anchored to the launcher.
 *
 * Two quick steps ("this is the chat", "point, ask, find"), then — when the
 * page has a get-started tour to offer (`window.avokaido.tour`, see the
 * onboarding module) — a third asking whether they want that tour as well.
 * On by default; a team turns it off in the console (Chat options → Intro),
 * which reaches here as `intro: false` on the audience answer.
 *
 * Pure DOM inside the widget's shadow root, CSS-only motion, no dependency.
 * The motion stops for anybody who asked for less (`prefers-reduced-motion`),
 * and the still frames say the same thing.
 *
 * Talks to the page with one window event, `avokaido:intro`:
 *   { state: "start" }                — on screen now
 *   { state: "done", tour: boolean }  — finished; tour true when they chose it
 *   { state: "skipped" }              — not shown (off, or already seen)
 */

/** Where "seen" is kept, in this site's storage. Per person once known. */
var INTRO_KEY = "avokaido.ideas.intro";

/** The storage keys that say [userId] (or this browser) has seen the intro. */
function introKeys(userId) {
  var keys = [INTRO_KEY];
  if (typeof userId === "string" && userId) keys.push(INTRO_KEY + ":" + userId);
  return keys;
}

/** Whether the intro was seen here, by this browser or this person. */
function introSeen(storage, userId) {
  try {
    var keys = introKeys(userId);
    for (var i = 0; i < keys.length; i++) if (storage.getItem(keys[i])) return true;
  } catch (e) {
    /* Storage refused: shown again rather than never. */
  }
  return false;
}

/** Remembers that the intro was seen. Never throws. */
function markIntroSeen(storage, userId) {
  try {
    var keys = introKeys(userId);
    for (var i = 0; i < keys.length; i++) storage.setItem(keys[i], String(Date.now()));
  } catch (e) {
    /* Private mode: shown again next visit, nothing worse. */
  }
}

/**
 * The page's language, "sv" or "en": `<html lang>` first — what the app says
 * it speaks — then the browser's. English for anything else.
 */
function introLang(htmlLang, navigatorLanguages) {
  var tried = [htmlLang].concat(navigatorLanguages || []);
  for (var i = 0; i < tried.length; i++) {
    var l = String(tried[i] || "").toLowerCase();
    if (!l) continue;
    if (l.indexOf("sv") === 0) return "sv";
    if (l.indexOf("en") === 0) return "en";
  }
  return "en";
}

var INTRO_COPY = {
  sv: {
    label: "Om chatten",
    skip: "Hoppa över",
    next: "Nästa",
    finish: "Klar",
    no: "Nej tack",
    yes: "Ja, visa runt",
    close: "Stäng",
    startTour: "Starta rundturen",
    of: function (n, total) { return n + " av " + total; },
    allDone: "Klart",
    chat: {
      title: "Hej! Det här är chatten",
      body: "Alla kan föreslå en ändring, med egna ord. Teamets regler avgör vad som byggs direkt och vad som godkänns först.",
      typed: "Kan ni lägga till en matlista?",
      reply: "Bra idé! Jag skriver ihop den.",
      idea: "Idé",
      ideaTitle: "Matlista",
      direct: "Byggs direkt",
      or: "eller",
      signoff: "Godkänns först",
    },
    point: {
      title: "Ta mig dit, fyll i åt mig",
      body: "Fråga var något finns så tar chatten dig dit, eller be den fylla i åt dig. Peka på något så ser vi exakt vad du menar.",
      fieldLabel: "Aktivitet",
      fieldTyped: "Fotboll, tisdagar 17:00",
      fillMe: "Fyll i åt mig →",
      button: "Lägg till",
      label: "Här!",
      takeMe: "Ta mig till Lägg till →",
    },
    tour: {
      title: "Vill du ha en rundtur?",
      body: "Vi visar sidans viktigaste delar på under en minut.",
    },
    doneTour: { title: "Då kör vi!", body: "Rundturen börjar nu. Avokadon väntar här nere om du undrar något." },
    doneNo: { title: "Klart, nu vet du!", body: "Avokadon finns här nere när du vill föreslå något." },
  },
  en: {
    label: "About the chat",
    skip: "Skip",
    next: "Next",
    finish: "Done",
    no: "No thanks",
    yes: "Yes, show me",
    close: "Close",
    startTour: "Start the tour",
    of: function (n, total) { return n + " of " + total; },
    allDone: "Done",
    chat: {
      title: "Hi! This is the chat",
      body: "Anyone can suggest a change, in their own words. Your team's rules decide what's built right away and what gets signed off first.",
      typed: "Could you add a shopping list?",
      reply: "Great idea! I'll write it up.",
      idea: "Idea",
      ideaTitle: "Shopping list",
      direct: "Built right away",
      or: "or",
      signoff: "Signed off first",
    },
    point: {
      title: "Take me there, fill it in",
      body: "Ask where something is and the chat takes you there, or ask it to fill something in for you. Point at something and we'll see exactly what you mean.",
      fieldLabel: "Activity",
      fieldTyped: "Football, Tuesdays 5pm",
      fillMe: "Fill it in for me →",
      button: "Add",
      label: "Here!",
      takeMe: "Take me to Add →",
    },
    tour: {
      title: "Want a guided tour?",
      body: "We'll show you the main parts of the page in under a minute.",
    },
    doneTour: { title: "Let's go!", body: "The tour starts now. The avocado waits down here if you wonder about anything." },
    doneNo: { title: "That's it!", body: "The avocado is down here whenever you want to suggest something." },
  },
};

/** The steps, in order: "chat", "point", and "tour" when there is one to offer. */
function introSteps(hasTour) {
  return hasTour ? ["chat", "point", "tour"] : ["chat", "point"];
}

/** The intro's stylesheet, read into the widget's own (see `styles`). */
var INTRO_CSS = [
  ".ai-layer { position: fixed; inset: 0; pointer-events: none;",
  "  font-family: var(--w-font-body, system-ui, -apple-system, 'Segoe UI', sans-serif) }",
  ".ai-scrim { position: fixed; inset: 0; pointer-events: auto;",
  "  backdrop-filter: blur(1.5px); -webkit-backdrop-filter: blur(1.5px);",
  "  animation: ai-fade .5s ease both }",
  ".ai-ring { position: fixed; border-radius: 50%; border: 3px solid var(--w-primary, #2C4112);",
  "  pointer-events: none; animation: ai-ring 2.4s cubic-bezier(.2,.7,.3,1) .8s infinite }",
  ".ai-ring.r2 { animation-delay: 2s }",
  ".launcher.ai-wake { animation: ai-wake .9s cubic-bezier(.34,1.56,.64,1) backwards }",
  ".launcher.ai-wake .mark { animation: ai-wiggle 3.4s ease-in-out 1.2s infinite }",
  ".ai-card { position: fixed; pointer-events: auto; box-sizing: border-box;",
  "  display: flex; flex-direction: column; padding: 14px 14px 18px; border-radius: 28px;",
  "  color: var(--w-text, #231502); background: var(--w-bg, #F5F3EC);",
  "  box-shadow: 0 30px 70px rgba(0,0,0,.30), 0 2px 8px rgba(0,0,0,.10);",
  "  transform-origin: 88% 100%; animation: ai-pop .6s cubic-bezier(.34,1.56,.64,1) .35s both }",
  ".ai-arrow { position: absolute; bottom: -8px; width: 18px; height: 18px; border-radius: 3px;",
  "  background: var(--w-bg, #F5F3EC); transform: rotate(45deg) }",
  ".ai-panel { position: relative; height: 172px; border-radius: 20px; overflow: hidden;",
  "  margin-bottom: 18px; background: var(--w-primary-subtle, rgba(44,65,18,.12)) }",
  /* A SHORT WINDOW: the picture shrinks, and on a very short one it goes —
     the words and the buttons always fit. */
  ".ai-card.short .ai-panel { height: 116px; margin-bottom: 12px }",
  ".ai-card.short .ai-panel > * { transform: scale(.68); transform-origin: 50% 0 }",
  ".ai-card.short .ai-panel > .ai-spark, .ai-card.short .ai-panel > .ai-badge { transform: none }",
  ".ai-card.tiny .ai-panel { display: none }",
  ".ai-head { font-family: var(--w-font-head, var(--w-font-body, Georgia, serif));",
  "  font-size: 26px; font-weight: 700; line-height: 1.2; padding: 0 10px; margin: 0 }",
  ".ai-body { font-size: 16px; line-height: 1.5; color: var(--w-muted, #5c5c56);",
  "  padding: 8px 10px 0; margin: 0 }",
  ".ai-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px;",
  "  padding: 18px 10px 0 }",
  ".ai-actions.end { justify-content: flex-end }",
  ".ai-btn { font: inherit; font-weight: 800; font-size: 16px; border: 0; cursor: pointer;",
  "  border-radius: 999px; padding: 13px 22px; min-height: 46px;",
  "  color: var(--w-on-primary, #F5F3EC); background: var(--w-primary, #2C4112);",
  "  transition: transform .15s ease }",
  ".ai-btn:hover { transform: translateY(-1px); background: var(--w-primary-hover, #445A2C) }",
  ".ai-btn:active { transform: scale(.96) }",
  ".ai-btn:focus-visible, .ai-link:focus-visible { outline: 2px solid var(--w-primary, #2C4112); outline-offset: 3px }",
  ".ai-btn.ghost { background: transparent; color: var(--w-text, #231502);",
  "  box-shadow: inset 0 0 0 2px var(--w-border, rgba(0,0,0,.14)) }",
  ".ai-btn.ghost:hover { background: transparent }",
  ".ai-link { font: inherit; font-weight: 700; font-size: 15px; background: none; border: 0;",
  "  cursor: pointer; color: var(--w-muted, #5c5c56); text-decoration: underline;",
  "  text-underline-offset: 3px; padding: 12px 4px; min-height: 44px }",
  ".ai-foot { display: flex; align-items: center; gap: 6px; padding: 14px 10px 0 }",
  ".ai-seg { display: block; width: 30px; height: 6px; border-radius: 3px; overflow: hidden;",
  "  background: var(--w-border, rgba(0,0,0,.12)) }",
  ".ai-fill { display: block; height: 100%; transform-origin: left; background: var(--w-primary, #2C4112) }",
  ".ai-fill.none { transform: scaleX(0) }",
  ".ai-fill.cur { animation: ai-fillin .7s cubic-bezier(.2,.8,.2,1) .25s both }",
  ".ai-count { margin-left: 6px; font-size: 13px; font-weight: 700; color: var(--w-muted, #5c5c56) }",
  ".ai-rise { animation: ai-rise .45s cubic-bezier(.2,.9,.25,1.15) both }",
  ".ai-rise.d1 { animation-delay: .06s } .ai-rise.d2 { animation-delay: .12s } .ai-rise.d3 { animation-delay: .18s }",
  /* TWO SCENES A STEP, one after the other on a loop: each picture shows
     the step's two halves. */
  ".ai-scene { position: absolute; inset: 0 }",
  ".ai-s1a { animation: ai-sa 10s ease infinite } .ai-s1b { animation: ai-sb 10s ease infinite }",
  ".ai-s2a { animation: ai-sa 9.2s ease infinite } .ai-s2b { animation: ai-sb 9.2s ease infinite }",
  /* Step 1, first: a message types itself, and an answer pops back. */
  ".ai-chat { position: absolute; inset: 0; padding: 24px 26px; display: flex; flex-direction: column;",
  "  justify-content: center; gap: 12px }",
  ".ai-ub { align-self: flex-end; padding: 11px 16px; border-radius: 20px 20px 6px 20px;",
  "  font-weight: 700; font-size: 16px; color: var(--w-on-primary, #F5F3EC);",
  "  background: var(--w-primary, #2C4112); box-shadow: 0 6px 16px rgba(0,0,0,.12) }",
  ".ai-typed { display: inline-block; overflow: hidden; white-space: nowrap; vertical-align: bottom;",
  "  max-width: 300px; animation: ai-type 10s steps(30,end) infinite }",
  ".ai-caret { display: inline-block; margin-left: 1px; animation: ai-blink .8s steps(1) infinite }",
  ".ai-ans { align-self: flex-start; padding: 11px 16px; border-radius: 20px 20px 20px 6px;",
  "  font-weight: 600; font-size: 16px; color: var(--w-text, #231502); background: var(--w-bg, #F5F3EC);",
  "  box-shadow: 0 6px 16px rgba(0,0,0,.10); animation: ai-ans 10s cubic-bezier(.34,1.56,.64,1) infinite }",
  /* Step 1, then: the idea goes one of the team's two ways — built right
     away, or signed off first (the link's own settings decide which). */
  ".ai-flow { position: absolute; left: 50%; top: 20px; width: 300px; height: 132px; margin-left: -150px }",
  ".ai-flow svg { position: absolute; left: 0; top: 0; overflow: visible }",
  ".ai-idea { position: absolute; left: 0; top: 38px; width: 112px; height: 56px; box-sizing: border-box;",
  "  padding: 8px 12px; border-radius: 16px; display: flex; flex-direction: column; justify-content: center;",
  "  color: var(--w-text, #231502); background: var(--w-bg, #F5F3EC); box-shadow: 0 8px 18px rgba(0,0,0,.12);",
  "  transform-origin: 30% 50%; animation: ai-idea 10s cubic-bezier(.34,1.56,.64,1) infinite }",
  ".ai-idea small { font-size: 11px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase;",
  "  color: var(--w-muted, #5c5c56) }",
  ".ai-idea b { font-size: 15px; font-weight: 800 }",
  ".ai-branch { fill: none; stroke: var(--w-primary, #2C4112); stroke-width: 3; stroke-linecap: round;",
  "  stroke-dasharray: 1 }",
  ".ai-branch.b1 { animation: ai-l1 10s ease infinite } .ai-branch.b2 { animation: ai-l2 10s ease infinite }",
  ".ai-out { position: absolute; left: 168px; height: 34px; box-sizing: border-box; padding: 0 12px;",
  "  display: flex; align-items: center; gap: 6px; border-radius: 999px; white-space: nowrap;",
  "  font-weight: 800; font-size: 13px; transform-origin: 0 50% }",
  ".ai-out svg { position: static; width: 16px; height: 16px; flex-shrink: 0 }",
  ".ai-out.o1 { top: 14px; color: var(--w-on-primary, #F5F3EC); background: var(--w-primary, #2C4112);",
  "  box-shadow: 0 6px 14px rgba(0,0,0,.14); animation: ai-o1 10s cubic-bezier(.34,1.56,.64,1) infinite }",
  ".ai-out.o2 { top: 84px; color: var(--w-text, #231502); background: var(--w-bg, #F5F3EC);",
  "  box-shadow: inset 0 0 0 2px var(--w-primary, #2C4112); animation: ai-o2 10s cubic-bezier(.34,1.56,.64,1) infinite }",
  ".ai-or { position: absolute; left: 176px; top: 56px; font-size: 12px; font-weight: 700;",
  "  color: var(--w-muted, #5c5c56); animation: ai-o2 10s ease infinite }",
  /* Step 2, first: "take me to" — the chat's button that walks you to what
     you asked about, pressed by the cursor, which then goes there. */
  ".ai-wire { position: absolute; left: 50%; top: 20px; width: 304px; height: 128px; margin-left: -152px }",
  ".ai-bar { position: absolute; left: 0; border-radius: 6px; background: var(--w-border-strong, rgba(0,0,0,.16)) }",
  ".ai-tgt { position: absolute; left: 176px; top: 40px; width: 112px; height: 36px; border-radius: 18px;",
  "  display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px;",
  "  color: var(--w-text, #231502); background: var(--w-bg, #F5F3EC) }",
  ".ai-wire svg { position: absolute; left: 0; top: 0; overflow: visible }",
  ".ai-hl { fill: none; stroke: var(--w-primary, #2C4112); stroke-width: 3; stroke-dasharray: 320;",
  "  animation: ai-draw 9.2s ease infinite }",
  ".ai-lab { position: absolute; left: 176px; top: 88px; padding: 5px 12px; border-radius: 999px;",
  "  font-weight: 800; font-size: 13px; color: var(--w-on-primary, #F5F3EC); background: var(--w-primary, #2C4112);",
  "  animation: ai-lab 9.2s cubic-bezier(.34,1.56,.64,1) infinite }",
  ".ai-take { position: absolute; left: 0; top: 86px; padding: 7px 12px; border-radius: 999px;",
  "  white-space: nowrap; font-weight: 800; font-size: 13px;",
  "  color: var(--w-on-primary, #F5F3EC); background: var(--w-primary, #2C4112);",
  "  box-shadow: 0 6px 14px rgba(0,0,0,.14); transform-origin: 20% 50%;",
  "  animation: ai-take 9.2s cubic-bezier(.34,1.56,.64,1) infinite }",
  ".ai-take.fill { animation-name: ai-takeb }",
  ".ai-cur { position: absolute; left: 24px; top: 98px; animation: ai-cur 9.2s cubic-bezier(.45,0,.2,1) infinite }",
  ".ai-cur.fill { animation-name: ai-curb }",
  ".ai-cur path { fill: var(--w-text, #231502); stroke: var(--w-bg, #F5F3EC); stroke-width: 2; stroke-linejoin: round }",
  /* Step 2, then: "fill it in for me" — a field types itself. */
  ".ai-flabel { position: absolute; left: 2px; top: 2px; font-size: 12px; font-weight: 700;",
  "  color: var(--w-muted, #5c5c56) }",
  ".ai-field { position: absolute; left: 0; top: 22px; width: 288px; height: 42px; box-sizing: border-box;",
  "  padding: 0 14px; display: flex; align-items: center; border-radius: 12px; font-size: 15px; font-weight: 600;",
  "  color: var(--w-text, #231502); background: var(--w-bg, #F5F3EC);",
  "  box-shadow: inset 0 0 0 2px var(--w-border, rgba(0,0,0,.14)); animation: ai-focus 9.2s ease infinite }",
  ".ai-ftype { display: inline-block; overflow: hidden; white-space: nowrap; max-width: 260px;",
  "  animation: ai-ftype 9.2s steps(24,end) infinite }",
  /* Step 3: a path draws itself from stop to stop. */
  ".ai-route { position: absolute; left: 50%; top: 24px; width: 300px; height: 120px; margin-left: -150px }",
  ".ai-route svg { position: absolute; left: 0; top: 0; overflow: visible }",
  ".ai-guide { fill: none; stroke: var(--w-border-strong, rgba(0,0,0,.2)); stroke-width: 3;",
  "  stroke-dasharray: 2 8; stroke-linecap: round }",
  ".ai-trail { fill: none; stroke: var(--w-primary, #2C4112); stroke-width: 4; stroke-linecap: round;",
  "  stroke-dasharray: 1; animation: ai-path 4.4s cubic-bezier(.5,0,.3,1) infinite }",
  ".ai-pin { transform-box: fill-box; transform-origin: center; animation: ai-dot 4.4s cubic-bezier(.34,1.56,.64,1) infinite }",
  ".ai-pin.p2 { animation-delay: .9s } .ai-pin.p3 { animation-delay: 1.9s }",
  ".ai-marker { position: absolute; left: 0; top: 0; width: 22px; height: 22px; margin: -11px 0 0 -11px;",
  "  box-sizing: border-box; border-radius: 50%; background: var(--w-bg, #F5F3EC);",
  "  border: 4px solid var(--w-primary, #2C4112); offset-rotate: 0deg;",
  "  animation: ai-travel 4.4s cubic-bezier(.5,0,.3,1) infinite }",
  /* The end: confetti around the avocado. */
  ".ai-spark { position: absolute; left: 50%; top: 50%; width: 10px; height: 10px;",
  "  animation: ai-burst 1.3s cubic-bezier(.15,.7,.3,1) both }",
  ".ai-badge { position: absolute; left: 50%; top: 50%; width: 76px; height: 76px; border-radius: 50%;",
  "  display: flex; align-items: center; justify-content: center;",
  "  color: var(--w-on-primary, #F5F3EC); background: var(--w-primary, #2C4112);",
  "  box-shadow: 0 12px 28px rgba(0,0,0,.3); animation: ai-bob 2.2s ease-in-out infinite;",
  "  transform: translate(-50%,-50%) }",
  ".ai-badge svg { height: 42px; width: 28px; overflow: visible }",
  "@keyframes ai-wake { 0% { transform: scale(0) rotate(-40deg) } 55% { transform: scale(1.18) rotate(10deg) }",
  "  75% { transform: scale(.94) rotate(-4deg) } 100% { transform: none } }",
  "@keyframes ai-ring { 0% { transform: scale(1); opacity: .6 } 100% { transform: scale(2.5); opacity: 0 } }",
  "@keyframes ai-wiggle { 0%,84%,100% { transform: rotate(0) } 88% { transform: rotate(-16deg) }",
  "  92% { transform: rotate(13deg) } 96% { transform: rotate(-6deg) } }",
  "@keyframes ai-pop { 0% { opacity: 0; transform: translateY(28px) scale(.55) } 100% { opacity: 1; transform: none } }",
  "@keyframes ai-rise { 0% { opacity: 0; transform: translateX(30px) } 100% { opacity: 1; transform: none } }",
  "@keyframes ai-fade { from { opacity: 0 } to { opacity: 1 } }",
  "@keyframes ai-fillin { from { transform: scaleX(0) } to { transform: scaleX(1) } }",
  "@keyframes ai-sa { 0%,46% { opacity: 1 } 50%,96% { opacity: 0 } 100% { opacity: 1 } }",
  "@keyframes ai-sb { 0%,48% { opacity: 0 } 52%,94% { opacity: 1 } 98%,100% { opacity: 0 } }",
  "@keyframes ai-type { 0%,3% { max-width: 0 } 20%,100% { max-width: 300px } }",
  "@keyframes ai-blink { 50% { opacity: 0 } }",
  "@keyframes ai-ans { 0%,22% { opacity: 0; transform: translateY(10px) scale(.85) } 27%,100% { opacity: 1; transform: none } }",
  "@keyframes ai-idea { 0%,50% { opacity: 0; transform: scale(.6) } 55%,100% { opacity: 1; transform: none } }",
  "@keyframes ai-l1 { 0%,56% { stroke-dashoffset: 1 } 62%,100% { stroke-dashoffset: 0 } }",
  "@keyframes ai-l2 { 0%,68% { stroke-dashoffset: 1 } 74%,100% { stroke-dashoffset: 0 } }",
  "@keyframes ai-o1 { 0%,61% { opacity: 0; transform: translateX(-8px) scale(.8) } 65%,100% { opacity: 1; transform: none } }",
  "@keyframes ai-o2 { 0%,73% { opacity: 0; transform: translateX(-8px) scale(.8) } 77%,100% { opacity: 1; transform: none } }",
  "@keyframes ai-cur { 0%,4% { transform: translate(0,0) } 5.5% { transform: translate(0,0) scale(.82) }",
  "  7% { transform: translate(0,0) scale(1) } 19% { transform: translate(168px,-68px) }",
  "  21% { transform: translate(168px,-68px) scale(.82) } 23%,48% { transform: translate(168px,-68px) scale(1) }",
  "  50%,100% { transform: translate(0,0) } }",
  "@keyframes ai-take { 0% { opacity: 0; transform: translateY(8px) scale(.8) } 3%,5% { opacity: 1; transform: none }",
  "  6% { opacity: 1; transform: scale(.93) } 7%,14% { opacity: 1; transform: none }",
  "  18%,100% { opacity: 0; transform: translateY(4px) } }",
  "@keyframes ai-draw { 0%,20% { stroke-dashoffset: 320 } 30%,100% { stroke-dashoffset: 0 } }",
  "@keyframes ai-lab { 0%,27% { opacity: 0; transform: translateY(8px) scale(.7) } 31%,100% { opacity: 1; transform: none } }",
  "@keyframes ai-takeb { 0%,50% { opacity: 0; transform: translateY(8px) scale(.8) } 53%,55% { opacity: 1; transform: none }",
  "  56% { opacity: 1; transform: scale(.93) } 57%,64% { opacity: 1; transform: none }",
  "  68%,100% { opacity: 0; transform: translateY(4px) } }",
  "@keyframes ai-curb { 0%,54% { transform: translate(0,0) } 55.5% { transform: translate(0,0) scale(.82) }",
  "  57% { transform: translate(0,0) scale(1) } 64%,100% { transform: translate(150px,-60px) } }",
  "@keyframes ai-focus { 0%,62% { box-shadow: inset 0 0 0 2px var(--w-border, rgba(0,0,0,.14)) }",
  "  66%,100% { box-shadow: inset 0 0 0 2px var(--w-primary, #2C4112) } }",
  "@keyframes ai-ftype { 0%,66% { max-width: 0 } 84%,100% { max-width: 260px } }",
  "@keyframes ai-path { 0% { stroke-dashoffset: 1 } 62%,90% { stroke-dashoffset: 0; opacity: 1 }",
  "  100% { stroke-dashoffset: 0; opacity: 0 } }",
  "@keyframes ai-travel { 0% { offset-distance: 0%; opacity: 1 } 62%,90% { offset-distance: 100%; opacity: 1 }",
  "  100% { offset-distance: 100%; opacity: 0 } }",
  "@keyframes ai-dot { 0%,4% { transform: scale(0) } 12% { transform: scale(1.35) } 18%,90% { transform: scale(1) }",
  "  100% { transform: scale(0) } }",
  "@keyframes ai-burst { 0% { transform: translate(-50%,-50%) scale(0); opacity: 1 } 70% { opacity: 1 }",
  "  100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1); opacity: 0 } }",
  "@keyframes ai-bob { 0%,100% { transform: translate(-50%,-50%) scale(1) } 50% { transform: translate(-50%,-58%) scale(1.06) } }",
  /* LESS MOTION, SAME MESSAGE: every animation off, and each picture left on
     its last frame — the message typed, the button ringed, the path drawn. */
  "@media (prefers-reduced-motion: reduce) {",
  "  .ai-layer *, .launcher.ai-wake, .launcher.ai-wake .mark { animation: none !important; transition: none !important }",
  "  .ai-ring, .ai-spark, .ai-caret, .ai-marker { display: none }",
  "  .ai-s1b, .ai-s2b, .ai-take { display: none }",
  "  .ai-cur { transform: translate(168px,-68px) }",
  "  .ai-hl, .ai-trail { stroke-dashoffset: 0 }",
  "}",
].join("\n");

var ROUTE = "M20 92 C 70 10, 120 20, 150 62 S 240 118, 282 28";
var CURSOR = "M3 2l19 13-8.5 1.6L18 26l-4 2-4.4-9.4L3 24z";
var SPARK_COLOURS = ["var(--w-primary, #2C4112)", "#f2b84b", "#e9785a", "#8cc084"];

/** The confetti's sixteen pieces: where each flies, and its colour. */
function sparks() {
  var out = [];
  for (var i = 0; i < 16; i++) {
    var a = (i / 16) * Math.PI * 2;
    var r = 120 + (i % 3) * 26;
    out.push({
      dx: Math.round(Math.cos(a) * r),
      dy: Math.round(Math.sin(a) * r * 0.55),
      colour: SPARK_COLOURS[i % 4],
      delay: (i % 4) * 0.05,
      round: i % 2 === 1,
    });
  }
  return out;
}

/**
 * Where the card goes for a launcher at [rect] in a [vw]×[vh] window: above
 * it, its right edge lined up with the launcher's, its little arrow pointing
 * at the launcher's middle. Full width less 16 on each side on a phone.
 */
function placeIntro(rect, vw, vh) {
  var narrow = vw < 520;
  var width = narrow ? vw - 32 : Math.min(404, vw - 32);
  var centre = rect.left + rect.width / 2;
  var right = narrow ? 16 : Math.max(16, vw - rect.right);
  // Launcher in a left corner: the card lines up with its left edge instead.
  var leftSide = !narrow && centre < vw / 2;
  var left = narrow ? 16 : leftSide ? Math.max(16, rect.left) : vw - right - width;
  var arrow = Math.min(width - 30, Math.max(12, centre - left - 9));
  var above = rect.top > vh / 2;
  return {
    left: left,
    width: width,
    // Above a launcher in the lower half, below one in the upper half.
    top: above ? null : rect.bottom + 16,
    bottom: above ? vh - rect.top + 16 : null,
    arrowLeft: arrow,
    arrowEdge: above ? "bottom" : "top",
    centreX: centre,
    centreY: rect.top + rect.height / 2,
  };
}

function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function svg(markup, cls, w, h) {
  var holder = document.createElement("span");
  holder.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg"' + (cls ? ' class="' + cls + '"' : "") +
    ' width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true">' +
    markup + "</svg>";
  return holder.firstChild;
}

/**
 * Shows the intro in [root] (the widget's shadow root), just under
 * [launcher] in the stacking order, and calls [onEnd] once with how it went:
 * `{ tour: true }` for "yes, show me", `{ tour: false }` otherwise.
 * `mark` is the avocado's SVG markup for the last card. Returns `stop()`.
 */
function runIntro(opts) {
  var root = opts.root;
  var launcher = opts.launcher;
  var copy = INTRO_COPY[opts.lang] || INTRO_COPY.en;
  var steps = introSteps(opts.hasTour);
  var total = steps.length;
  var index = 0;
  var ended = false;
  var finished = null; // { tour } once a choice is made; the last card shows

  var layer = el("div", "ai-layer");
  var scrim = el("div", "ai-scrim");
  var ring1 = el("span", "ai-ring");
  var ring2 = el("span", "ai-ring r2");
  var card = el("div", "ai-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "false");
  card.setAttribute("aria-label", copy.label);
  layer.appendChild(scrim);
  layer.appendChild(ring1);
  layer.appendChild(ring2);
  layer.appendChild(card);
  // Under the launcher: it stays on top, lit, and pressable.
  root.insertBefore(layer, launcher);
  launcher.classList.add("ai-wake");

  /**
   * The launcher's box WITHOUT its wake-up animation: the animation scales it
   * from nothing about its centre, so the centre is right at any moment but
   * the size is not — the size is read from layout instead.
   */
  function launcherBox() {
    var b = launcher.getBoundingClientRect();
    var w = launcher.offsetWidth || b.width;
    var h = launcher.offsetHeight || b.height;
    var cx = b.left + b.width / 2;
    var cy = b.top + b.height / 2;
    return { left: cx - w / 2, top: cy - h / 2, right: cx + w / 2, bottom: cy + h / 2, width: w, height: h };
  }

  function place() {
    var r = launcherBox();
    var p = placeIntro(r, window.innerWidth, window.innerHeight);
    card.style.left = p.left + "px";
    card.style.width = p.width + "px";
    card.style.top = p.top == null ? "" : p.top + "px";
    card.style.bottom = p.bottom == null ? "" : p.bottom + "px";
    card.style.transformOrigin = (p.arrowLeft + 9) + "px " + (p.arrowEdge === "bottom" ? "100%" : "0");
    var arrow = card.querySelector(".ai-arrow");
    if (arrow) {
      arrow.style.left = p.arrowLeft + "px";
      arrow.style.top = p.arrowEdge === "top" ? "-8px" : "";
      arrow.style.bottom = p.arrowEdge === "bottom" ? "-8px" : "";
    }
    // Fits the room above (or below) the launcher, shrinking the picture
    // when it has to.
    var room = p.bottom != null ? r.top - 16 - 8 : window.innerHeight - p.top - 8;
    card.classList.remove("short", "tiny");
    if (card.offsetHeight > room) card.classList.add("short");
    if (card.offsetHeight > room) {
      card.classList.remove("short");
      card.classList.add("tiny");
    }
    var hole = Math.max(r.width, r.height) / 2 + 14;
    scrim.style.background =
      "radial-gradient(circle at " + p.centreX + "px " + p.centreY + "px, rgba(0,0,0,0) 0 " +
      hole + "px, rgba(10,16,13,.5) " + (hole + 4) + "px)";
    var size = r.width;
    var rings = [ring1, ring2];
    for (var i = 0; i < rings.length; i++) {
      rings[i].style.left = r.left + "px";
      rings[i].style.top = r.top + "px";
      rings[i].style.width = size + "px";
      rings[i].style.height = r.height + "px";
    }
  }

  function button(label, kind, onClick) {
    var b = el("button", kind === "link" ? "ai-link" : kind === "ghost" ? "ai-btn ghost" : "ai-btn", label);
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }

  function picture(step) {
    var panel = el("div", "ai-panel");
    if (step === "chat") {
      var talk = el("div", "ai-scene ai-s1a");
      var chat = el("div", "ai-chat");
      var ub = el("div", "ai-ub");
      ub.appendChild(el("span", "ai-typed", copy.chat.typed));
      ub.appendChild(el("span", "ai-caret", "|"));
      chat.appendChild(ub);
      chat.appendChild(el("div", "ai-ans", copy.chat.reply));
      talk.appendChild(chat);
      panel.appendChild(talk);

      var next = el("div", "ai-scene ai-s1b");
      var flow = el("div", "ai-flow");
      flow.appendChild(
        svg(
          '<path class="ai-branch b1" pathLength="1" d="M112 66 C 142 66, 138 31, 168 31"/>' +
            '<path class="ai-branch b2" pathLength="1" d="M112 66 C 142 66, 138 101, 168 101"/>',
          "",
          300,
          132,
        ),
      );
      var idea = el("div", "ai-idea");
      idea.appendChild(el("small", "", copy.chat.idea));
      idea.appendChild(el("b", "", copy.chat.ideaTitle));
      flow.appendChild(idea);
      var o1 = el("div", "ai-out o1");
      o1.appendChild(svg('<path d="M9.5 1L3 9.2h4.3L6.5 15 13 6.8H8.7z" fill="currentColor"/>', "", 16, 16));
      o1.appendChild(el("span", "", copy.chat.direct));
      flow.appendChild(o1);
      flow.appendChild(el("div", "ai-or", copy.chat.or));
      var o2 = el("div", "ai-out o2");
      o2.appendChild(
        svg(
          '<path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2.2" ' +
            'stroke-linecap="round" stroke-linejoin="round"/>',
          "",
          16,
          16,
        ),
      );
      o2.appendChild(el("span", "", copy.chat.signoff));
      flow.appendChild(o2);
      next.appendChild(flow);
      panel.appendChild(next);
    } else if (step === "point") {
      var take = el("div", "ai-scene ai-s2a");
      var wire = el("div", "ai-wire");
      var bars = [[4, 120, 12], [28, 200, 9], [46, 150, 9]];
      for (var i = 0; i < bars.length; i++) {
        var bar = el("div", "ai-bar");
        bar.style.top = bars[i][0] + "px";
        bar.style.width = bars[i][1] + "px";
        bar.style.height = bars[i][2] + "px";
        wire.appendChild(bar);
      }
      wire.appendChild(el("div", "ai-tgt", copy.point.button));
      wire.appendChild(svg('<rect class="ai-hl" x="170" y="34" width="124" height="48" rx="24"/>', "", 304, 128));
      wire.appendChild(el("div", "ai-lab", copy.point.label));
      wire.appendChild(el("div", "ai-take", copy.point.takeMe));
      wire.appendChild(svg('<path d="' + CURSOR + '"/>', "ai-cur", 26, 30));
      take.appendChild(wire);
      panel.appendChild(take);

      var fill = el("div", "ai-scene ai-s2b");
      var form = el("div", "ai-wire");
      form.appendChild(el("div", "ai-flabel", copy.point.fieldLabel));
      var field = el("div", "ai-field");
      field.appendChild(el("span", "ai-ftype", copy.point.fieldTyped));
      field.appendChild(el("span", "ai-caret", "|"));
      form.appendChild(field);
      form.appendChild(el("div", "ai-take fill", copy.point.fillMe));
      form.appendChild(svg('<path d="' + CURSOR + '"/>', "ai-cur fill", 26, 30));
      fill.appendChild(form);
      panel.appendChild(fill);
    } else if (step === "tour") {
      var route = el("div", "ai-route");
      route.appendChild(
        svg(
          '<path class="ai-guide" d="' + ROUTE + '"/>' +
            '<path class="ai-trail" pathLength="1" d="' + ROUTE + '"/>' +
            '<circle class="ai-pin" cx="20" cy="92" r="9" fill="var(--w-primary, #2C4112)"/>' +
            '<circle class="ai-pin p2" cx="150" cy="62" r="9" fill="#f2b84b"/>' +
            '<circle class="ai-pin p3" cx="282" cy="28" r="9" fill="#e9785a"/>',
          "",
          300,
          120,
        ),
      );
      var marker = el("div", "ai-marker");
      marker.style.offsetPath = "path('" + ROUTE + "')";
      route.appendChild(marker);
      panel.appendChild(route);
    } else {
      var list = sparks();
      for (var j = 0; j < list.length; j++) {
        var s = el("span", "ai-spark");
        s.style.setProperty("--dx", list[j].dx + "px");
        s.style.setProperty("--dy", list[j].dy + "px");
        s.style.background = list[j].colour;
        s.style.animationDelay = list[j].delay + "s";
        s.style.borderRadius = list[j].round ? "50%" : "3px";
        panel.appendChild(s);
      }
      var badge = el("div", "ai-badge");
      if (opts.mark) badge.innerHTML = opts.mark;
      panel.appendChild(badge);
    }
    return panel;
  }

  function foot() {
    var f = el("div", "ai-foot");
    for (var i = 0; i < total; i++) {
      var seg = el("span", "ai-seg");
      var cls = finished || i < index ? "ai-fill" : i === index ? "ai-fill cur" : "ai-fill none";
      seg.appendChild(el("span", cls));
      f.appendChild(seg);
    }
    f.appendChild(el("span", "ai-count", finished ? copy.allDone : copy.of(index + 1, total)));
    return f;
  }

  function draw() {
    card.textContent = "";
    card.appendChild(el("span", "ai-arrow"));
    var step = finished ? "done" : steps[index];
    var words =
      step === "done" ? (finished.tour ? copy.doneTour : copy.doneNo) : copy[step];
    card.appendChild(picture(step));
    var head = el("p", "ai-head ai-rise d1", words.title);
    head.id = "ai-head";
    card.setAttribute("aria-labelledby", "ai-head");
    card.appendChild(head);
    card.appendChild(el("p", "ai-body ai-rise d2", words.body));
    var actions = el("div", "ai-actions ai-rise d3");
    var primary;
    if (step === "done") {
      actions.className = "ai-actions end ai-rise d3";
      primary = button(finished.tour ? copy.startTour : copy.close, "primary", function () {
        end(finished.tour);
      });
      actions.appendChild(primary);
    } else if (step === "tour") {
      actions.appendChild(button(copy.no, "ghost", function () { choose(false); }));
      primary = button(copy.yes, "primary", function () { choose(true); });
      actions.appendChild(primary);
    } else {
      actions.appendChild(button(copy.skip, "link", function () { end(false); }));
      var last = index === total - 1;
      primary = button(last ? copy.finish : copy.next, "primary", function () {
        if (last) choose(false);
        else {
          index += 1;
          draw();
        }
      });
      actions.appendChild(primary);
    }
    card.appendChild(actions);
    card.appendChild(foot());
    place();
    try {
      primary.focus({ preventScroll: true });
    } catch (e) {
      primary.focus();
    }
  }

  function choose(tour) {
    finished = { tour: tour };
    draw();
  }

  function onKey(e) {
    if (e.key === "Escape") end(finished ? finished.tour : false);
  }

  function teardown() {
    window.removeEventListener("resize", place);
    root.removeEventListener("keydown", onKey);
    launcher.classList.remove("ai-wake");
    if (layer.parentNode) layer.parentNode.removeChild(layer);
  }

  function end(tour) {
    if (ended) return;
    ended = true;
    teardown();
    opts.onEnd({ tour: Boolean(tour) });
  }

  window.addEventListener("resize", place);
  root.addEventListener("keydown", onKey);
  draw();

  return {
    /** Takes it off the screen without a word to anybody. */
    stop: function () {
      if (ended) return;
      ended = true;
      teardown();
    },
    /** Ends it as if "skip" was pressed. */
    skip: function () {
      end(false);
    },
  };
}


/**
 * The Avokaido idea widget — the embeddable half, and the only half that runs
 * on somebody else's page.
 *
 * It renders a launcher and, when pressed, a dock holding the hosted interview
 * for a link key. Everything after that belongs to the interview; this file
 * exists to put it in front of somebody without taking them off the screen
 * they want changed.
 *
 * WHY THIS IS NOT JUST AN IFRAME YOU WRITE YOURSELF. Three things need code
 * running on your page rather than in ours, and every one of them is a thing
 * you would otherwise have to get right: closing the dialog when the
 * suggestion is sent, which the framed page cannot do to its own parent
 * without being told the parent is listening; not colliding with your
 * stylesheet; and — the reason this is worth shipping at all — being somewhere
 * a screenshot of YOUR page can be taken. That last one needs both halves: the
 * `display-capture` permission the frame cannot grant itself, and getting out
 * of the way while the picture is taken.
 *
 * WRITTEN FOR SOMEBODY ELSE'S PAGE, which is the constraint behind most of
 * what follows. No dependencies, and no build step beyond concatenation. The
 * UI lives in a shadow root so your CSS cannot reach in and ours cannot leak
 * out — a widget that inherits `* { box-sizing: content-box }` from your reset
 * is a support ticket nobody can reproduce. Every listener is removable and
 * every message is origin-checked.
 */


/** Corners the launcher and the dock may sit in. */
const CORNERS = ["bottom-right", "bottom-left", "top-right", "top-left"];

/** When the chat may be built ahead of the click — see `preload`. */
const PRELOADS = ["intent", "eager", "off"];

/** What the floating button may be: the labelled pill, the round mark, none. */
const LAUNCHERS = ["floating", "icon", "none"];

/**
 * THE AVOKAIDO MARK, for the round button: the three shapes of
 * avo-design-tokens dist/brand/logo.svg (viewBox 38 −1 194 297), the same
 * mark the chat fills behind the conversation. `MARK_BODY` is the outline's
 * path alone, filled rather than stroked: the inside of the avocado, which
 * the liquid tints as it rises. Drawn inline, like everything else here — no
 * image request on somebody else's page.
 */
var MARK_VIEWBOX = "38 -1 194 297";
var MARK_BODY = "M129.372 48.9325C141.392 30.1825 162.167 1.32223 189.326 8.02109C216.485 14.7199 217.602 59.4555 217.207 79.2316C216.812 99.0077 211.12 121.884 210.046 151.032C209.059 177.827 207.946 185.509 205.739 212.232C203.109 244.075 189.909 262.592 173.347 273.426C154.69 285.631 133.653 289.005 112.393 286.937C88.9404 284.655 63.9516 269.376 54.9252 252.124C38.7728 221.253 48.53 191.721 55.3153 174.374C64.8149 150.088 87.8168 123.737 101.735 100.337C109.804 86.7702 117.352 67.6825 129.372 48.9325Z";
var MARK_SHAPES =
  '<path d="' + MARK_BODY + '" fill="none" stroke="currentColor" stroke-width="10"/>' +
  '<path d="M209.413 16.5097C208.709 15.5696 207.652 14.9448 206.482 14.7661C205.311 14.5878 204.124 14.8702 203.173 15.5577C202.222 16.2453 201.581 17.2837 201.383 18.451C201.185 19.6179 201.447 20.8182 202.118 21.7812C202.118 21.7812 202.118 21.7812 202.118 21.7812C205.178 26.1689 207.705 30.9011 209.717 35.8754C213.687 45.6856 215.657 56.3183 216.318 67.0757C217.963 90.4244 217.037 113.509 215.003 136.934C214.952 137.54 214.9 138.151 214.846 138.768C213.53 152.371 212.802 166.505 212.009 179.942C212.001 180.069 211.993 180.197 211.985 180.325C210.893 196.235 208.186 213.551 205.836 227.18C205.753 227.552 205.671 227.92 205.591 228.284C202.858 241.051 200.218 250.289 192.374 257.748C183.388 266.697 173.703 271.682 159.931 275.599C159.853 275.625 159.775 275.65 159.697 275.675C150.964 278.602 142.386 281.066 133.228 282.796C127.764 283.844 122.178 284.666 116.557 285.259C115.707 285.349 114.899 285.797 114.308 286.462C113.718 287.13 113.394 287.96 113.408 288.813C113.423 289.665 113.775 290.484 114.387 291.131C114.999 291.776 115.822 292.197 116.674 292.258C116.674 292.258 116.674 292.258 116.674 292.258C122.444 292.658 128.266 292.973 134.133 293.019C143.872 293.134 154.027 292.248 163.573 290.14C163.647 290.124 163.722 290.108 163.797 290.093C176.924 288.058 193.672 282.43 205.254 272.613C218.247 263.113 224.604 245.791 227.075 233.019C227.161 232.63 227.245 232.24 227.328 231.848C230.31 213.084 228.332 197.466 228.018 180.59C228.014 180.46 228.01 180.331 228.007 180.203C227.581 166.386 227.156 153.262 227.892 139.627C227.92 139.002 227.948 138.383 227.976 137.769C229.131 114.152 229.32 89.9466 226.891 66.2549C225.812 54.6646 223.319 43.0265 218.509 32.1427C216.074 26.6302 213.03 21.3467 209.413 16.5097Z" fill="currentColor"/>' +
  '<path d="M85.4881 164.591C90.7284 136.651 114.679 117.695 138.982 122.253C163.286 126.811 178.74 153.157 173.5 181.098C168.259 209.038 144.309 227.993 120.006 223.435C95.7021 218.876 80.248 192.531 85.4881 164.591ZM138.307 128.503C125.203 126.459 111.044 132.607 101.426 146.11C94.9277 155.232 91.613 166.155 91.3895 176.837C93.347 171.393 95.8533 166.028 98.9247 160.878C109.258 143.554 123.779 132.268 138.307 128.503Z" fill="currentColor"/>';

/** A frame built ahead that never says it is ready is dropped after this. */
var READY_WITHIN_MS = 20000;

/** How long the page must be quiet before `intent` builds the chat anyway. */
var IDLE_WARM_MS = 4000;

/**
 * Where the interview is hosted, when you do not say.
 *
 * Overridable because it has to be: a preview channel, a staging site and a
 * self-hosted deployment are all legitimate origins. The script-tag build
 * ignores this entirely — it derives the origin from its own `src`, so an
 * embed served from a preview frames the preview.
 */
const DEFAULT_ORIGIN = "https://app-avokaido-eu.web.app";

/**
 * Creates a widget.
 *
 * Returns `{ open, close, destroy }`. Nothing touches the page until either the
 * launcher mounts or `open()` is called.
 *
 * @param {Object} options
 * @param {string} options.key            required — the `avk_…` link key
 * @param {string} [options.origin]       where the interview is hosted
 * @param {string} [options.label]        launcher text and iframe title
 * @param {"floating"|"icon"|"none"} [options.launcher]
 *        `"floating"` is the labelled pill, `"icon"` the round Avokaido mark
 *        in the same corner, which fills as the chat understands the request,
 *        `"none"` no button at all — open it from your own menu
 *        with `open(menuItem)`, and the box opens under that item; listen for
 *        `avokaido:visibility` to know whether to show it.
 * @param {"avo"|Object} [options.theme]
 *        The app's own theme, which wins over what the widget reads off the
 *        page: `{ primary, text, background, fontHead, fontBody, size,
 *        radius }`, each a plain value or `{ v, src }`. `"avo"` switches
 *        matching off and always uses Avo's look. Left out, the widget reads
 *        the page — see `src/theme.js`.
 * @param {"bottom-right"|"bottom-left"|"top-right"|"top-left"} [options.position]
 * @param {string|Object|Function} [options.context]
 *        Where in YOUR app the person is, so the interview does not have to
 *        spend a question asking. A string, an object (flattened to
 *        `key: value · key: value`), or a function returning either — pass a
 *        function, because it is read at the moment the box opens and a value
 *        captured when your app booted describes the wrong screen.
 *
 *        Prose, written by you, and the richer half of the answer: a route
 *        says `/#/calendar`, a context says "Calendar, week view, no sessions".
 *        Send a screen, not a record — not a customer's name.
 * @param {boolean} [options.route=true]
 *        Whether to send the page's ROUTE — its path and hash, with the query
 *        string dropped. On by default, because "which screen" is the first
 *        thing anybody implementing a suggestion has to work out and no
 *        integration effort should be required to answer it.
 *
 *        Pass `false` if your paths name things that must not leave your page.
 *        The query is never sent either way, which is where `?token=` and
 *        `?email=` live; a path segment like `/patients/4821` is not, and that
 *        is the case this switch is for.
 * @param {boolean} [options.pageCopy=true]
 *        Whether the chat may take a copy of this page, when somebody asks to
 *        see their suggestion on it before sending ("Yes, show me"): the
 *        server draws the change into the copy and shows the two side by
 *        side. Only on that answer, with what was typed left out and emails
 *        and phone numbers replaced — see `src/copy.js`. Pass `false` for a
 *        page that shows what must not leave it; the chat then draws the
 *        change from your code instead, or not at all.
 * @param {{id?: string|number, email?: string, traits?: Object, getIdToken?: Function, token?: string, getToken?: Function}} [options.user]
 *        Who is looking at your page, for a link whose admin chose who sees the
 *        button. Only needed then; call `identify()` later if you learn it
 *        after boot. Sent to Avokaido to be compared and dropped, never stored.
 *
 *        `getIdToken`, for an app that signs its users in through Avokaido:
 *        a function returning (a promise of) the signed-in user's ID token.
 *        The audience check then sends the token instead of a description,
 *        and Avokaido reads who is looking from it — see `readUser`.
 *
 *        `token` or `getToken`, for an app that signs its own users in: a
 *        short HS256 JWT your server signs with the link's identity secret
 *        (Feature ideas → the link → Identify signed-in users), or a function
 *        returning (a promise of) a fresh one. The chat then remembers that
 *        person's suggestions on any device — see `identityTokenOf`.
 *
 *        For a link shown to a percentage of visitors, the visitor is put in
 *        a bucket by their `id`, else their `email`, else an anonymous id
 *        this browser makes up and keeps in its own storage — see
 *        `visitorId`. That id is NEVER sent anywhere: the bucket is worked
 *        out on the page, from the id and a salt the server hands over.
 * @param {Array<{id: string, name: string, about: string, params?: Array<{name: string, about: string, required?: boolean}>, run: Function}>} [options.actions]
 *        What the box may do in your app, when somebody asks it to and
 *        confirms: each a `run(args)` function of yours, with a name and a
 *        sentence the chat chooses by. `args` is `{ paramName: "value" }`;
 *        `run` returns (a promise of) `{ ok, message }`, or nothing for done.
 *        Replace the list as the screen changes with `setActions()`. Only the
 *        description is sent to the chat, never `run` — see `readActions`.
 * @param {boolean} [options.debug=true]
 *        Whether the box may keep a problem log while somebody tests a flow
 *        with it: script errors, `console.error`, failed requests (method,
 *        address without its query, status), clicks after which nothing
 *        happened, and fields somebody got stuck in. Only while a test runs,
 *        and never with `pageAgent: false`. See `src/watch.js`.
 * @param {boolean} [options.pageAgent=true]
 *        Whether the box may read this page and do steps on it for the person
 *        who asks — point at something, click, type, pick, scroll, go to a
 *        page here — the way they would themselves, in their own session.
 *        Secret fields, other sites, and parts you mark
 *        `data-avokaido-private` (never read) or `data-avokaido-no-act`
 *        (never acted on) are refused on this page whatever the chat asks,
 *        and anything that submits, sends or deletes waits for the person's
 *        yes. Pass `false` for a page the box must not read at all — see
 *        `src/page.js`.
 */
/**
 * The longest context this will put in a URL.
 *
 * ABOUT URLS, NOT ABOUT SAFETY. The interview cleans this string and cuts it
 * to its own limit before it goes anywhere near a model; nothing here is a
 * trust boundary, because the key on this page can be scraped and the same
 * request posted without the widget at all. This number exists so that a
 * host app which hands over its whole view model does not produce a URL a
 * proxy refuses.
 */
var MAX_CONTEXT = 240;

/**
 * The longest route this will put in a URL.
 *
 * The interview cuts it again to its own limit; this is about URLs, exactly as
 * [MAX_CONTEXT] is, and neither is a trust boundary.
 */
var MAX_ROUTE = 200;

/**
 * The route of a location: which screen, and never which parameters.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE, like `flattenContext` beside
 * it, and taking a location rather than reading the global one for the same
 * reason — it is the half that can be checked in a package with no jsdom.
 *
 * THE QUERY IS NEVER READ. Not from the path, and not from inside the hash:
 * `#/session/9?tab=sets` becomes `#/session/9`. That is where `?token=`,
 * `?email=` and `?invite=` live, and it is also the part nobody needs in order
 * to know which screen somebody was on. The hash itself is kept, because an
 * app on hash routing puts the entire screen there — `/#/calendar` is the
 * whole answer on exactly the apps this was written for.
 *
 * A path segment can still name a record, and this does not pretend otherwise:
 * `/patients/4821` survives. A route is only useful if it is the route, so the
 * honest control is the `route: false` switch rather than a guess here about
 * which of somebody else's segments is a name.
 */
function routeOf(loc) {
  if (!loc) return "";
  var path = String(loc.pathname == null ? "/" : loc.pathname);
  var hash = String(loc.hash == null ? "" : loc.hash).split("?")[0];
  var route = path + hash;
  if (route.charAt(0) !== "/") return "";
  return route.slice(0, MAX_ROUTE);
}

/**
 * Whether a location is on one of a link's pages.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE, like `routeOf`, which it reads
 * through — so the query string is never part of the match, on the path or in
 * the hash, exactly as it is never part of what is sent.
 *
 * DECIDED HERE, NOT ON THE SERVER. The patterns are the customer's own routes
 * and already public; matching them on the page means no path of anybody's
 * page is sent anywhere, and a single-page app can move between screens
 * without asking again.
 *
 * `*` matches anything, `/` included. A pattern without `#` is matched against
 * the path alone, so `/settings` still matches `/settings#billing`; one with a
 * `#` is matched against path and hash, for an app on hash routing. Trailing
 * slashes do not count. No patterns means every page.
 */
function matchesPath(patterns, loc) {
  if (!patterns || patterns.length === 0) return true;
  var route = routeOf(loc);
  if (!route) return false;
  var bare = function (p) {
    return p.length > 1 ? p.replace(/\/+$/, "") || "/" : p;
  };
  var path = bare(route.split("#")[0]);
  var withHash = route.indexOf("#") < 0 ? path : path + "#" + route.split("#")[1];
  for (var i = 0; i < patterns.length; i++) {
    var pattern = bare(String(patterns[i] || ""));
    if (pattern.charAt(0) !== "/") continue;
    var subject = pattern.indexOf("#") < 0 ? path : bare(withHash);
    var re = new RegExp(
      "^" +
        pattern
          .split("*")
          .map(function (part) {
            return part.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
          })
          .join(".*") +
        "$",
    );
    if (re.test(subject)) return true;
  }
  return false;
}

/**
 * A language tag as the audience check compares it: trimmed, lower-cased,
 * `_` to `-` (a Java-style `sv_SE` becomes `sv-se`). Empty for nothing.
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE, like `routeOf`.
 */
function normaliseLang(value) {
  return String(value == null ? "" : value)
    .trim()
    .toLowerCase()
    .replace(/_/g, "-");
}

/**
 * The visitor's languages as the browser states them, normalised: every
 * entry of `navigator.languages` when it is a non-empty array, else the one
 * `navigator.language`. Nothing of this leaves the page — the server hands
 * over the languages a link is limited to, and they are compared here.
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function languagesOf(nav) {
  var list =
    nav && Array.isArray(nav.languages) && nav.languages.length > 0
      ? nav.languages
      : [nav ? nav.language : ""];
  var out = [];
  for (var i = 0; i < list.length; i++) {
    var lang = normaliseLang(list[i]);
    if (lang) out.push(lang);
  }
  return out;
}

/**
 * Whether one of the visitor's [languages] is on a link's list of [rules].
 *
 * A rule matches a language that is it, or that is under it: `sv` matches
 * `sv` and `sv-se`, and `sv-se` matches only `sv-se`. Any of the visitor's
 * languages counts, not only the first. No rules means every language.
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function matchesLocale(rules, languages) {
  if (!rules || rules.length === 0) return true;
  var langs = languages || [];
  for (var i = 0; i < langs.length; i++) {
    var l = normaliseLang(langs[i]);
    if (!l) continue;
    for (var j = 0; j < rules.length; j++) {
      var r = normaliseLang(rules[j]);
      if (!r) continue;
      if (l === r || l.indexOf(r + "-") === 0) return true;
    }
  }
  return false;
}

/**
 * FNV-1a, 32-bit, over the UTF-8 bytes of a string — the hash the audience
 * check puts a visitor in a rollout bucket with. The server has the same
 * function, so a percentage it works out for a report is the one the page
 * works out for the button: change this and the two disagree.
 *
 * `unescape(encodeURIComponent(s))` is the UTF-8 encoding every browser this
 * file runs in has, with no TextEncoder to feature-detect. `Math.imul` keeps
 * the multiply in 32 bits. EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function fnv1a32(s) {
  var bytes = unescape(encodeURIComponent(String(s == null ? "" : s)));
  var h = 0x811c9dc5;
  for (var i = 0; i < bytes.length; i++) {
    h ^= bytes.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * The bucket, 0–99, a visitor falls in for one rollout: the hash of the
 * rollout's salt and the visitor's id. A different salt deals the visitors
 * out again, so two links at 10 % do not pick the same tenth. The visitor is
 * in when the bucket is below the rollout's percent — see `passesResidual`.
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function rolloutBucket(vid, salt) {
  return fnv1a32(String(salt == null ? "" : salt) + ":" + String(vid == null ? "" : vid)) % 100;
}

/**
 * Sixteen base-36 characters nobody can guess, for the anonymous visitor id
 * (see `visitorId`): from `crypto.getRandomValues` where there is one, else
 * `Math.random`. A rollout bucket, not a secret: the small bias of a byte
 * modulo 36 does not matter here. EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function anonymousId() {
  var chars = "0123456789abcdefghijklmnopqrstuvwxyz";
  var bytes = null;
  try {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      bytes = crypto.getRandomValues(new Uint8Array(16));
    }
  } catch (e) {
    bytes = null;
  }
  var out = "";
  for (var i = 0; i < 16; i++) {
    var n = bytes ? bytes[i] : Math.floor(Math.random() * 256);
    out += chars.charAt(n % 36);
  }
  return out;
}

/**
 * The visitor's time zone, as the browser states it, or "" where it cannot
 * say — the one thing about the visitor the audience check sends that the
 * page did not describe, for a link limited to certain countries. Never a
 * position: a time zone is a region of hundreds of kilometres, and it is
 * compared and dropped like the rest. EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function timeZoneNow() {
  try {
    var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof tz === "string" ? tz : "";
  } catch (e) {
    return "";
  }
}

/**
 * Whether the visitor passes what the server left for the page to decide of
 * one group of rules — a RESIDUAL: `{ paths?, locales?, rollout? }`, each
 * present only when the group has such a rule. `{}` is a group the server
 * settled by itself (passed, nothing left); `null` is one it settled against
 * the visitor, which nothing on the page can turn around.
 *
 * [env] is what the page knows: `loc` (a Location), `languages` (see
 * `languagesOf`) and `vid`, the visitor id for the rollout bucket — a string,
 * or a function giving one, called only when a rollout is in the way, so the
 * anonymous id is made up on first need and not before.
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function passesResidual(r, env) {
  if (r == null || typeof r !== "object") return false;
  var e = env || {};
  if (r.paths && !matchesPath(r.paths, e.loc)) return false;
  if (r.locales && !matchesLocale(r.locales, e.languages)) return false;
  if (r.rollout) {
    var percent = Number(r.rollout.percent);
    var vid = typeof e.vid === "function" ? e.vid() : e.vid;
    if (!(rolloutBucket(vid, r.rollout.salt) < percent)) return false;
  }
  return true;
}

/**
 * The audience check's verdict for this page: whether the button shows.
 *
 * TWO SHAPES OF ANSWER, one decision. A backend that knows groups answers
 * `{ show, anyOf: [Residual|null], noneOf: [Residual|null] }`: the button
 * shows when the link is on (`show`), some group of `anyOf` passes (or there
 * are none), and no group of `noneOf` does — see `passesResidual`. An older
 * backend answers `{ show, paths }`, and the page decides exactly as every
 * widget before 1.21 did: on, and on one of the pages. The two are told
 * apart by `anyOf` being an array, so this file can go out before its
 * backend and change nothing until the backend follows.
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function decideAudience(answer, env) {
  if (!answer || !answer.show) return false;
  var e = env || {};
  if (!Array.isArray(answer.anyOf)) {
    return matchesPath(Array.isArray(answer.paths) ? answer.paths : [], e.loc);
  }
  var pass = function (r) {
    return passesResidual(r, e);
  };
  var noneOf = Array.isArray(answer.noneOf) ? answer.noneOf : [];
  if (answer.anyOf.length > 0 && !answer.anyOf.some(pass)) return false;
  return !noneOf.some(pass);
}

/**
 * The GET's answer with a later POST's verdict laid over it: `show`, `anyOf`
 * and `noneOf` from the POST where it gave them, everything else — the
 * look, the launcher, the design system, the pages of an older backend —
 * from the GET. Null when there was no GET answer. The GET answer itself is
 * never written to, so a visitor who signs in after the POST said no is
 * asked about afresh from the link's own answer.
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function mergeAnswer(base, over) {
  if (!base) return null;
  if (!over || typeof over !== "object") return base;
  var out = {};
  for (var k in base) {
    if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = base[k];
  }
  out.show = Boolean(over.show);
  if (Array.isArray(over.anyOf)) out.anyOf = over.anyOf;
  if (Array.isArray(over.noneOf)) out.noneOf = over.noneOf;
  return out;
}

/**
 * Whether an answer leaves pages for the page to decide — so a single-page
 * app that changes screen has to be watched (see `watchRoute`): the pages of
 * an older backend's answer, or a residual with pages on either side.
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function watchesRoute(answer) {
  if (!answer) return false;
  var hasPaths = function (r) {
    return Boolean(r && typeof r === "object" && Array.isArray(r.paths) && r.paths.length > 0);
  };
  if (!Array.isArray(answer.anyOf)) return hasPaths(answer);
  var noneOf = Array.isArray(answer.noneOf) ? answer.noneOf : [];
  return answer.anyOf.some(hasPaths) || noneOf.some(hasPaths);
}

/**
 * How long the audience check waits for the app's `getIdToken()`.
 *
 * A Firebase ID token is cached and refreshed in the background, so this is
 * nearly always instant; on a network that has stalled the refresh, asking
 * without a token after a few seconds beats a button that never decides.
 */
var ID_TOKEN_WAIT_MS = 4000;

/** The longest token this will put in a header — far above any ID token. */
var MAX_ID_TOKEN = 8192;

/**
 * The visitor as this widget keeps them: the four things `identify()` takes,
 * and nothing else of whatever object the app handed over.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE, like `routeOf`.
 *
 * `getIdToken` IS KEPT, NEVER WRITTEN DOWN. It stays a function in this
 * closure: it is not serialised, not put in an attribute, not posted. Only
 * what it returns leaves the page, and only as the `Authorization` header of
 * the audience check (see `idTokenWithin`).
 *
 * ONLY AN OWN PROPERTY COUNTS. A Firebase `User` has a `getIdToken` method on
 * its prototype, and an app that passed one straight to `identify()` — which
 * worked, as a description, before this existed — must not start sending a
 * token for its own Firebase project to Avokaido, which could neither use it
 * nor should hold it. So the function is taken only when the object itself
 * carries it: `identify({ id, email, getIdToken: () => user.getIdToken() })`.
 * It is called on that object, so a method written in place keeps its `this`.
 */
function readUser(value) {
  if (!value || typeof value !== "object") return null;
  var user = { id: value.id, email: value.email, traits: value.traits };
  var own = function (name) {
    return Object.prototype.hasOwnProperty.call(value, name);
  };
  if (own("getIdToken") && typeof value.getIdToken === "function") {
    var fn = value.getIdToken;
    user.getIdToken = function () {
      return fn.call(value);
    };
  }
  // THE APP'S OWN SIGNED WORD FOR WHO THIS IS (see `identityTokenOf`): a
  // token string, or a function that fetches a fresh one. Own properties
  // only, for the reason above.
  if (own("getToken") && typeof value.getToken === "function") {
    var get = value.getToken;
    user.getToken = function () {
      return get.call(value);
    };
  } else if (own("token") && typeof value.token === "string") {
    var token = value.token;
    user.getToken = function () {
      return token;
    };
  }
  return user;
}

/**
 * The visitor token the app signed for whoever is signed in, within [ms], or
 * null. EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 *
 * NOT THE SAME THING AS `getIdToken`. That one is an Avokaido sign-in, for
 * an app whose users sign in through Avokaido, and is used to decide who
 * sees the button. THIS one is signed by the app's own server with the
 * link's identity secret — a short JWT saying "this is my user 42" — and is
 * handed to the chat so it can remember that person's suggestions on any
 * device. Never decoded here or in the chat; only Avokaido's server reads it.
 *
 * LIKE `getIdToken`, KEPT AS A FUNCTION AND NEVER WRITTEN DOWN, and there is
 * no `data-` attribute for it: every script on the page can read one.
 */
function identityTokenOf(user, ms) {
  return idTokenWithin(user && user.getToken, ms);
}

/**
 * What the audience check posts about the visitor: the description, never
 * the token function. EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
/**
 * What the launcher says when some of the person's suggestions moved since
 * they last opened the chat: a count in words, never a bare number.
 */
function newsWords(n) {
  if (!(n > 0)) return "";
  return n === 1 ? "1 update on your suggestions" : n + " updates on your suggestions";
}

/**
 * Whether [v] is a news ticket as the chat hands them over: `nt_` and 32
 * url-safe characters. Anything else is never kept or sent.
 */
function isNewsTicket(v) {
  return typeof v === "string" && /^nt_[A-Za-z0-9_-]{32}$/.test(v);
}

function visitorBody(user) {
  return {
    id: user.id == null ? "" : String(user.id),
    email: user.email || "",
    traits: user.traits || {},
  };
}

/**
 * The ID token [getIdToken] gives within [ms], or null — for no function, a
 * throw, a rejection, a timeout, or anything that is not token-shaped.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 *
 * A HOST APP'S BUG MUST NOT HIDE THE BUTTON FOREVER, for the reason
 * `contextNow` gives: this calls somebody else's code. A failure is reported
 * to the console and the check goes ahead without a token, as the page's
 * description alone — which a link that only shows to signed-in users of the
 * app will then not admit, exactly as before the token existed.
 */
function idTokenWithin(getIdToken, ms) {
  if (typeof getIdToken !== "function") return Promise.resolve(null);
  return new Promise(function (resolve) {
    var done = false;
    var settle = function (token) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(
        typeof token === "string" &&
          token.length > 0 &&
          token.length <= MAX_ID_TOKEN &&
          /^[A-Za-z0-9._-]+$/.test(token)
          ? token
          : null,
      );
    };
    var failed = function (err) {
      if (typeof console !== "undefined" && console.warn) {
        console.warn("[avokaido] getIdToken() failed; checking without it", err);
      }
      settle(null);
    };
    var timer = setTimeout(function () {
      failed(new Error("timed out after " + ms + "ms"));
    }, ms);
    try {
      Promise.resolve(getIdToken()).then(settle, failed);
    } catch (err) {
      failed(err);
    }
  });
}

/**
 * Flattens whatever `context` gave us into one line.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE. It is not part of what this
 * package promises and may change shape in a patch release; `createIdeaWidget`
 * is the API. It is out here rather than inside the closure because it touches
 * no DOM and closes over nothing, which is what lets it be checked at all in a
 * package that deliberately has no jsdom.
 *
 * An object becomes `key: value · key: value`, because the keys are the half
 * that makes a value mean anything — "week" on its own is not a screen, and
 * "view: week" is. Empty and nullish values are dropped rather than written
 * as "note: undefined", which reads to the interview like a screen that has
 * a note nobody wrote.
 */
function flattenContext(value) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value
      .map(flattenContext)
      .filter(function (part) { return part !== ""; })
      .join(" · ");
  }
  if (typeof value === "object") {
    var out = [];
    for (var k in value) {
      if (!Object.prototype.hasOwnProperty.call(value, k)) continue;
      var part = flattenContext(value[k]);
      if (part !== "") out.push(k + ": " + part);
    }
    return out.join(" · ");
  }
  return "";
}

/**
 * WHAT THE BOX MAY RUN IN THIS APP: only what the app itself registered.
 *
 * The chat can offer to do something in the host app ("archive this
 * project"), but never by driving the page: the app declares its actions here
 * — an id, a name, a sentence on what it does, the values it takes, and a
 * `run` function — and the chat only picks one and fills in the values. The
 * visitor confirms in the chat; only then does it ask this script to run it
 * (`avokaido:action`), and the app runs it in its own session, with its own
 * checks. This widget carries no credential and decides nothing about who may
 * do what: that is the app's, inside `run`.
 *
 * THE CAPS ARE THE CHAT'S AS WELL. Whatever passes here is what the chat is
 * told and the model reads, so an action that does not fit is dropped, not
 * cut: a name cut short describes a different action. One warning per
 * reading, not one per action.
 */
var MAX_ACTIONS = 20;
var ACTION_NAME = /^[a-z0-9][a-z0-9-]*$/;
var MAX_ACTION_ID = 40;
var MAX_ACTION_TITLE = 40;
var MAX_ACTION_ABOUT = 200;
var MAX_ACTION_PARAMS = 6;
var MAX_PARAM_NAME = 30;
var MAX_PARAM_ABOUT = 120;
/** The longest `message` this posts back to the chat after a run. */
var MAX_ACTED_MESSAGE = 300;

/** A trimmed string of 1 to [max] characters, or null. */
function textWithin(value, max) {
  if (typeof value !== "string") return null;
  var s = value.trim();
  return s && s.length <= max ? s : null;
}

/** One action as the app gave it, read — or null when it does not fit. */
function readAction(value, fnKey) {
  var key = fnKey || "run";
  if (!value || typeof value !== "object") return null;
  var id = textWithin(value.id, MAX_ACTION_ID);
  var name = textWithin(value.name, MAX_ACTION_TITLE);
  var about = textWithin(value.about, MAX_ACTION_ABOUT);
  if (!id || !ACTION_NAME.test(id) || !name || !about) return null;
  if (typeof value[key] !== "function") return null;
  var raw = value.params == null ? [] : value.params;
  if (!Array.isArray(raw) || raw.length > MAX_ACTION_PARAMS) return null;
  var params = [];
  for (var i = 0; i < raw.length; i++) {
    var p = raw[i];
    if (!p || typeof p !== "object") return null;
    var pName = textWithin(p.name, MAX_PARAM_NAME);
    var pAbout = textWithin(p.about, MAX_PARAM_ABOUT);
    if (!pName || !ACTION_NAME.test(pName) || !pAbout) return null;
    for (var j = 0; j < params.length; j++) {
      if (params[j].name === pName) return null;
    }
    params.push({ name: pName, about: pAbout, required: p.required === true });
  }
  var fn = value[key];
  return {
    id: id,
    name: name,
    about: about,
    params: params,
    // Called on the app's own object, so a method written in place keeps
    // its `this` — as `readUser` does for `getIdToken`.
    run: function (args) {
      return fn.call(value, args);
    },
  };
}

/**
 * The app's actions as this widget keeps them: `{ id, name, about, params,
 * run }`, at most [MAX_ACTIONS], each id once (the first wins). Anything that
 * does not fit the caps is dropped, with one warning.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE, like `readUser`.
 *
 * `run` IS KEPT, NEVER WRITTEN DOWN. Like `getIdToken`, it stays a function
 * in this closure: not serialised, not posted. The chat is told the rest
 * (`describeActions`).
 */
function readActions(list) {
  return readCallables(list, "run", "action(s)", "Letting the box run things in your app");
}

/**
 * WHAT THE BOX MAY LOOK UP IN THIS APP — read-only, and only what the app
 * registered: `{ id, name, about, params, get }`, the same shape and caps as
 * an action, with `get(args)` returning (a promise of) something JSON can
 * write. "Why does this say Not connected yet?" is answered from the
 * record's real state this way — fetched by the app's own code, with its own
 * checks — rather than guessed from the words on screen. See `runFact`.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE, like `readActions`.
 */
function readFacts(list) {
  return readCallables(list, "get", "fact(s)", "Letting the box look things up");
}

function readCallables(list, fnKey, what, readme) {
  if (list == null) return [];
  var out = [];
  var dropped = 0;
  if (!Array.isArray(list)) {
    dropped = 1;
  } else {
    for (var i = 0; i < list.length; i++) {
      var action = readAction(list[i], fnKey);
      var taken = false;
      for (var j = 0; action && j < out.length; j++) {
        if (out[j].id === action.id) taken = true;
      }
      if (action && !taken && out.length < MAX_ACTIONS) out.push(action);
      else dropped++;
    }
  }
  if (dropped && typeof console !== "undefined" && console.warn) {
    console.warn(
      "[avokaido] " + dropped + " " + what + " did not fit and were left out — " +
        "see \"" + readme + "\" in the README",
    );
  }
  return out;
}

/**
 * The actions as the chat is told them, on every open: everything but `run`.
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function describeActions(actions) {
  return actions.map(function (a) {
    return {
      id: a.id,
      name: a.name,
      about: a.about,
      params: a.params.map(function (p) {
        return { name: p.name, about: p.about, required: p.required };
      }),
    };
  });
}

/**
 * Runs the action the chat asked for, once the visitor pressed "Do it" there,
 * and settles to what is posted back — `{ ok, message }`, never a rejection —
 * with the `args` it handed over, for the page's `avokaido:action` event.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 *
 * ONLY THE DECLARED VALUES REACH `run`: a fresh object with the action's own
 * params, each a string, and nothing else the message carried. A required
 * one missing is refused here rather than left to the app to notice.
 *
 * A HOST APP'S BUG IS AN ANSWER, NOT A HANG. A throw or a rejection becomes
 * `ok: false` with its message, so the chat can say it did not happen;
 * nothing at all (`undefined`) reads as done.
 */
function runAction(actions, actionId, rawArgs, keepValue) {
  var cut = function (s) {
    return String(s).slice(0, MAX_ACTED_MESSAGE);
  };
  var action = null;
  for (var i = 0; i < actions.length; i++) {
    if (actions[i].id === actionId) action = actions[i];
  }
  var args = {};
  var settled = function (ok, message) {
    return { ok: ok, message: cut(message), args: args };
  };
  if (!action) return Promise.resolve(settled(false, "No such action"));
  var given = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  for (var j = 0; j < action.params.length; j++) {
    var p = action.params[j];
    var v = Object.prototype.hasOwnProperty.call(given, p.name) ? given[p.name] : null;
    if (typeof v === "number" || typeof v === "boolean") v = String(v);
    if (typeof v === "string" && v !== "") args[p.name] = v;
    else if (p.required) {
      return Promise.resolve(settled(false, "Missing " + p.name));
    }
  }
  var failed = function (err) {
    var why = err && typeof err.message === "string" ? err.message
      : typeof err === "string" ? err : "";
    return settled(false, why);
  };
  try {
    return Promise.resolve(action.run(args)).then(function (result) {
      if (keepValue) {
        var got = settled(true, "");
        got.value = result;
        return got;
      }
      if (result == null) return settled(true, "");
      if (typeof result !== "object") return settled(result !== false, "");
      return settled(
        result.ok !== false,
        typeof result.message === "string" ? result.message : "",
      );
    }).catch(failed);
  } catch (err) {
    return Promise.resolve(failed(err));
  }
}

/** The longest answer a fact may give, as JSON. */
var MAX_FACT_DATA = 4000;

/**
 * Looks up one of the app's facts for the chat, and settles to `{ ok,
 * message, data }` — never a rejection. Only the declared values reach
 * `get`, as for an action. `data` is what `get` returned, written as JSON,
 * with emails and phone numbers replaced, and cut at [MAX_FACT_DATA]: it
 * goes to the model with the question and is not kept.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function runFact(facts, factId, rawArgs) {
  return runAction(facts, factId, rawArgs, true).then(function (r) {
    if (!r.ok) return { ok: false, message: r.message === "No such action" ? "No such fact" : r.message, data: null };
    var text;
    try {
      text = JSON.stringify(r.value === undefined ? null : r.value);
    } catch (e) {
      return { ok: false, message: "It could not be written down", data: null };
    }
    text = scrubText(text);
    if (text.length > MAX_FACT_DATA) text = text.slice(0, MAX_FACT_DATA - 6) + " …cut";
    return { ok: true, message: "", data: text };
  });
}

/** How often the page asks whether the new build is served yet. */
var RELOAD_EVERY_MS = 1000;
/** The longest it waits for the new build before it reloads anyway. */
var RELOAD_WITHIN_MS = 15000;

/**
 * "SEE IT NOW", PRESSED: reloads the page once the site serves the build the
 * chat just watched go live.
 *
 * A build is live before every edge serves it, and a reload a moment too
 * early draws the old site again — which is how people ended up clearing
 * their cache. So the page asks its own address, with `HEAD` and past every
 * cache, which build it is served (the `X-Avo-Build` header the Avokaido
 * router sets), once a second, and reloads when that is `buildId`. It never
 * waits longer than [RELOAD_WITHIN_MS]: a header that does not arrive, or
 * names another build all the while, still ends in the reload asked for.
 * Without a `buildId` there is nothing to wait for, and a request that fails
 * says nothing more by being asked again; both reload at once.
 *
 * The app gets the first word, as for `avokaido:navigate`: `announce` is a
 * cancelable `avokaido:reload` on the page, and one cancelled ends there —
 * the app reloads itself, or shows the new build its own way. Otherwise the
 * chat is told (`avokaido:reloading`), and a second press while it waits
 * changes nothing.
 *
 * `deps`: `announce(detail)` → false when cancelled; `tell(message)` to the
 * chat; `served()` → a promise of the `X-Avo-Build` served now, or null;
 * `reload()`; `setTimeout` / `clearTimeout`. Returns `take(data)` for each
 * `avokaido:reload` from the chat, and `take.cancel()` for teardown.
 *
 * EXPORTED FOR ITS TESTS AND FOR NOTHING ELSE.
 */
function makeReloader(deps) {
  var waiting = false;
  var done = false;
  var poll = null;
  var deadline = null;

  function stop() {
    done = true;
    if (poll) deps.clearTimeout(poll);
    if (deadline) deps.clearTimeout(deadline);
    poll = deadline = null;
  }

  function finish() {
    if (done) return;
    stop();
    deps.reload();
  }

  function ask(buildId) {
    poll = null;
    var answer;
    try {
      answer = Promise.resolve(deps.served());
    } catch (e) {
      answer = Promise.reject(e);
    }
    answer.then(
      function (served) {
        if (done) return;
        if (served === buildId) return finish();
        poll = deps.setTimeout(function () {
          ask(buildId);
        }, RELOAD_EVERY_MS);
      },
      function () {
        finish();
      },
    );
  }

  function take(data) {
    if (waiting) return;
    var buildId = data && typeof data.buildId === "string" ? data.buildId : "";
    if (!deps.announce({ buildId: buildId || null })) return;
    waiting = true;
    deps.tell({ type: "avokaido:reloading" });
    if (!buildId) return finish();
    deadline = deps.setTimeout(finish, RELOAD_WITHIN_MS);
    ask(buildId);
  }

  take.cancel = stop;
  return take;
}

function createIdeaWidget(options) {
  var opts = options || {};

  var key = String(opts.key == null ? "" : opts.key).trim();
  if (!key) {
    // Thrown rather than logged: a programmatic caller has a stack to look at,
    // where the symptom otherwise is "nothing happened" on a page they have
    // just edited.
    throw new Error("[avokaido] createIdeaWidget needs a `key`");
  }

  var origin = String(opts.origin || DEFAULT_ORIGIN).replace(/\/+$/, "");
  var label = opts.label || "Suggest a change";
  var launcher = String(opts.launcher || "floating").toLowerCase();
  if (LAUNCHERS.indexOf(launcher) < 0) launcher = "floating";
  // No more pill (AVO-886): the words "Suggest a change" are never drawn in
  // place of the avocado. An embed that asks for the pill, or says nothing,
  // gets the round mark; `"none"` still means no button at all.
  if (launcher === "floating") launcher = "icon";
  /**
   * THE BUTTON: THE PILL, OR THE ROUND MARK. The code says which
   * (`launcher`); the team can choose the other one in Settings → Design
   * system, which the audience check hands over as `launcher`
   * ([teamLauncher]); and each person can switch for themselves in the box's
   * More menu (`avokaido:launcher` from the chat), remembered in this
   * browser ([LAUNCHER_KEY]) — the same order as the look.
   *
   * NEVER OVER `"none"`. An app that put "Suggest a change" in its own menu
   * has no corner for a button, and neither a team setting nor a person can
   * give it one.
   */
  var LAUNCHER_KEY = "avokaido.ideas.launcher";

  /** Set just before a button under an answer sends the page somewhere
   *  (`navigateFor`), so the box opens again on the page it lands on. A time,
   *  and nothing about anybody; read once and removed. */
  var REOPEN_KEY = "avokaido.ideas.reopen";
  /** `"icon"` or `"floating"` when the team chose one, else null. */
  var teamLauncher = null;
  // THE CHAT'S INTRO (intro.js): on unless the link's answer says
  // `intro: false`. `introState` is null until it has been decided for this
  // page view, then "running", "done" or "skipped".
  var introOn = true;
  var introState = null;
  var introRun = null;
  var teardownIntro = false;
  /** This person's own choice, `"icon"` or `"floating"`, or null for none. */
  var personalLauncher = rememberedLauncher();

  /** The button drawn now: `"floating"`, `"icon"` or `"none"`. */
  function shape() {
    if (launcher === "none") return "none";
    return personalLauncher || teamLauncher || launcher;
  }

  /** The person's remembered button, or null. Storage can refuse: then none. */
  function rememberedLauncher() {
    try {
      var saved = localStorage.getItem(LAUNCHER_KEY);
      // A pill chosen here before AVO-886 is ignored: the person's own choice
      // can only be the round avocado now.
      return saved === "icon" ? saved : null;
    } catch (e) {
      return null;
    }
  }
  // Validated once, here, because it becomes a CSS class on the dock as well
  // as on the launcher: an unrecognised value used to give the launcher a class
  // that matched nothing and left it in the corner by accident, which would now
  // leave the whole conversation unpositioned.
  var corner = String(opts.position || "").toLowerCase();
  if (CORNERS.indexOf(corner) < 0) corner = "bottom-right";

  /**
   * WHEN THE CHAT IS BUILT: ahead of the click, so it opens in a blink.
   *
   * The chat is a whole web app, and building it on the click is several
   * seconds of a white box in front of somebody who asked for help. So it is
   * built ahead and kept, out of sight — `intent`, the default, does that
   * when somebody points at the launcher (or focuses or touches it), or once
   * the page has been idle a few seconds; `eager` as soon as the launcher may
   * show, for an app's own dashboard; `off` only on the click, as before. A
   * frame built ahead holds no connection until it is opened.
   */
  var preload = String(opts.preload || "intent").toLowerCase();
  if (PRELOADS.indexOf(preload) < 0) preload = "intent";

  /**
   * THE LOOK: THE SITE'S, OR AVO'S. The launcher, the dock and the chat
   * inside it take the host page's primary colour, text, background, fonts,
   * size and corners when they can be read — see `src/theme.js` — and Avo's
   * when they cannot.
   *
   * THE APP'S OWN THEME WINS when it is given (`theme`, `data-theme`): it is
   * what the app was written to look like, where one screen of the page is
   * only what it happens to show. `"avo"` switches the reading off.
   *
   * THE TEAM'S DESIGN SYSTEM SITS BETWEEN THEM: the one saved in Settings →
   * Design system for the link's app (or all apps'), which the audience check
   * hands over as `theme` ([teamTheme]). It outranks the page — fonts and
   * corners too, which a canvas app's pixels never give — and the app's own
   * `theme` outranks it, value by value.
   *
   * AND THE TEAM'S CHOICE WINS OVER ALL THREE: a link set to Avokaido's look
   * in the console (`look: "avo"` from the server, see the audience check) is
   * Avo default whatever the page, the code or the design system says.
   *
   * AND EACH PERSON'S OWN CHOICE WINS FOR THEM: the box's More menu says
   * "Use Avokaido's colours" or "Use this site's colours" (`avokaido:look`
   * from the chat), remembered in this browser ([LOOK_KEY]) and nobody
   * else's. It changes the launcher and the box, never the page.
   *
   * READ AT MOUNT AND AGAIN ON EVERY OPEN, never once and kept. The launcher
   * needs colours when it is drawn, which on a single-page app can be before
   * its buttons or its web fonts exist; by the time somebody opens the box
   * they do. `themeNow` is the last read, `{ vars, matched, from, src,
   * waiting }`.
   *
   * AND AGAIN, SOON, WHILE A CANVAS APP HAS NOT DRAWN YET (`waiting`): after
   * half a second, then one, two, four and eight — never more than those five
   * — and, in a tab nobody is looking at, which the browser does not draw,
   * once it is looked at. Otherwise the launcher on a Flutter app wears Avo's
   * green until somebody first opens the box.
   */
  var codeChoice = themeOption(opts.theme);
  /** `"avo"` when the team set the link to Avokaido's look, else null. */
  var teamLook = null;
  /** The team's design system for this link's app, cleaned, or null. */
  var teamTheme = null;
  /** The last look reported to `POST /look`, so a page view sends it once. */
  var reportedLook = "";
  /**
   * Whether the audience check has answered with the button shown. Until it
   * has, the team's design system may still be on its way, and a look read
   * off the page meanwhile is not yet the look the box wears.
   */
  var audienceShown = false;
  var LOOK_KEY = "avokaido.ideas.look";
  /** This person's own choice, `"avo"` or `"site"`, or null for none. */
  var personalLook = rememberedLook();
  /**
   * The site's brand as last read off one of its screens — `{ primary,
   * background, text }` — kept in this site's storage ([BRAND_KEY]) so a
   * quieter screen, or a refresh before a canvas app has drawn, keeps the
   * site's look rather than falling back to Avo's (see `matchTheme`). Three
   * colours, nothing else of the page.
   */
  var BRAND_KEY = "avokaido.ideas.brand";
  var brand = rememberedBrand();
  /**
   * An anonymous visitor id, sixteen characters this browser made up the
   * first time a link shown to a percentage of visitors needed one, kept in
   * this site's storage ([VID_KEY]) so the same browser lands in the same
   * bucket on every visit. NEVER SENT ANYWHERE: not to Avokaido, not to the
   * chat's frame, not in a URL. The bucket is worked out here, from this id
   * and a salt the server hands over — see `visitorId` and `rolloutBucket`.
   */
  var VID_KEY = "avokaido.ideas.vid";
  var themeNow = null;
  var THEME_RETRIES = [500, 1000, 2000, 4000, 8000];
  var themeRetries = 0;
  var themeRetryTimer = null;
  var themeOnVisible = null;

  /**
   * The two origins the chat loads from, connected to before it is asked
   * for: ours, and the one Flutter's renderer comes from. A hint to the
   * browser, nothing more — no request is made, and nothing is sent.
   */
  var hints = [];
  [
    { href: origin },
    { href: "https://www.gstatic.com" },
    { href: "https://www.gstatic.com", crossorigin: true },
  ].forEach(function (h) {
    try {
      var link = document.createElement("link");
      link.rel = "preconnect";
      link.href = h.href;
      if (h.crossorigin) link.crossOrigin = "anonymous";
      document.head.appendChild(link);
      hints.push(link);
    } catch (e) {
      /* A page without a head is not a reason not to work. */
    }
  });

  /**
   * Where the person is, as this page is willing to say.
   *
   * CALLED AT OPEN, NEVER AT CREATE, and that is the whole reason it is a
   * function rather than a value. `createIdeaWidget` runs once when the app
   * boots; by the time somebody presses the launcher they are four screens
   * away, and a context captured at boot would describe a screen nobody has
   * been looking at for twenty minutes. A frame kept warm across opens is
   * told again on every open (`whereNow`, posted by `show`), so a suggestion
   * files the screen it was made on — the only case not covered is navigating
   * while the box is already open, which the dock deliberately allows
   * because it covers nothing.
   *
   * A HOST APP'S BUG MUST NOT STOP THE BOX OPENING. This calls into somebody
   * else's code, on a page we do not control, at the moment a person is asking
   * for help — so a throw here is swallowed and the widget opens with no
   * context, which is exactly what every widget did before this existed.
   */
  function contextNow() {
    var raw = opts.context;
    try {
      if (typeof raw === "function") raw = raw();
    } catch (err) {
      // Reported, not thrown: the integrator wants to know, and the person
      // pressing the button does not.
      if (typeof console !== "undefined" && console.warn) {
        console.warn("[avokaido] context() threw; opening without it", err);
      }
      return "";
    }
    return flattenContext(raw).replace(/\s+/g, " ").trim().slice(0, MAX_CONTEXT);
  }

  /**
   * The URL for one open.
   *
   * WHERE THE SUGGESTION CAME FROM, passed in because the page cannot find out.
   * A cross-origin frame may not read its parent's location, and one link is
   * deliberately shared by a customer's staging and production — so without
   * this the two arrive indistinguishable in one list, and the first test
   * somebody runs on staging looks exactly like a real request.
   *
   * THE ORIGIN AND THE ROUTE, AND NEVER THE QUERY. The origin says which
   * application; the route says which screen of it, which is the first thing
   * anybody implementing a suggestion has to work out and the thing a
   * screenshot cannot be searched for. What is deliberately left behind is the
   * query string, because that is where the strings live that can name a
   * candidate or a company — and dropping it HERE rather than at the far end
   * means it never leaves this page at all.
   *
   * `context` sits beside it and is the opposite bargain: prose the host app
   * writes itself, empty until somebody opts in, and richer than a path when
   * they do. `route: false` turns the automatic half off for a page whose own
   * segments are the sensitive part.
   */
  function frameUrlNow(parked) {
    var url =
      origin +
      "/idea/" +
      encodeURIComponent(key) +
      "?embed=1&from=" +
      encodeURIComponent(location.origin);
    if (opts.route !== false) {
      var route = routeOf(location);
      if (route) url += "&route=" + encodeURIComponent(route);
    }
    var at = contextNow();
    if (at) url += "&at=" + encodeURIComponent(at);
    // Built ahead of the click: the page holds no connection and takes no
    // focus until it is opened.
    if (parked) url += "&parked=1";
    return url;
  }

  /** Where the person is now, for a frame that was built earlier. */
  function whereNow() {
    var where = {};
    if (opts.route !== false) where.route = routeOf(location);
    var at = contextNow();
    if (at) where.at = at;
    return where;
  }

  /**
   * WHO SEES THE BUTTON, decided before it is drawn.
   *
   * A link's admin can limit the launcher to signed-in visitors, to certain
   * addresses, to visitors with certain traits, to certain countries, to
   * certain languages, to a percentage of visitors, and to certain pages —
   * in groups, any of which admits, and groups that exclude. People and
   * countries are decided by Avokaido, so a customer's list of people is
   * never published in their page source; pages, languages and the
   * percentage are decided here, from what the server leaves of each group
   * — see `decideAudience`.
   *
   * VISIBILITY, NOT ACCESS CONTROL. The page describes its own visitor, so
   * anybody who can edit it can describe themselves however they like. This
   * is for putting the button in front of the right people, and it says so
   * everywhere it is configured.
   *
   * HIDDEN UNTIL ANSWERED, and hidden if the answer never comes. A launcher
   * that flashes in front of somebody it was meant to be hidden from is the
   * bug this exists to prevent, and if Avokaido cannot be reached the
   * interview it opens could not load either.
   */
  var user = readUser(opts.user);
  /** What the app lets the box run, as `readActions` kept it. */
  var actions = readActions(opts.actions);
  /** What the app lets the box look up, as `readFacts` kept it. */
  var facts = readFacts(opts.facts);
  /** Whether the box may read this page and do steps on it (`src/page.js`). */
  var pageAgent = opts.pageAgent !== false;
  /** The page's reader and hands, made on the first read. */
  var hands = null;
  /** Whether the box may keep a problem log during a test (`src/watch.js`). */
  var debug = pageAgent && opts.debug !== false;
  /** The problem log, made when the first test starts. */
  var problemLog = null;
  /** A step that sent this page somewhere: told to the chat on the next open. */
  var resumedStep = null;
  /**
   * The link's answer to the GET, as it came — `{ show, paths, visitor, ask,
   * anyOf?, noneOf? }` — and the latest POST's verdict laid over it when the
   * check asked about the visitor ([asked]; see `checkVisitor`). Null until
   * the link has answered, and for a link that is off.
   */
  var answer = null;
  var asked = null;
  var passes = false; // the verdict of `decideAudience` for this page
  var decided = false;
  var waiting = []; // open() calls made before the answer
  var checkSeq = 0;
  var destroyed = false;
  var watching = false; // whether `watchRoute` runs

  function allowed() {
    return decided && passes;
  }

  function hasUser() {
    return Boolean(
      user &&
        ((user.id != null && user.id !== "") || user.email || user.getIdToken),
    );
  }

  /**
   * Who the rollout bucket is dealt to: the app's `id` for the visitor, else
   * their `email`, so somebody signed in on two browsers sees the same thing
   * on both; else an anonymous id this browser keeps ([VID_KEY]); else, where
   * storage throws (a private window that refuses it), one made up for this
   * page load. Never sent — see the key's comment.
   */
  var pageVid = null;
  function visitorId() {
    if (user && user.id != null && String(user.id) !== "") return String(user.id);
    if (user && user.email) return String(user.email);
    try {
      var saved = localStorage.getItem(VID_KEY);
      if (typeof saved === "string" && saved.length > 0) return saved;
      var made = anonymousId();
      localStorage.setItem(VID_KEY, made);
      return made;
    } catch (e) {
      if (!pageVid) pageVid = anonymousId();
      return pageVid;
    }
  }

  var announced = null; // the last visibility told to the page

  function settle() {
    var now = mergeAnswer(answer, asked);
    passes = now
      ? decideAudience(now, {
          loc: location,
          languages: languagesOf(navigator),
          vid: visitorId,
        })
      : false;
    // Pages are decided here, so a single-page app that changes screen is
    // watched — from the first answer that leaves pages to decide, which a
    // POST can be the first to do (a group of "signed in, on /app/*" is
    // settled against nobody until somebody is named).
    if (!watching && watchesRoute(now)) watchRoute();
    // TOLD TO THE PAGE, so a host app that draws its own menu item for this
    // (`launcher: "none"`) can hide it exactly when our button would be
    // hidden — otherwise it would offer a button that does nothing. Fired on
    // every change and once when first decided, never before.
    if (decided && announced !== allowed()) {
      announced = allowed();
      document.dispatchEvent(
        new CustomEvent("avokaido:visibility", {
          detail: { shown: announced },
        }),
      );
    }
    var launcherEl = root && root.querySelector(".launcher");
    if (launcherEl) {
      // ABOUT TO BE SEEN FOR THE FIRST TIME: the page is read again, since
      // the audience check took a round trip and a single-page app has
      // usually drawn its buttons by now. Hidden until this line, so the
      // colours change where nobody can see them.
      if (launcherEl.hidden && allowed()) readTheme();
      launcherEl.hidden = !allowed();
    }
    if (allowed()) armPreload();
    if (decided) maybeIntro();
    if (!decided) return;
    var queued = waiting;
    waiting = [];
    for (var i = 0; i < queued.length; i++) queued[i]();
  }

  /** Tells the page how the intro went — see intro.js for the three states. */
  function tellIntro(detail) {
    try {
      window.dispatchEvent(new CustomEvent("avokaido:intro", { detail: detail }));
    } catch (e) {
      /* A page without CustomEvent has no tour waiting on this either. */
    }
  }

  /** The page's get-started tour, when one has registered (onboarding module). */
  function pageTour() {
    var a = window.avokaido;
    return a && a.tour && typeof a.tour.start === "function" ? a.tour : null;
  }

  /**
   * THE CHAT'S INTRO, once per page view, when the button is first shown.
   * Not at all with `launcher: "none"` (nothing to point at), when the team
   * turned it off, or when this browser or person has seen it — and the page
   * is told so at once ("skipped"), so a tour waiting on it starts.
   *
   * A TOUR TO OFFER is looked for now and for up to a second more: an app's
   * onboarding mounts with the page, often after this deferred script.
   */
  var INTRO_TOUR_WAIT_MS = 1000;
  var INTRO_MODAL_POLL_MS = 800;

  /** Whether the page has a modal dialog of its own open — not ours, which
   *  lives in our shadow root and is not found from the document. */
  function pageModalOpen() {
    try {
      var found = document.querySelectorAll('[role="dialog"][aria-modal="true"], dialog[open]');
      for (var i = 0; i < found.length; i++) {
        var r = found[i].getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return true;
      }
    } catch (e) {
      /* An odd document: nothing found is nothing in the way. */
    }
    return false;
  }
  function maybeIntro(force) {
    if (introState !== null && !force) return;
    var launcherEl = root && root.querySelector(".launcher");
    if (!force && (!allowed() || !launcherEl)) {
      if (!decided) return;
      if (launcher === "none") {
        // No button of ours to point at: the page's own menu item is it.
        introState = "skipped";
        tellIntro({ state: "skipped" });
      } else if (!allowed()) {
        // Hidden for this person: `avokaido:visibility` already told a
        // waiting tour. Decided again if the button is shown later.
      }
      return;
    }
    if (!launcherEl) return;
    var who = user && user.id ? String(user.id) : null;
    if (!force && (!introOn || introSeen(localStorage, who))) {
      introState = "skipped";
      tellIntro({ state: "skipped" });
      return;
    }
    if (introRun) introRun.stop();
    if (!teardownIntro) {
      teardownIntro = true;
      teardown.push(function () {
        if (introRun) introRun.stop();
        introRun = null;
      });
    }
    introState = "running";
    tellIntro({ state: "start" });
    var begin = function () {
      if (destroyed || introState !== "running") return;
      var tour = pageTour();
      // SEEN ONCE IT IS ON SCREEN, not once it is finished: an app that takes
      // the widget down on some pages, or a reload, ends it with no answer,
      // and it would be back on the next page, every time.
      markIntroSeen(localStorage, who);
      introRun = runIntro({
        root: root,
        launcher: launcherEl,
        lang: introLang(document.documentElement.lang, navigator.languages || [navigator.language]),
        hasTour: Boolean(tour),
        mark:
          '<svg viewBox="' + MARK_VIEWBOX + '" aria-hidden="true">' + MARK_SHAPES + "</svg>",
        onEnd: function (how) {
          introRun = null;
          introState = "done";
          var t = how.tour ? pageTour() : null;
          tellIntro({ state: "done", tour: Boolean(t) });
          if (t) t.start();
        },
      });
    };
    // NEVER ON TOP OF THE PAGE'S OWN MODAL: an app built before the tour
    // waited for this (an older onboarding module) opens its tour by itself,
    // and any app may have a dialog up. The intro waits until none is open.
    var whenClear = function () {
      if (destroyed || introState !== "running") return;
      if (!pageModalOpen()) return begin();
      setTimeout(whenClear, INTRO_MODAL_POLL_MS);
    };
    if (pageTour()) return whenClear();
    var waited = false;
    var go = function () {
      if (waited) return;
      waited = true;
      window.removeEventListener("avokaido:tour-ready", go);
      whenClear();
    };
    window.addEventListener("avokaido:tour-ready", go);
    setTimeout(go, INTRO_TOUR_WAIT_MS);
  }

  function audienceUrl() {
    return origin + "/api/idea/audience/" + encodeURIComponent(key);
  }

  /**
   * Asks the server-decided half again — at boot, and on every identify().
   *
   * WHEN THE LINK SAID TO ASK. A backend that knows groups says so with
   * `ask`, and is asked even about nobody: a link limited to a country is
   * decided from the time zone, which only the page can state. An older
   * backend says `visitor`, and is asked only when somebody is named, since
   * every rule of its that needs asking is about a person. The verdict is
   * laid over the GET's answer ([asked]); a check that fails lays `show:
   * false` over it, so the button stays hidden, as it always has.
   *
   * WITH THE APP'S ID TOKEN when it gave a `getIdToken`: asked for afresh on
   * every check, so a token the app refreshed is the one sent, and sent as
   * `Authorization: Bearer` — a header, never the body or a URL. Still
   * `credentials: "omit"`: the token is the only credential, and this
   * request carries no cookie of anybody's.
   */
  function checkVisitor() {
    if (destroyed) return;
    var seq = ++checkSeq;
    var done = function (over) {
      if (seq !== checkSeq) return; // a later identify() has the floor
      asked = over;
      decided = true;
      settle();
    };
    if (!answer) return done(null);
    var groups = Array.isArray(answer.anyOf);
    if (groups ? !answer.ask : !answer.visitor) return done(null);
    // An older backend, no visitor named, and every people rule needs one:
    // no need to ask.
    if (!groups && !hasUser()) return done({ show: false });
    var asking = hasUser() ? user : null;
    idTokenWithin(asking ? asking.getIdToken : null, ID_TOKEN_WAIT_MS)
      .then(function (token) {
        if (seq !== checkSeq) return null; // superseded while the app answered
        var headers = { "Content-Type": "application/json" };
        if (token) headers.Authorization = "Bearer " + token;
        return fetch(audienceUrl(), {
          method: "POST",
          credentials: "omit",
          headers: headers,
          body: JSON.stringify({
            visitor: asking ? visitorBody(asking) : null,
            tz: timeZoneNow(),
          }),
        }).then(function (r) { return r.ok ? r.json() : { show: false }; });
      })
      .then(function (body) {
        done(body && typeof body === "object" ? body : { show: false });
      })
      .catch(function () { done({ show: false }); });
  }

  fetch(audienceUrl(), { credentials: "omit" })
    .then(function (r) {
      // A 404 is a backend older than this file, not a refusal: the route
      // answers 200 for every key it knows about and every key it does not.
      // Shown as every widget before 1.5 did, so this build can never go out
      // ahead of its backend and take the button off every customer's page.
      if (r.status === 404) return { show: true, paths: [], visitor: false };
      return r.ok ? r.json() : { show: false };
    })
    .then(function (body) {
      if (!body || typeof body !== "object") body = { show: false };
      var groups = Array.isArray(body.anyOf);
      // A link that is off, or on an origin it does not allow, is final — an
      // answer with groups that says so but asks to be told about the
      // visitor is asked, since the POST may answer otherwise.
      if (!body.show && !(groups && body.ask)) {
        answer = null;
        asked = null;
        decided = true;
        settle();
        return;
      }
      answer = {
        show: Boolean(body.show),
        paths: Array.isArray(body.paths) ? body.paths : [],
        visitor: Boolean(body.visitor),
        ask: Boolean(body.ask),
      };
      if (groups) {
        answer.anyOf = body.anyOf;
        answer.noneOf = Array.isArray(body.noneOf) ? body.noneOf : [];
      }
      // THE TEAM'S BUTTON, chosen in Settings: here, before the button is
      // first shown (`settle`), so it is first seen as the team chose it.
      // THE CHAT'S INTRO, as the team set it (Chat options → Intro). Read
      // here, before the button is first shown, so an intro that is off is
      // never started and then taken back. Missing means on.
      introOn = body.intro !== false;
      var teamShape =
        body.launcher === "icon" || body.launcher === "floating" ? body.launcher : null;
      // A team that chose the pill before AVO-886 gets the avocado too.
      if (teamShape === "floating") teamShape = "icon";
      if (teamShape !== teamLauncher) {
        teamLauncher = teamShape;
        drawLauncher();
      }
      // THE TEAM'S LOOK: `"avo"` when the link is set to Avokaido's look in
      // the console, which wins over the page and over the app's own `theme`
      // — it is how a team that does not like what was read goes back,
      // without a release of its app. Anything else, a missing field
      // included, leaves the look as it is. Here, before the button is first
      // shown (`settle`), so it is never seen in the site's colours first.
      // THE TEAM'S DESIGN SYSTEM, the same way and at the same moment: what
      // Settings → Design system holds for this link's app, so the launcher
      // is first drawn in it rather than in what one screen happens to show.
      var lookChanged = false;
      if (body.look === "avo" && teamLook !== "avo") {
        teamLook = "avo";
        lookChanged = true;
      }
      var system = systemTheme(body.theme);
      if (system && JSON.stringify(system) !== JSON.stringify(teamTheme)) {
        teamTheme = system;
        lookChanged = true;
      }
      if (lookChanged && host) readTheme();
      // Now the look the box wears is known: report it if the page gave it.
      audienceShown = true;
      if (themeNow && themeNow.brand) reportLook(themeNow.brand);
      checkVisitor();
      checkNews();
    })
    .catch(function () {
      decided = true;
      settle();
    });

  /**
   * Re-decides the page half when a single-page app changes screen.
   *
   * A light poll alongside the events rather than patching `history`, because
   * wrapping another application's `pushState` is the kind of reach into the
   * host page this widget is written never to make. Only runs for a link with
   * page rules.
   *
   * THE NAVIGATION API FIRST, where the browser has one. `pushState` fires no
   * event of its own, so on the poll alone the launcher stayed up to half a
   * second on the next screen — long enough to be seen on a loading screen
   * the app hands off from, which is the page it was ruled off. The browser's
   * `currententrychange` fires during `pushState` and `replaceState`, after
   * `location` has moved, and listening to it patches nothing. The poll stays
   * for the browsers without it.
   */
  function watchRoute() {
    if (destroyed || watching) return;
    watching = true;
    var last = routeOf(location);
    var tick = function () {
      var now = routeOf(location);
      if (now === last) return;
      last = now;
      settle();
    };
    var timer = setInterval(tick, 500);
    var nav = window.navigation;
    var hasNav = Boolean(nav && typeof nav.addEventListener === "function");
    window.addEventListener("popstate", tick);
    window.addEventListener("hashchange", tick);
    if (hasNav) nav.addEventListener("currententrychange", tick);
    teardown.push(function () {
      clearInterval(timer);
      window.removeEventListener("popstate", tick);
      window.removeEventListener("hashchange", tick);
      if (hasNav) nav.removeEventListener("currententrychange", tick);
    });
  }

  /** Everything this instance attached to the page, for destroy(). */
  var teardown = [];
  var host = null; // the element holding the shadow root
  var root = null;
  var overlay = null;
  var frame = null;
  var scrim = null; // only while the page shows a preview — see `widen`
  var lastFocus = null;

  // A frame may exist without being shown: built ahead (`warm`) or put away
  // (`close` parks it). `shown` is the dock being on screen.
  var shown = false;
  var frameReady = false; // the page inside said avokaido:ready
  var paintedAt = 0; // when the page inside said avokaido:painted
  var openedAt = 0; // when the current show began
  var openReported = false; // openMs has been told for this show
  var readyTimer = null;

  function mount() {
    if (host) return;
    host = document.createElement("div");
    // A name somebody grepping their own DOM can recognise.
    host.setAttribute("data-avokaido", "ideas");
    // The host element itself is positioned; everything inside is shadow.
    host.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;z-index:2147483000";
    root = host.attachShadow({ mode: "open" });
    root.appendChild(styles());
    document.body.appendChild(host);
    // Already pinched in when it first appears (AVO-912).
    followVisualViewport();
  }

  /**
   * Reads the page's look again and puts it on the widget — see `themeNow`.
   *
   * ON THE HOST ELEMENT, AS CUSTOM PROPERTIES, one `setProperty` each. They
   * inherit into the shadow root (`all: initial` resets every property but
   * custom ones), the stylesheet reads them with Avo's values as fallbacks,
   * and a value read off somebody's page is never pasted into a stylesheet
   * where a stray brace could end the rule it is in.
   *
   * `matchTheme` never throws and answers Avo default when the page cannot
   * be read; the try here is for the writing, which is the same promise.
   */
  /**
   * The theme option a read uses: this person's choice, then the team's,
   * then the app's code. "This site's colours" undoes an `"avo"` from the
   * team or the code for this person only, and keeps any colours the code
   * gives — it is the page matched, not the page ignored.
   */
  function themeChoice() {
    var code = codeChoice === "avo" ? null : codeChoice;
    if (personalLook === "avo") return "avo";
    if (personalLook === "site") return withSystem(code, teamTheme);
    if (teamLook === "avo") return "avo";
    return withSystem(codeChoice, teamTheme);
  }

  /** The person's remembered look, or null. Storage can refuse: then none. */
  function rememberedLook() {
    try {
      var saved = localStorage.getItem(LOOK_KEY);
      return saved === "avo" || saved === "site" ? saved : null;
    } catch (e) {
      return null;
    }
  }

  /**
   * `avokaido:look` from the chat: this person wants Avokaido's colours or
   * the site's. Kept for their next visit, put on the launcher and the box
   * now, and told back to the chat, which draws with what it is told.
   */
  function setLook(look) {
    if (look !== "avo" && look !== "site") return;
    personalLook = look;
    try {
      localStorage.setItem(LOOK_KEY, look);
    } catch (e) {
      /* Private mode, a full quota: it holds for this visit only. */
    }
    readTheme();
    tellTheme();
  }

  /**
   * `avokaido:launcher` from the chat: this person wants the round mark
   * (`"icon"`) or the labelled pill (`"floating"`). Kept for their next visit,
   * drawn now, and told back to the chat, whose More menu then offers the
   * other one.
   */
  function setLauncher(next) {
    if (next !== "icon" && next !== "floating") return;
    if (launcher === "none") return;
    // Only back to the round avocado (AVO-886): a chat loaded before its
    // More menu lost the switch to the words may still ask for the pill.
    if (next === "floating") return;
    personalLauncher = next;
    try {
      localStorage.setItem(LAUNCHER_KEY, next);
    } catch (e) {
      /* Private mode, a full quota: it holds for this visit only. */
    }
    drawLauncher();
    tellTheme();
  }

  /** The site's remembered brand, or null. Storage can refuse: then none. */
  function rememberedBrand() {
    try {
      return JSON.parse(localStorage.getItem(BRAND_KEY) || "null");
    } catch (e) {
      return null;
    }
  }

  /** Keeps a freshly read brand, for this visit and the next. */
  function keepBrand(next) {
    if (
      brand &&
      brand.primary === next.primary &&
      brand.background === next.background &&
      brand.text === next.text
    ) {
      return;
    }
    brand = next;
    try {
      localStorage.setItem(BRAND_KEY, JSON.stringify(next));
    } catch (e) {
      /* Private mode, a full quota: it holds for this visit only. */
    }
  }

  /**
   * Tells Avokaido the colours this page was matched to, for the team's
   * Settings → Design system ("Read off the site"), where they can be made
   * the app's design system with one press.
   *
   * ONLY WHAT WAS READ, ONLY THREE COLOURS, ONCE A VIEW. Sent only when the
   * page itself gave the primary — never what came from the code, the design
   * system or memory, which the team already has — and only once the
   * audience check has answered with the button shown, because until then
   * the design system may be on its way and the page's read is not yet the
   * look the box wears ([audienceShown]). Only the primary,
   * background and text: no pixels, no words, no path, nobody's name. The
   * server checks the link and its origins as the audience check does, and
   * keeps one record per app. A failure is nobody's business but ours.
   */
  function reportLook(b) {
    if (destroyed || !key || !audienceShown) return;
    var body = JSON.stringify({
      primary: b.primary,
      background: b.background,
      text: b.text || null,
    });
    if (body === reportedLook) return;
    reportedLook = body;
    try {
      fetch(origin + "/api/idea/look/" + encodeURIComponent(key), {
        method: "POST",
        credentials: "omit",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: body,
      }).catch(function () {});
    } catch (e) {
      /* An old browser without fetch options: the look still holds here. */
    }
  }

  function readTheme() {
    themeNow = matchTheme(document.body, themeChoice(), brand);
    if (themeNow.brand) {
      keepBrand(themeNow.brand);
      reportLook(themeNow.brand);
    }
    if (themeNow.waiting) retryTheme();
    try {
      if (host) {
        var vars = themeNow.vars;
        for (var name in vars) {
          if (Object.prototype.hasOwnProperty.call(vars, name)) {
            host.style.setProperty(name, String(vars[name]));
          }
        }
        host.style.setProperty("--w-font-launcher", launcherFont(vars["--w-font-body"]));
      }
    } catch (e) {
      /* The stylesheet's fallbacks are Avo default: unthemed, never broken. */
    }
    return themeNow;
  }

  /**
   * The next read of a canvas app that has not drawn yet — see `themeNow`.
   * One at a time: a read that is still waiting books the one after it.
   */
  function retryTheme() {
    if (destroyed || themeRetryTimer || themeOnVisible) return;
    if (themeRetries >= THEME_RETRIES.length) return;
    if (document.hidden) {
      themeOnVisible = function () {
        if (document.hidden) return;
        document.removeEventListener("visibilitychange", themeOnVisible);
        themeOnVisible = null;
        retryTheme();
      };
      document.addEventListener("visibilitychange", themeOnVisible);
      return;
    }
    themeRetryTimer = setTimeout(function () {
      themeRetryTimer = null;
      themeRetries++;
      if (host && !destroyed) readTheme();
    }, THEME_RETRIES[themeRetries]);
  }

  /**
   * Whether the box is the whole screen: a phone, a phone on its side, a
   * browser zoomed to 200%.
   *
   * THE SAME QUERY AS THE STYLESHEET'S, character for character. The chat
   * hides its resize arc and corner there, and the page-drawn header must not
   * move a box that cannot be moved; if this and the stylesheet disagreed,
   * the box would be full screen with a handle on it, or the reverse.
   */
  var FULL_SCREEN = "(max-width: 560px), (max-height: 440px)";
  var fullQuery = null;

  function fullScreen() {
    try {
      if (!fullQuery && window.matchMedia) fullQuery = window.matchMedia(FULL_SCREEN);
      return Boolean(fullQuery && fullQuery.matches);
    } catch (e) {
      return false;
    }
  }

  /**
   * Hands the frame the theme it should draw with, `avokaido:theme`. The
   * page applies the variables itself; `full` rides along so it can draw the
   * right corners in the same frame as the right colours.
   *
   * WHERE EACH VALUE CAME FROM GOES AS A TAG ONLY — read, derived or Avo —
   * never the words beside it. Those quote the host page (its main button's
   * label, its first heading), which can be somebody's name, and the frame
   * has no use for them: it draws with the values.
   */
  function tellTheme() {
    if (!themeNow) readTheme();
    var tags = {};
    Object.keys(themeNow.src || {}).forEach(function (role) {
      var entry = themeNow.src[role];
      if (entry && entry.tag) tags[role] = { tag: entry.tag };
    });
    // WHICH LOOK IS ON, AND WHETHER THE OTHER ONE EXISTS, for the chat's
    // More menu. On Avokaido's look the page is read once more, as the
    // site's look would read it, so the chat offers "Use this site's
    // colours" only where there are colours to use.
    var avoOn = themeChoice() === "avo";
    var siteLook = avoOn
      ? matchTheme(
          document.body,
          withSystem(codeChoice === "avo" ? null : codeChoice, teamTheme),
          brand,
        ).matched
      : themeNow.matched;
    postToFrame({
      type: "avokaido:theme",
      vars: themeNow.vars,
      matched: themeNow.matched,
      from: themeNow.from,
      src: tags,
      full: fullScreen(),
      look: avoOn ? "avo" : "site",
      siteLook: siteLook,
      // WHICH BUTTON IS ON, for the same menu: null where there is none to
      // switch (`launcher: "none"`), and the pill's words, so the menu can
      // name it as the page does.
      launcher: shape() === "none" ? null : shape(),
      launcherLabel: String(label).slice(0, 60),
    });
  }

  /** Tells the frame whether the box is the whole screen, `avokaido:layout`. */
  function tellLayout() {
    postToFrame({ type: "avokaido:layout", full: fullScreen() });
  }

  /**
   * TOLD WHEN IT CHANGES, not only on open: a phone turned on its side, a
   * window dragged narrow, a browser zoomed in — each crosses the line with
   * the box open, and the chat's corners must follow in the same frame.
   * `addListener` for the Safari that predates `addEventListener` here.
   */
  function onFullChange() {
    tellLayout();
  }
  fullScreen();
  if (fullQuery) {
    try {
      if (fullQuery.addEventListener) fullQuery.addEventListener("change", onFullChange);
      else fullQuery.addListener(onFullChange);
      teardown.push(function () {
        if (fullQuery.removeEventListener) fullQuery.removeEventListener("change", onFullChange);
        else fullQuery.removeListener(onFullChange);
      });
    } catch (e) {
      /* No listener: the frame still hears it on every open. */
    }
  }

  function styles() {
    var el = document.createElement("style");
    el.textContent = [
      /* Nothing here cascades out of the shadow root, and nothing cascades in
         except inherited properties — which is why font-family is stated. */
      ":host { all: initial }",
      /* The host takes no clicks while it covers the window under a pinch
         zoom (AVO-912); what it holds still does. */
      ".launcher, .dock, .scrim { pointer-events: auto }",
      /* `hidden` loses to any `display` rule, and the launcher has one. Stated
         so the audience gate can hide it without knowing its layout. */
      ".launcher[hidden] { display: none !important }",
      ".launcher {",
      "  position: fixed; z-index: 1;",
      "  display: inline-flex; align-items: center; gap: 8px;",
      "  padding: 10px 16px; border: 0; border-radius: 999px; overflow: visible;",
      "  font: 500 14px/1 system-ui, -apple-system, 'Segoe UI', sans-serif;",
      /* THE SITE'S BODY FONT, THEN THE SYSTEM'S — never the browser's
         default serif, which is what `all: initial` leaves behind. Worked
         out by `launcherFont` and set with the theme. */
      "  font-family: var(--w-font-launcher, system-ui, -apple-system, 'Segoe UI', sans-serif);",
      /* THE SITE'S PRIMARY, AND THE SAME ONE THE CHAT USES.
         The launcher and the box it opens are one surface to the person
         pressing it, and both now take their colours from one theme (see
         `readTheme`): the site's primary when it can be read, Avo's
         #2C4112 when it cannot — the fallbacks here are Avo's, so a widget
         whose theme never arrived is Avo's and not a broken one. */
      "  color: var(--w-on-primary, #F5F3EC); background: var(--w-primary, #2C4112);",
      "  cursor: pointer;",
      "  box-shadow: 0 2px 6px rgba(0,0,0,.18), 0 8px 24px rgba(0,0,0,.14);",
      /* DRAGGABLE, so a finger on it moves it rather than scrolling the page,
         and holding it neither selects text nor opens the phone's callout. */
      "  touch-action: none; user-select: none; -webkit-user-select: none;",
      "  -webkit-touch-callout: none;",
      "}",
      ".launcher:hover { background: var(--w-primary-hover, #445A2C) }",
      /* Picked up: over the dock rather than under it, and visibly lifted. */
      ".launcher.dragging { z-index: 3; cursor: grabbing; transform: scale(1.08);",
      "  box-shadow: 0 4px 10px rgba(0,0,0,.22), 0 14px 36px rgba(0,0,0,.2) }",
      /* The round variant: the same button with the label moved to its
         accessible name, for an app whose corner has no room for words. */
      ".launcher.icon { width: 48px; height: 48px; padding: 0;",
      "  justify-content: center }",
      ".launcher .face { display: inline-flex; align-items: center; pointer-events: none }",
      /* THE AVOKAIDO MARK, 28 high in a 48 circle, in the colour that reads
         on the primary. Its own transform and opacity, never the button's:
         the button's scale is the drag's lift. */
      /* CENTRED BY EYE, NOT BY BOX: the mark leans right — its highlight
         runs up the right side — so centred by its edges it looks off to the
         right. 1.5 to the left puts the avocado's body and seed in the
         middle of the circle. */
      ".launcher.icon .mark { display: block; height: 28px; width: 18.3px;",
      "  position: relative; left: -1.5px;",
      "  overflow: visible; transform-origin: 50% 60% }",
      /* SOLID UNTIL A CONVERSATION IS GOING. Then the mark goes faint and
         fills from the bottom like liquid — the avocado's inside tinted, its
         lines solid below the surface — with the chat's "% understood"
         (`avokaido:level`), as the mark behind the conversation does. */
      ".launcher .liquid { display: none }",
      ".launcher.filling .liquid { display: inline }",
      ".launcher.filling .ghost { opacity: .42 }",
      ".launcher .liquid .body { fill: currentColor; opacity: .3 }",
      ".launcher:focus-visible { outline: 2px solid var(--w-primary, #2C4112);",
      "  outline-offset: 3px }",
      /* A REQUEST IS WAITING IN THE CLOSED BOX: a small accent dot on the
         launcher's shoulder, ringed in the background colour so it reads on
         any primary. × keeps a conversation, so a request somebody had
         half-written or not yet sent is still in there — and without a mark
         on the button, nothing on the page says so. The chat says when
         (`avokaido:pending`); the dot only shows while the box is closed. */
      ".launcher .dot { display: none; position: absolute; top: -1px; right: -1px;",
      "  width: 10px; height: 10px; border-radius: 50%; pointer-events: none;",
      "  background: var(--w-accent, #C5DC6B); box-shadow: 0 0 0 2px var(--w-bg, #F5F3EC) }",
      /* On the round lamp, where its rim crosses the diagonal. */
      ".launcher.icon .dot { top: 2px; right: 2px }",
      ".launcher.pending .dot { display: block }",
      /* POINTING AT IT SAYS WHAT IT IS: the round lamp's name, or what is
         waiting in it. Dark — the theme's text on its background — and on
         the side of the launcher that faces the middle of the page, so it
         never runs off the window. Our own bubble rather than a `title`,
         which would be a second tooltip on top of it a second later. */
      ".launcher .tip { display: none; position: absolute; top: 50%;",
      "  transform: translateY(-50%); padding: 6px 10px; border-radius: 8px;",
      "  white-space: nowrap; pointer-events: none;",
      "  font: 600 13px/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif;",
      "  font-family: var(--w-font-launcher, system-ui, -apple-system, 'Segoe UI', sans-serif);",
      "  color: var(--w-bg, #F5F3EC); background: var(--w-text, #231502) }",
      ".launcher.bottom-right .tip, .launcher.top-right .tip { right: calc(100% + 12px) }",
      ".launcher.bottom-left .tip, .launcher.top-left .tip { left: calc(100% + 12px) }",
      /* Hover only where there is a pointer that hovers: a tap would
         otherwise leave the bubble stuck up on a phone. Focus everywhere. */
      "@media (hover: hover) {",
      "  .launcher.icon:hover .tip, .launcher.pending:hover .tip,",
      "  .launcher.progress:hover .tip { display: block }",
      "}",
      ".launcher.icon:focus-visible .tip, .launcher.pending:focus-visible .tip,",
      ".launcher.progress:focus-visible .tip { display: block }",
      /* Never while the box is open — it is in front of what was waiting —
         and never while the launcher is held or gliding. */
      ".launcher[aria-expanded='true'] .dot, .launcher[aria-expanded='true'] .tip,",
      ".launcher.dragging .tip, .launcher.settling .tip { display: none !important }",
      /* 24 PIXELS OF BREATHING ROOM, and [CORNER_GAP] in the script is the
         same number: a dropped launcher glides to where these rules put it,
         and any difference between the two is a jump at the end of the glide. */
      ".bottom-right { right: 24px; bottom: 24px }",
      ".bottom-left  { left: 24px;  bottom: 24px }",
      ".top-right    { right: 24px; top: 24px }",
      ".top-left     { left: 24px;  top: 24px }",
      /* A CARD, NOT A LIGHTBOX, and the page behind it stays live.
         The first version was a 1040px panel centred under a dark backdrop,
         which covered the very screen somebody had opened it to describe —
         the one thing this is supposed to be better at than a link. A
         messenger-shaped box in a corner leaves the page readable, scrollable
         and clickable while the conversation is open. */
      /* THE CARD TAKES THE THEME: the site's background, a 1px border in its
         border colour, its radius + 8 (kept between 8 and 24), and a soft
         shadow tinted with its text colour — Avo's, in the fallbacks, when
         the site cannot be read. Border-box, so the border is inside the
         384 by 588, and the sizes the resize handles measure are the sizes
         they set. */
      ".dock {",
      "  position: fixed; z-index: 2;",
      "  display: flex; flex-direction: column;",
      "  box-sizing: border-box; width: 384px; height: 588px;",
      "  max-width: calc(100vw - 32px); max-height: calc(100vh - 32px);",
      "  background: var(--w-bg, #F5F3EC); border: var(--p-border, 1px solid #DAD6CE);",
      "  border-radius: var(--p-radius, 20px); overflow: hidden;",
      "  box-shadow: var(--p-shadow, 0 24px 56px -16px rgba(35,21,2,.30), 0 2px 8px rgba(35,21,2,.08));",
      "}",
      /* Sits above its own launcher rather than beside it, so opening the
         dialog never moves the button that opened it. */
      ".dock.bottom-left  { left: 24px;  bottom: 88px }",
      ".dock.bottom-right { right: 24px; bottom: 88px }",
      ".dock.top-left     { left: 24px;  top: 88px }",
      ".dock.top-right    { right: 24px; top: 88px }",
      /* A CORNER BOX IS 88 PIXELS OFF ITS EDGE, so it may only be that much
         less than the viewport tall — not 32 less, which on a short viewport
         (a browser zoomed to 200%, a laptop with the bookmarks bar open) put
         its top, the grip and the close button above the window. Once placed
         by a drag or a resize it is clamped to the window instead. */
      ".dock { max-height: calc(100vh - 104px) }",
      ".dock.placed { max-width: calc(100vw - 16px); max-height: calc(100vh - 16px) }",
      ".dock iframe { flex: 1; width: 100%; border: 0; display: block }",
      /* KEPT, NOT SHOWN: a frame built ahead of the click, or put away.
         Transparent and taking no clicks — and, since 1.21.1, `visibility:
         hidden` on the dock and its frame as well. On an iPhone (Safari and
         Chrome, both WebKit) `pointer-events: none` is not enough: a parked
         dock is `inset: 0` on a phone, and WebKit still sent the page's
         swipes to its frame, so the page would not scroll until reloaded.
         Hidden boxes leave hit-testing in every browser. Never display,
         which tears the frame's layout down. The cost: a hidden frame may
         be throttled, so a frame built ahead may draw its first frame on
         open rather than before it. No transition on visibility, so an open
         shows the box in the same frame the class comes off. `inert` (set
         in script) keeps it out of the tab order and the accessibility
         tree. */
      ".dock.parked { opacity: 0; pointer-events: none; visibility: hidden }",
      ".dock.parked iframe { visibility: hidden }",
      /* THE BOX POINTING AT THE PAGE (`point`): a ring in the site's primary
         around what it means, and a note beside it. Over the page, under the
         dock, and taking no clicks — the person may press what it rings. */
      ".agent-ring { position: fixed; z-index: 0; pointer-events: none;",
      "  border: 2px solid var(--w-primary, #2C4112); border-radius: 8px;",
      "  box-shadow: 0 0 0 4px rgba(255,255,255,.7), 0 0 0 9999px rgba(0,0,0,.06);",
      "  transition: left .12s, top .12s, width .12s, height .12s }",
      ".agent-note { position: fixed; z-index: 0; pointer-events: none; max-width: 280px;",
      "  padding: 8px 12px; border-radius: 10px;",
      "  font: 500 13px/1.4 system-ui, -apple-system, 'Segoe UI', sans-serif;",
      "  font-family: var(--w-font-launcher, system-ui, -apple-system, 'Segoe UI', sans-serif);",
      "  color: var(--w-bg, #F5F3EC); background: var(--w-text, #231502);",
      "  box-shadow: 0 2px 8px rgba(0,0,0,.18) }",
      "@media (prefers-reduced-motion: reduce) { .agent-ring { transition: none } }",
      /* Picking: the ring follows the pointer, so it does not glide. */
      ".agent-ring.picking { transition: none; border-style: dashed }",
      /* THE BOX'S CURSOR (`glide`): a dot in the site's primary that moves
         to what a step touches. */
      ".agent-cursor { position: fixed; left: -9px; top: -9px; z-index: 1; pointer-events: none;",
      "  width: 18px; height: 18px; border-radius: 50%;",
      "  background: var(--w-primary, #2C4112); border: 2px solid #fff;",
      "  box-shadow: 0 1px 4px rgba(0,0,0,.3);",
      "  transition: transform .25s cubic-bezier(.2,.8,.2,1) }",
      "@media (prefers-reduced-motion: reduce) { .agent-cursor { transition: none } }",
      /* "AVOKAIDO IS HELPING · STOP" — the one thing on the page the person
         can press while the box works; the hint while picking takes its
         place and none. */
      ".agent-pill { position: fixed; z-index: 4; left: 50%; top: 16px; transform: translateX(-50%);",
      "  display: flex; align-items: center; gap: 10px; padding: 6px 6px 6px 14px;",
      "  border-radius: 999px; font: 500 13px/1.3 system-ui, -apple-system, 'Segoe UI', sans-serif;",
      "  font-family: var(--w-font-launcher, system-ui, -apple-system, 'Segoe UI', sans-serif);",
      "  color: var(--w-bg, #F5F3EC); background: var(--w-text, #231502);",
      "  box-shadow: 0 2px 8px rgba(0,0,0,.18) }",
      ".agent-pill button { font: inherit; padding: 5px 12px; border: 0; border-radius: 999px; cursor: pointer;",
      "  color: var(--w-on-primary, #F5F3EC); background: var(--w-primary, #2C4112) }",
      ".agent-pill.hint { padding: 8px 14px; pointer-events: none }",
      /* TUCKED (`tuck`): a strip that says what the box is doing, while the
         page is what is watched. Height only: the chat draws its compact
         view in what is left. */
      ".dock.tucked { height: 176px !important; max-height: 176px !important }",
      /* Picking (`startPick`): the box steps aside for the pointer. Never
         display or visibility — the frame keeps its focus for Escape. */
      ".dock.away { opacity: 0; pointer-events: none }",
      /* ROOM FOR THE CONSOLE, asked for by the page and granted here.
         A conversation wants a column; a list of runs beside a list of
         repositories does not fit in one. The page cannot do this itself —
         a framed document may not resize the frame around it — and the
         widget cannot decide it either, because only the page knows which
         of its two faces is showing. Hence the pair of messages.
         Both dimensions stay under the viewport clamps above, so the wide
         box on a laptop is the laptop's width minus its margins. */
      ".dock.wide { width: 768px; height: 640px }",
      /* THE ONE TIME IT IS THE WHOLE WINDOW: a preview of the suggested
         change, asked for by the page with `avokaido:wide`. A change somebody
         is about to send is worth seeing at the size it will run at, and the
         page it changes is the whole window — so for as long as the preview
         is up, so is the box. (Until 1.20 it was a centred panel of at most
         1200 by 820 over a dimmed page, and a before-and-after side by side
         in that was two thirds of a laptop screen each cut in half.) The
         page is not what is being looked at then; the preview of what it
         would become is. No card edges at the edge of the screen: no radius,
         border or shadow, as on a phone.
         IMPORTANT, for the reason the phone rule below gives: a box that was
         moved or resized carries left/top/width/height inline. Those stay
         where they are, underneath, which is what lets `avokaido:narrow`
         hand back exactly the box that was there — the conversation's size
         or the console's, wherever it had been put.
         Not `.wide`, which is the console's (`avokaido:expand`) and older
         than this message's name. The grip and the handles go: a centred
         panel is not somewhere a box was put, and dragging it would store a
         position measured against the wrong size. */
      ".dock.panel { z-index: 3; inset: 0 !important;",
      "  width: auto !important; height: auto !important;",
      "  max-width: none !important; max-height: none !important;",
      "  border-radius: 0; border: 0; box-shadow: none;",
      /* In one frame: it leaves its corner for the whole window either way,
         and a box teleporting and then growing reads as two things
         happening. */
      "  transition: none }",
      ".dock.panel .grip, .dock.panel .sizer { display: none }",
      /* Under the panel and over everything else of ours, the launcher
         included. A click on it does nothing: the preview has its own close,
         and a click beside a preview is not somebody saying they are done. */
      ".scrim { position: fixed; inset: 0; z-index: 2; background: rgba(10,27,13,.48) }",
      /* THE DRAG HANDLE IS INVISIBLE, and lies over the page's own title row.
         A visible strip would cost 30 of 588 pixels and add a second header
         above the one the page already draws — while the row it covers is
         nothing but text, so taking its pointer events costs nothing at all.
         It stops short of the close button, which needs its clicks. */
      ".grip {",
      "  position: absolute; top: 0; left: 0; right: 40px; height: 40px;",
      "  z-index: 1; cursor: grab;",
      "}",
      ".grip:active { cursor: grabbing }",
      /* RESIZING, from any edge and three of the corners — not the top right,
         which is the close button. Invisible strips with the cursor that says
         what they do, as on any window; the top-left corner, the one to pull
         on a box in the bottom-right corner, shows a bracket on hover and
         takes the arrow keys. Above the grip, so the top edge resizes rather
         than drags. */
      ".sizer { position: absolute; z-index: 2; touch-action: none }",
      /* The corners are 20px and drawn above the edges, so a grab near a
         corner moves both edges — which is what somebody reaching for a
         corner means — rather than whichever strip happened to be on top. */
      ".sizer.n  { top: 0; left: 20px; right: 44px; height: 6px; cursor: ns-resize }",
      ".sizer.s  { bottom: 0; left: 20px; right: 20px; height: 6px; cursor: ns-resize }",
      ".sizer.w  { left: 0; top: 20px; bottom: 20px; width: 6px; cursor: ew-resize }",
      ".sizer.e  { right: 0; top: 44px; bottom: 20px; width: 6px; cursor: ew-resize }",
      ".sizer.nw, .sizer.sw, .sizer.se { width: 20px; height: 20px; z-index: 3 }",
      ".sizer.nw { left: 0; top: 0; cursor: nwse-resize }",
      ".sizer.sw { left: 0; bottom: 0; cursor: nesw-resize }",
      ".sizer.se { right: 0; bottom: 0; cursor: nwse-resize }",
      ".sizer.nw::after { content: ''; position: absolute; left: 5px; top: 5px;",
      "  width: 7px; height: 7px; border-left: 2px solid rgba(35,21,2,.4);",
      "  border-top: 2px solid rgba(35,21,2,.4); border-top-left-radius: 4px;",
      "  opacity: 0 }",
      ".dock:hover .sizer.nw::after, .sizer.nw:focus-visible::after { opacity: 1 }",
      ".sizer.nw:focus-visible { outline: 2px solid var(--w-primary, #2C4112); outline-offset: -2px;",
      "  border-radius: 6px }",
      ".dock.sizing { user-select: none; transition: none !important }",
      ".dock.sizing iframe { pointer-events: none }",
      ".dock.covered .sizer { pointer-events: none }",
      ".dock.dragging { user-select: none }",
      /* While a drag is running the frame must not swallow the pointer:
         mousemove over a cross-origin iframe goes to the iframe's document,
         not to ours, so without this the box detaches on the first pixel that
         crosses into it. */
      ".dock.dragging iframe { pointer-events: none }",
      ".close {",
      "  position: absolute; top: 8px; right: 10px; z-index: 1;",
      "  width: 26px; height: 26px; border: 0; border-radius: 7px;",
      "  font: 400 17px/1 system-ui, sans-serif; color: #4b5a4d;",
      "  background: rgba(255,255,255,.86); cursor: pointer;",
      "}",
      ".close:hover { background: #f3f4ef; color: #0a1b0d }",
      /* UNDER THE PAGE'S OWN SCRIM while it shows one. The close button and
         the grip lie over the frame, so a dialog inside it — a screenshot
         opened full size — is drawn beneath them and cannot darken them. The
         page says when, and this does what its scrim would have done: 60%
         black is 40% brightness, and neither takes a click until it is gone. */
      ".dock.covered .close { filter: brightness(.4); pointer-events: none }",
      ".dock.covered .grip { pointer-events: none }",
      /* THE PAGE DRAWS ITS OWN HEADER, and says so (`avokaido:chrome`): its
         tabs, More and × in the top 52 pixels, and its own resize arc in the
         corner. Then ours go — an invisible grip over its tabs would eat
         their clicks, a second × would sit on its ×, and a square bracket
         would sit on its arc. Moving is by its header instead
         (`avokaido:grip`); the edges and corners still resize, all but the
         top right, where its × is. A page that never says so keeps ours. */
      ".dock.own-chrome .grip, .dock.own-chrome .close,",
      ".dock.own-chrome .sizer.nw::after { display: none }",
      /* MOVED BY THE PAGE'S HEADER. The frame keeps its pointer events — the
         drag is coming from inside it, measured there, and taking them away
         would end it on the first move. Nothing eases behind the pointer. */
      ".dock.moving { transition: none !important }",
      /* THE FRAME LETS GO OF THE POINTER while the box is moved by its
         header, so the moves come to this page — see `followPointer`. */
      ".dock.taken { user-select: none }",
      ".dock.taken iframe { pointer-events: none }",
      /* On a phone there is no page left to keep visible, so it takes the
         screen — a 384px card floating over a 390px viewport is a lightbox
         with wasted margins. THE SAME ON A SHORT VIEWPORT, which is what a
         browser zoomed to 200% or more is: a card a few hundred pixels tall
         is a conversation nobody can read, over a page nobody can see.
         IMPORTANT, because a box somebody dragged or resized carries its
         position and size inline, and inline beats a class — without it the
         one person who moved the box never got the full screen. Nothing to
         drag or resize there, so the grip and the handles go.
         The preview's panel too: the screen is already all box, so there is
         nothing to centre it in and nothing left for a scrim to dim.
         No card edges either — no radius, border or shadow at the edge of a
         screen. FULL_SCREEN in the script is this same query, and tells the
         chat (`avokaido:layout`). */
      "@media (max-width: 560px), (max-height: 440px) {",
      "  .dock, .dock.placed, .dock.wide, .dock.panel { inset: 0 !important;",
      "          width: auto !important; height: auto !important;",
      "          max-width: none !important; max-height: none !important;",
      "          border-radius: 0; border: 0; box-shadow: none }",
      "  .grip, .sizer { display: none }",
      "  .scrim { display: none }",
      /* On a phone the box is the whole screen: tucked, it is a strip at
         the bottom, over the page rather than instead of it. */
      "  .dock.tucked, .dock.placed.tucked { top: auto !important; height: 176px !important }",
      "}",
      INTRO_CSS,
      "@media (prefers-reduced-motion: no-preference) {",
      /* The glide into a corner, and the lift when it is picked up. Only
         while settling: during the drag itself it follows the pointer
         exactly, and anything easing behind a finger feels like lag. */
      "  .launcher { transition: transform .14s ease-out }",
      "  .launcher.settling { transition: left .32s cubic-bezier(.2,.8,.2,1),",
      "    top .32s cubic-bezier(.2,.8,.2,1), transform .14s ease-out }",
      "  .dock.shown { animation: rise .14s ease-out }",
      "  .dock { transition: width .16s ease-out, height .16s ease-out }",
      "  .scrim { animation: dim .16s ease-out }",
      "  @keyframes rise { from { opacity: 0; transform: translateY(8px) }",
      "                    to   { opacity: 1; transform: none } }",
      "  @keyframes dim { from { opacity: 0 } }",
      "}",
    ].join("\n");
    return el;
  }

  /**
   * Opens the box — under [anchor] when there is one.
   *
   * The anchor is the element it was opened from (a menu item), an event
   * from pressing it, or a rectangle in window pixels for an app that draws
   * into a canvas and has no element to give. Worked out NOW, at the call,
   * not when the box finally opens: the press it follows is now, and the
   * link may still be deciding who sees it.
   */
  function open(anchor) {
    openAt(anchorOf(anchor));
  }

  function openAt(at) {
    // Waits for the answer rather than racing it, so an app that calls
    // `openIdeas()` from its own button at boot still gets the box.
    if (!decided) {
      waiting.push(function () {
        openAt(at);
      });
      return;
    }
    if (!allowed()) {
      if (typeof console !== "undefined" && console.info) {
        console.info("[avokaido] this link is not shown to this visitor here");
      }
      return;
    }
    if (shown) return;
    // A frame built ahead is adopted as it is — already loaded, already
    // drawn — and that is the whole point of building it ahead.
    if (!overlay) buildFrame(false);
    show(at);
  }

  /**
   * TOP-MENU MODE: THE BOX OPENS UNDER THE ITEM THAT OPENED IT.
   *
   * An app with its own "Suggest a change" item in its top menu
   * (`launcher: "none"`) used to get the box in the bottom-right corner, a
   * screen's width from what was pressed — it read as something else opening.
   * Now it opens right under the item, the way any menu does.
   *
   * WITHOUT BEING TOLD WHICH ITEM. `openIdeas()` was documented with no
   * argument, and every app that followed the README calls it that way, so in
   * this mode the widget notes what the person last pressed — a pointer
   * down, or Enter or Space — and an open within [PRESS_WITHIN_MS] of that
   * press opens under it. Noting is all it does: capture-phase, passive,
   * nothing stopped, nothing read but where the element is.
   *
   * A PRESS ON A CANVAS IS NOT A MENU ITEM. A Flutter app's whole screen is one
   * element, so "what was pressed" is the window — see `anchorBox`, which
   * drops anything that big and leaves the box where it would have been.
   */
  var PRESS_WITHIN_MS = 1500;
  var ANCHOR_GAP = 8;
  var lastPress = null; // { el, rect, at } — top-menu mode only
  var anchoredBox = false; // the box on screen was placed under an anchor

  function elementOf(x) {
    return x && x.nodeType === 1 ? x : null;
  }

  /** The item itself, not the icon or the label inside it that was hit. */
  function pressable(el) {
    if (!el || typeof el.closest !== "function") return el;
    return (
      el.closest(
        'a, button, summary, [role="button"], [role="menuitem"], [role="tab"], [role="link"]',
      ) || el
    );
  }

  function rectOf(el) {
    var r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }

  function notePress(event) {
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
    try {
      var el = pressable(elementOf(event.target));
      // Ours: a press inside the box is not a press on the app's menu.
      if (!el || (host && (el === host || host.contains(el)))) return;
      lastPress = { el: el, rect: rectOf(el), at: Date.now() };
    } catch (e) {
      /* Noting a press is never a reason for the app's own press to fail. */
    }
  }

  if (launcher === "none") {
    document.addEventListener("pointerdown", notePress, { capture: true, passive: true });
    document.addEventListener("keydown", notePress, { capture: true, passive: true });
    teardown.push(function () {
      document.removeEventListener("pointerdown", notePress, { capture: true });
      document.removeEventListener("keydown", notePress, { capture: true });
    });
  }

  /**
   * What `open` was given, as `{ el, rect }`, or null for no anchor: an
   * element as it is; an event's item (`currentTarget`, else `target`); a
   * rectangle; and, in top-menu mode with nothing given, the last press.
   */
  function anchorOf(arg) {
    try {
      if (arg && typeof arg === "object") {
        if (elementOf(arg)) return { el: arg, rect: null };
        if ("currentTarget" in arg || "target" in arg) {
          var hit = pressable(elementOf(arg.currentTarget) || elementOf(arg.target));
          if (hit) return { el: hit, rect: rectOf(hit) };
        } else if (isFinite(arg.left) && isFinite(arg.top)) {
          var right = isFinite(arg.right) ? arg.right : arg.left + Number(arg.width);
          var bottom = isFinite(arg.bottom) ? arg.bottom : arg.top + Number(arg.height);
          if (isFinite(right) && isFinite(bottom)) {
            return {
              el: null,
              rect: { left: +arg.left, top: +arg.top, right: +right, bottom: +bottom },
            };
          }
        }
      }
      if (launcher === "none" && lastPress && Date.now() - lastPress.at <= PRESS_WITHIN_MS) {
        return { el: lastPress.el, rect: lastPress.rect };
      }
    } catch (e) {
      /* An anchor that cannot be read opens the box where it always opened. */
    }
    return null;
  }

  /**
   * Where the anchor is now, or null when it is no use as one.
   *
   * Measured again at the open, because a menu may have scrolled or
   * reflowed since the press; the rectangle noted at the press stands in
   * for an item the menu has already taken away (a dropdown closing on the
   * same click). Nothing a quarter of the window or more — that is a page or
   * a canvas, not an item.
   */
  function anchorBox(at) {
    var r = null;
    var el = at.el;
    if (el && el.isConnected && el !== document.body && el !== document.documentElement) {
      var live = el.getBoundingClientRect();
      if (live.width > 0 && live.height > 0) r = rectOf(el);
    }
    if (!r && at.rect) r = at.rect;
    if (!r) return null;
    var w = r.right - r.left;
    var h = r.bottom - r.top;
    if (!(w > 0 && h > 0)) return null;
    if (w * h >= 0.25 * window.innerWidth * window.innerHeight) return null;
    return r;
  }

  /**
   * Under the anchor, 8 pixels below it; left-aligned with it, or
   * right-aligned when that keeps more of the box on screen (an item at the
   * right of a top menu). Above it when there is no room below. Clamped
   * like every other placement, and measured as a placed box — its height
   * cap is the window's, not a corner's.
   *
   * NOT REMEMBERED. The position a person chose by dragging is theirs; one
   * worked out from a menu item would overwrite it, and a box opened from
   * the menu opens under the menu every time anyway.
   */
  function placeUnder(el, a) {
    el.classList.add("placed");
    var w = el.offsetWidth || 384;
    var h = el.offsetHeight || 588;
    var offBy = function (left) {
      return Math.max(0, MARGIN - left) + Math.max(0, left + w - (window.innerWidth - MARGIN));
    };
    var left = a.left;
    if (offBy(a.right - w) < offBy(left)) left = a.right - w;
    var below = window.innerHeight - MARGIN - (a.bottom + ANCHOR_GAP);
    var above = a.top - ANCHOR_GAP - MARGIN;
    var top = h <= below || below >= above ? a.bottom + ANCHOR_GAP : a.top - ANCHOR_GAP - h;
    placeAt(el, left, top);
  }

  /**
   * Where the box goes for this open: under its anchor, or its corner by
   * the launcher.
   *
   * EVERY OPEN STARTS IN THE CORNER, even after the box was dragged earlier
   * in the session: a box that reopens where it was last left does not look
   * like it came from the launcher that was just pressed. A drag moves the
   * box while it is open and is forgotten on close. Only the place is reset;
   * the size and the conversation stay as they were.
   */
  function placeForOpen(at) {
    var box = at ? anchorBox(at) : null;
    if (box) {
      placeUnder(overlay, box);
      anchoredBox = true;
      return;
    }
    anchoredBox = false;
    overlay.style.left = overlay.style.top = "";
    overlay.style.right = overlay.style.bottom = "";
    overlay.classList.remove("placed");
  }

  /**
   * The dock and its frame: shown at once (a click, nothing warm), or
   * parked — built ahead, out of sight, until `show`.
   */
  function buildFrame(parked) {
    mount();
    // NO BACKDROP, and that is the point of the shape. A dark sheet over the
    // page would make it unreadable and unclickable — the same loss as sending
    // somebody to another tab, only with the page still teasingly visible
    // behind it. Nothing here covers the host page, so it stays usable while
    // the conversation is open, which is what somebody describing a screen
    // needs. It also means there is no backdrop to click, so Escape and the
    // close button are the whole exit. (One exception, asked for by the page
    // and taken away again by it: a preview of the change — see `widen`.)
    overlay = document.createElement("div");
    overlay.className = "dock " + corner + (parked ? " parked" : "");
    if (parked) {
      overlay.inert = true;
      overlay.setAttribute("aria-hidden", "true");
    }
    // A new box: in its corner, at the size the person left it, with our own
    // grip and × until the page inside says it draws its own (`own-chrome` is
    // a class on this element, so a fresh frame starts without it).
    anchoredBox = false;
    pageDrag = null;
    applyRememberedSize(overlay);

    var button = document.createElement("button");
    button.className = "close";
    button.type = "button";
    button.setAttribute("aria-label", "Close");
    button.textContent = "×";
    button.addEventListener("click", function () {
      close("button");
    });

    frame = document.createElement("iframe");
    // Built here rather than once at create, so the context describes the
    // screen somebody is on NOW — and a frame built ahead is told again on
    // every open. See `contextNow` and `whereNow`.
    frame.src = frameUrlNow(parked);
    frame.title = label;
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    // Deliberately NOT sandboxed. A sandbox without `allow-same-origin` gives
    // the page an opaque origin, which costs it storage AND the ability to talk
    // to its own API — a guaranteed failure rather than a degraded one.
    //
    // Note the page does not DEPEND on storage even unsandboxed: it is a
    // third-party frame here, so a browser may refuse storage anyway, and the
    // interview is built to run without it. This attribute is about not making
    // things worse.
    // DISPLAY-CAPTURE IS THE ONE THAT MATTERS, and it is not the default.
    // Permissions Policy hands `display-capture` to `self` only, so the framed
    // page's screenshot button rejects instantly — with the same error a person
    // pressing Cancel produces — unless the embedding page says otherwise
    // here. It grants nothing on its own: the browser still draws its own
    // picker and the person still chooses what, if anything, to share.
    //
    // MICROPHONE, FOR HANDS-FREE. The box's Hands-free switch listens through
    // the browser's own speech recognition, and the microphone, like
    // display-capture, is handed to `self` only. Without it here the browser
    // refuses at once, with no prompt at all, and the switch can only say it
    // could not listen. With it the browser still asks the person first, and
    // nothing is heard until they say yes. A page whose own Permissions-Policy
    // header keeps the microphone from every frame still wins.
    frame.allow = "clipboard-read; clipboard-write; display-capture; microphone";

    var grip = document.createElement("div");
    grip.className = "grip";
    grip.title = "Drag to move";
    grip.addEventListener("pointerdown", startDrag);

    overlay.appendChild(grip);
    SIZERS.forEach(function (dir) {
      var sizer = document.createElement("div");
      sizer.className = "sizer " + dir;
      sizer.addEventListener("pointerdown", function (e) {
        startResize(e, dir);
      });
      // ONE OF THEM TAKES THE KEYBOARD, so resizing is not a pointer-only
      // feature: the corner a box in the bottom right is pulled from.
      if (dir === "nw") {
        sizer.tabIndex = 0;
        sizer.setAttribute("role", "button");
        sizer.setAttribute(
          "aria-label",
          "Resize the suggestion box: arrow keys make it larger or smaller"
        );
        sizer.title = "Drag to resize";
        sizer.addEventListener("keydown", onSizerKey);
      }
      overlay.appendChild(sizer);
    });
    overlay.appendChild(button);
    overlay.appendChild(frame);
    root.appendChild(overlay);
    frameReady = false;
    paintedAt = 0;

    // A frame built ahead that never comes up — a network that dropped, an
    // origin that is down — is dropped too, so the next open builds a fresh
    // one rather than revealing a white box.
    if (readyTimer) clearTimeout(readyTimer);
    readyTimer = setTimeout(function () {
      readyTimer = null;
      if (!frameReady && !shown) discard();
    }, READY_WITHIN_MS);
  }

  /**
   * On screen: themed as the page looks now, placed (under its anchor, if it
   * was opened from one), unparked, focused, and told where the person is.
   */
  function show(at) {
    shown = true;
    lastFocus = document.activeElement;
    // Read again on every open: web fonts and an app's buttons may have
    // arrived since the launcher was drawn. Before the box is unparked, so
    // it is never seen in the old colours.
    readTheme();
    placeForOpen(at);
    overlay.classList.remove("parked");
    // Replays the rise every time it is shown, not only when it is built.
    overlay.classList.remove("shown");
    void overlay.offsetWidth;
    overlay.classList.add("shown");
    overlay.inert = false;
    overlay.removeAttribute("aria-hidden");
    markExpanded(true);
    document.addEventListener("keydown", onKey, true);
    openedAt = Date.now();
    openReported = paintedAt > 0;
    // A frame not yet up hears this when it says it is ready (`onMessage`).
    if (frameReady) tellOpen(paintedAt > 0 ? 0 : null);
    focusFrame();
  }

  /**
   * Into the frame, so the first keystroke lands in the chat. Allowed: it
   * follows the press on the launcher. The page inside puts the caret in its
   * composer itself.
   */
  function focusFrame() {
    try {
      if (frame) frame.focus();
    } catch (e) {
      /* Focus is a nicety, never a reason to fail an open. */
    }
  }

  /**
   * Tells the page it is on screen, and where the person is now — with how
   * long the open took, once known (`openMs`: 0 when the frame was warm).
   *
   * The app's own sign-in, when it gave one, goes too: it is what lets the
   * page show the workspace's own people what a build would cost. Posted to
   * our origin only, so no other window can read it.
   */
  function tellOpen(openMs) {
    var message = whereNow();
    message.type = "avokaido:open";
    if (openMs !== null) message.openMs = Math.max(0, Math.round(openMs));
    // The look and the shape before the open, so the page draws the open in
    // the right colours and corners rather than repainting after it.
    tellTheme();
    tellLayout();
    // What the box may run here, as of this open — without `run`, which never
    // leaves this page. No key at all when the app registered none.
    if (actions.length) message.actions = describeActions(actions);
    // What it may look up here, as of this open — never `get`.
    if (facts.length) message.facts = describeActions(facts);
    // Whether the box may read and act on this page; absent from an older
    // script, which a chat takes as no.
    message.pageAgent = pageAgent;
    // Back after a step that took the page somewhere: the chat carries on.
    if (resumedStep != null) {
      message.resumed = { id: resumedStep };
      resumedStep = null;
    }
    postToFrame(message);
    tellIdentity();
    clearNews();
    if (user && typeof user.getIdToken === "function") {
      idTokenWithin(user.getIdToken, ID_TOKEN_WAIT_MS)
        .then(function (token) {
          if (token && shown) postToFrame({ type: "avokaido:visitor", token: token });
        })
        .catch(function () {});
    }
  }

  /**
   * The app's visitor token, to the chat — on every open, so a token that
   * expired since the last one is asked for afresh, and when `identify()`
   * changes who is signed in while the box is open. `null` when nobody is:
   * the chat then forgets the last one.
   */
  function tellIdentity() {
    var asked = user;
    identityTokenOf(asked, ID_TOKEN_WAIT_MS)
      .then(function (token) {
        if (asked !== user || !shown) return;
        postToFrame({ type: "avokaido:identity", identityToken: token || null });
      })
      .catch(function () {});
  }

  function postToFrame(message) {
    try {
      if (frame && frame.contentWindow) frame.contentWindow.postMessage(message, origin);
    } catch (e) {
      /* A frame mid-navigation; the next open says it again. */
    }
  }

  /** The launcher says whether its box is open, for a screen reader. */
  function markExpanded(on) {
    var el = root && root.querySelector(".launcher");
    if (el) el.setAttribute("aria-expanded", on ? "true" : "false");
  }

  /**
   * Closes, and says why in the event the host page can listen for.
   *
   * `avokaido:closed` rather than nothing, because a customer wanting to know
   * whether anybody used the thing should not have to instrument our iframe.
   * `reason` distinguishes a suggestion that was sent from one abandoned, which
   * is the only distinction worth anything in that number.
   */
  function close(reason) {
    if (!shown) return;
    shown = false;
    unpoint();
    endPick({ cancelled: true });
    tuck(false);
    // Cancels any capture restore still pending, so a timer cannot fire against
    // a box that has since been reopened and put it back to transparent.
    duck(false);
    // A preview does not outlive the box it was shown in: the next open is
    // the dock as it was before the page asked for the panel, with no scrim
    // left over a page nobody is looking at a preview on.
    widen(false);
    document.removeEventListener("keydown", onKey, true);
    // KEPT FOR THE NEXT OPEN, out of sight and holding no connection — so
    // reopening is instant and the conversation is where it was left. Thrown
    // away only when it is finished with: a suggestion sent (the next open
    // starts fresh), or the page asking to be closed.
    if (reason === "submitted" || reason === "page") discard();
    else park();
    markExpanded(false);
    // Focus goes back where it was. A dialog that dumps focus at the top of the
    // document leaves a keyboard user re-tabbing through the whole page.
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    lastFocus = null;
    emit("closed", { reason: reason });
  }

  /** Out of sight, unclickable, out of the tab order — and told so, so the
   *  page lets go of its connection. */
  function park() {
    if (!overlay) return;
    overlay.classList.remove("shown", "covered", "moving");
    pageDrag = null;
    overlay.classList.add("parked");
    overlay.inert = true;
    overlay.setAttribute("aria-hidden", "true");
    postToFrame({ type: "avokaido:closed" });
  }

  /** Gone: the next open builds a fresh frame. */
  function discard() {
    if (readyTimer) {
      clearTimeout(readyTimer);
      readyTimer = null;
    }
    if (overlay) overlay.remove();
    overlay = null;
    frame = null;
    frameReady = false;
    paintedAt = 0;
    anchoredBox = false;
    pageDrag = null;
    // The conversation went with the frame, and whatever was waiting in it.
    setPending(null);
    setLevel(null);
  }

  /**
   * Builds the chat ahead of the click — see `preload`. Only where the
   * launcher may show, and never twice.
   */
  function warm() {
    if (destroyed || overlay || preload === "off" || !allowed()) return;
    buildFrame(true);
  }

  /**
   * Once the launcher may show: `eager` builds now; `intent` waits for the
   * page to go quiet for a few seconds (the launcher's own pointer, focus
   * and touch are wired where it is drawn). Not on a page asking to save
   * data, and not while the tab is in the background.
   */
  var armed = false;
  function armPreload() {
    if (armed || destroyed || preload === "off") return;
    armed = true;
    if (preload === "eager") {
      warm();
      return;
    }
    if (launcher === "none") return;
    var idle = null;
    var onVisible = function () {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(idle);
      idle = setTimeout(function () {
        var later =
          window.requestIdleCallback || function (fn) { return setTimeout(fn, 1); };
        later(function () {
          var saving = navigator.connection && navigator.connection.saveData;
          if (!saving) warm();
        });
      }, IDLE_WARM_MS);
    };
    // A page opened in a background tab waits until it is looked at: building
    // a chat for a tab nobody is on is a download for nothing, and checking
    // once and giving up would never build it at all.
    document.addEventListener("visibilitychange", onVisible);
    onVisible();
    teardown.push(function () {
      clearTimeout(idle);
      document.removeEventListener("visibilitychange", onVisible);
    });
  }

  /**
   * Going transparent for the moment a screenshot is taken.
   *
   * THE BOX IS ON TOP OF THE THING BEING PHOTOGRAPHED. A capture of the current
   * tab includes this conversation sitting over the page somebody opened it to
   * describe, which is the least useful screenshot it is possible to take. The
   * page inside asks for this immediately before it draws its frame and asks
   * for it back afterwards, on every path — including the ones where the
   * capture failed.
   *
   * OPACITY RATHER THAN VISIBILITY OR DISPLAY. Both of the others stop the
   * frame being rendered, and a cross-origin frame that is not being rendered
   * has its animation frames throttled and, with `display`, its layout torn
   * down and rebuilt — either of which can stall or reflow the very capture
   * this is meant to help. A transparent frame is still painted, still ticking,
   * and still absent from the picture.
   */
  var unduck = null;

  function duck(on) {
    if (unduck) {
      clearTimeout(unduck);
      unduck = null;
    }
    if (!overlay) return;
    overlay.style.opacity = on ? "0" : "";
    // It is invisible; it must not still be catching clicks meant for the page
    // underneath it.
    overlay.style.pointerEvents = on ? "none" : "";
    // A preview's scrim goes with it, or the picture is of a dimmed page.
    // Hidden too, not only transparent: nothing is painted in the scrim, and
    // WebKit hit-tests a transparent full-screen box (see `.dock.parked`).
    if (scrim) {
      scrim.style.opacity = overlay.style.opacity;
      scrim.style.pointerEvents = overlay.style.pointerEvents;
      scrim.style.visibility = on ? "hidden" : "";
    }
    if (on) {
      // NEVER STUCK INVISIBLE. If the framed page dies between the two
      // messages — a crash, a reload, a browser that killed the capture — the
      // customer is left with a transparent hole where their widget was, and
      // no way to know it is there. The timer is the only thing on this side
      // that can notice.
      unduck = setTimeout(function () {
        duck(false);
      }, 6000);
    }
  }

  /**
   * Growing for the console and shrinking back for the conversation.
   *
   * ASKED FOR, NOT DECIDED. The page inside is the only half that knows
   * whether somebody is reading a transcript or a list of runs, and this half
   * is the only one that can act on it: a cross-origin frame cannot resize the
   * element that holds it.
   *
   * THE POSITION IS RE-CLAMPED, and skipping that was the whole of the first
   * version's bug. A box dragged to the bottom right sits at a left/top that
   * was legal at 384 pixels wide; growing it to 768 pushes half of it past the
   * edge of the window, including the close button — with no way back, because
   * the grip went with it. `placeAt` clamps, so this is one call and not a
   * calculation.
   *
   * Harmless on an old page that never sends either message, and harmless on a
   * new page framed by an old widget: the console renders in 384 pixels, which
   * is the width it is written for.
   */
  function resize(wide) {
    if (!overlay) return;
    overlay.classList.toggle("wide", wide);
    // A size somebody chose is the conversation's: the console asks for its
    // own room, and gets the chosen size back when it lets go.
    if (wide) {
      overlay.style.width = "";
      overlay.style.height = "";
    } else {
      applyRememberedSize(overlay);
    }
    // After the class has taken effect, so the clamp measures the new size
    // rather than the one being left behind.
    requestAnimationFrame(function () {
      if (!overlay) return;
      // Only a box somebody has moved: an undragged one is positioned by the
      // corner classes, and giving it a left/top here would tear it out of
      // its corner the first time the console opened. Nor under a preview's
      // panel, which is what would be measured: `widen` clamps on its way out.
      if (!overlay.style.left || overlay.classList.contains("panel")) return;
      placeAt(
        overlay,
        parseFloat(overlay.style.left),
        parseFloat(overlay.style.top)
      );
    });
  }

  /**
   * The whole-window panel for a preview of the change, and back.
   *
   * ASKED FOR, LIKE THE CONSOLE'S ROOM, and for the same reason: only the page
   * knows a preview is showing, and only this half can make the box bigger.
   * `avokaido:wide` while it is up, `avokaido:narrow` when it goes.
   *
   * LAID OVER THE BOX, NOT IN PLACE OF IT. The panel is a class whose rules
   * win over everything the box carries, and nothing the box carries is
   * touched — so narrowing is taking the class off, and the box that comes
   * back is the one that was there: the conversation's size or the console's,
   * in its corner or wherever it had been dragged. Including an `expand` or a
   * `collapse` the page sent while the preview was up, which lands underneath
   * and is what is shown when it goes.
   *
   * ONLY WHILE SHOWN. A scrim over the page with a parked box above it is a
   * dimmed page nobody can find the reason for, and nothing on it closes.
   * Narrowing is never refused: it is how the state is put right.
   *
   * On a phone the box is the whole screen already, and the panel is too —
   * see the stylesheet — so there it changes nothing anybody can see, and
   * narrowing still takes the class away.
   */
  function widen(on) {
    if (on) {
      if (!overlay || !shown) return;
      overlay.classList.add("panel");
      if (!scrim) {
        scrim = document.createElement("div");
        scrim.className = "scrim";
        // Asked for in the middle of a screenshot, it starts out ducked too.
        scrim.style.opacity = overlay.style.opacity;
        scrim.style.pointerEvents = overlay.style.pointerEvents;
        scrim.style.visibility = overlay.style.opacity === "0" ? "hidden" : "";
        root.appendChild(scrim);
      }
      return;
    }
    if (scrim) {
      scrim.remove();
      scrim = null;
    }
    if (!overlay || !overlay.classList.contains("panel")) return;
    // BACK IN ONE FRAME, not eased from the whole window down. The box jumps
    // from filling the window to its corner either way, and the clamp below
    // has to measure the box that came back — mid-transition it would
    // measure most of the panel, and push a box at the right of the window
    // left by the difference.
    overlay.style.transition = "none";
    overlay.classList.remove("panel");
    void overlay.offsetWidth;
    overlay.style.transition = "";
    // The window may have changed while the panel was up.
    reclamp();
  }

  /**
   * Moving the box, and remembering where it was put.
   *
   * IT COVERED THE THING IT WAS ASKING ABOUT. A docked corner is better than a
   * centred lightbox, but a corner is still somewhere, and on a page with a
   * left-hand nav the left corner is over the nav. Rather than guess a better
   * corner for every customer's layout, let the person move it — they can see
   * what is underneath and we cannot.
   *
   * Positioned by left/top once dragged, so the corner classes stop applying.
   * Clamped to the viewport on every move and again on open: a box dragged to
   * the edge of a wide window and reopened on a laptop would otherwise be
   * remembered somewhere off-screen, with no way to get it back.
   */
  var STORE_KEY = "avokaido.ideas.pos";

  function clamp(left, top, el) {
    var w = el.offsetWidth || 384;
    var h = el.offsetHeight || 588;
    // A strip of the box always stays reachable; the grip is at its top, so
    // the top edge is the part that must never go under the viewport.
    return {
      left: Math.min(Math.max(left, 8), Math.max(8, window.innerWidth - w - 8)),
      top: Math.min(Math.max(top, 8), Math.max(8, window.innerHeight - h - 8)),
    };
  }

  function placeAt(el, left, top) {
    var at = clamp(left, top, el);
    el.style.left = at.left + "px";
    el.style.top = at.top + "px";
    el.style.right = "auto";
    el.style.bottom = "auto";
    el.classList.add("placed");
    return at;
  }

  /** Where the person last put the box, or null. */
  function rememberedPlace() {
    var saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    } catch (e) {
      /* A browser with storage blocked simply does not remember. */
    }
    if (!saved || typeof saved.left !== "number") return null;
    return saved;
  }

  // NOT CALLED ON OPEN any more: every open starts in the corner by the
  // launcher (see `placeForOpen`), so a drag lasts until the box is closed.
  function placeRemembered(el) {
    // Read before the element is measurable, so the clamp runs again on the
    // first frame — offsetWidth is 0 until it is in the document.
    var saved = rememberedPlace();
    if (!saved) return;
    requestAnimationFrame(function () {
      // Not over a box opened under a menu item in the meantime: that open
      // placed it, and this frame was queued before it.
      if (el.isConnected && !(el === overlay && anchoredBox)) {
        placeAt(el, saved.left, saved.top);
      }
    });
  }

  function startDrag(event) {
    // Left button only, and never a second drag on top of a running one.
    if (event.button !== 0 || !overlay) return;
    event.preventDefault();

    var box = overlay.getBoundingClientRect();
    var grabX = event.clientX - box.left;
    var grabY = event.clientY - box.top;
    overlay.classList.add("dragging");

    function move(e) {
      placeAt(overlay, e.clientX - grabX, e.clientY - grabY);
    }
    function drop(e) {
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerup", drop, true);
      document.removeEventListener("pointercancel", drop, true);
      if (!overlay) return;
      overlay.classList.remove("dragging");
      var at = placeAt(overlay, e.clientX - grabX, e.clientY - grabY);
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(at));
      } catch (err) {
        /* Not remembering is a smaller problem than throwing while dropping. */
      }
    }

    // Capture, on the document: the pointer leaves the grip almost
    // immediately and everything after that would otherwise go to whatever
    // it is over — including the host page's own handlers.
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerup", drop, true);
    document.addEventListener("pointercancel", drop, true);
  }

  /**
   * Moving the box by the page's own header, `avokaido:grip`.
   *
   * THE HEADER IS THE PAGE'S NOW — its tabs, More and × — so our invisible
   * grip over it had to go (see `own-chrome`), and with it the only way to
   * hold the box. The page measures the drag instead and reports it:
   * `start`, then `move`s and an `end`, each with `dx`, `dy` in screen pixels
   * since the press. Screen pixels because the frame moves under the pointer
   * as the box does — a position measured inside it would chase its own tail
   * — and the screen does not move.
   *
   * THE SAME DRAG AS OURS from there: the box's place at the press plus the
   * distance, clamped by `placeAt` on every move, remembered on the drop.
   * Not under a preview's panel, which is not somewhere a box was put, and
   * not on a full screen, where there is nowhere to move it. A number that
   * is not a number moves nothing.
   *
   * AND THEN THIS PAGE FOLLOWS THE POINTER ITSELF, when the page says where
   * the press was (`sx`, `sy`, screen pixels — chats from 1.17.1 on). Every
   * step that came through the frame waited for the chat: its main thread is
   * busy drawing, so the moves arrived late and in bursts — measured on
   * Courtside, gaps of 35 to 65 ms between steps that should be 19 apart —
   * and the box lagged and stuttered behind the pointer. So at the start the
   * frame stops taking the pointer (`.dock.taken`), the moves come to this
   * document as they do for our own grip and the resize, and the box follows
   * the pointer on the frame it moves in. The frame's own reports are then
   * late copies and are ignored. A browser that keeps the pointer with the
   * frame anyway still has them: until this document hears a move of its
   * own, the frame's reports move the box as before.
   */
  var pageDrag = null; // { left, top } of the box at the press, and `following`

  function pageGrip(data) {
    var phase = data.phase;
    var dx = data.dx;
    var dy = data.dy;
    var sane = typeof dx === "number" && typeof dy === "number" && isFinite(dx) && isFinite(dy);
    var stuck = !overlay || !shown || overlay.classList.contains("panel") || fullScreen();
    if (phase === "start") {
      pageDrag = null;
      if (stuck) return;
      var box = overlay.getBoundingClientRect();
      pageDrag = { left: box.left, top: box.top, following: false };
      overlay.classList.add("moving");
      var sx = data.sx;
      var sy = data.sy;
      if (typeof sx === "number" && typeof sy === "number" && isFinite(sx) && isFinite(sy)) {
        followPointer(pageDrag, sx, sy);
      }
      return;
    }
    if (!pageDrag) return;
    // This page has the pointer: what the frame says now is a late copy.
    if (pageDrag.following) return;
    if (phase === "move") {
      if (sane && !stuck) placeAt(overlay, pageDrag.left + dx, pageDrag.top + dy);
      return;
    }
    if (phase !== "end") return;
    var began = pageDrag;
    pageDrag = null;
    if (overlay) overlay.classList.remove("moving", "taken");
    if (!sane || stuck) return;
    var at = placeAt(overlay, began.left + dx, began.top + dy);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(at));
    } catch (err) {
      /* Not remembering is a smaller problem than throwing while dropping. */
    }
  }

  /**
   * The box follows the pointer from this document — see `pageGrip`. `sx`,
   * `sy` are where the press was, on the screen; the box goes where it was
   * plus the distance since, exactly as the frame would have reported it,
   * only without waiting for the frame.
   */
  function followPointer(drag, sx, sy) {
    overlay.classList.add("taken");
    function to(e) {
      return placeAt(overlay, drag.left + e.screenX - sx, drag.top + e.screenY - sy);
    }
    function move(e) {
      if (pageDrag !== drag || !overlay) return;
      drag.following = true;
      to(e);
    }
    function drop(e) {
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerup", drop, true);
      document.removeEventListener("pointercancel", drop, true);
      if (pageDrag !== drag) return;
      pageDrag = null;
      if (!overlay) return;
      overlay.classList.remove("moving", "taken");
      // Let go before this page heard a single move: nothing moved here.
      if (!drag.following) return;
      var at = to(e);
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(at));
      } catch (err) {
        /* Not remembering is a smaller problem than throwing while dropping. */
      }
    }
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerup", drop, true);
    document.addEventListener("pointercancel", drop, true);
  }

  /**
   * Resizing the box, and remembering the size.
   *
   * A FIXED 384 BY 588 WAS RIGHT FOR NOBODY IN PARTICULAR. A long answer wants
   * a taller box, a wide screen has room for a wider one, and somebody with
   * their browser zoomed in wants it smaller so the page they are describing
   * is still there. Only the person can say which, so they drag an edge.
   *
   * The box is taken out of its corner and placed by left/top for the
   * duration, like a drag, so every edge can move. Clamped every move: never
   * smaller than [MIN_W] by [MIN_H] (the conversation stops being one), never
   * past the window less a margin. The size is remembered per host page, as
   * the position is, and fitted to the window again whenever it changes.
   */
  var SIZE_KEY = "avokaido.ideas.size";
  var SIZERS = ["n", "s", "w", "e", "nw", "sw", "se"];
  var MIN_W = 300;
  var MIN_H = 380;
  var MARGIN = 8;
  var KEY_STEP = 24;

  function sizeLimits() {
    return {
      w: Math.max(MIN_W, window.innerWidth - 2 * MARGIN),
      h: Math.max(MIN_H, window.innerHeight - 2 * MARGIN),
    };
  }

  function clampSize(w, h) {
    var max = sizeLimits();
    return {
      w: Math.round(Math.min(Math.max(w, MIN_W), max.w)),
      h: Math.round(Math.min(Math.max(h, MIN_H), max.h)),
    };
  }

  function applyRememberedSize(el) {
    var saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(SIZE_KEY) || "null");
    } catch (e) {
      /* A browser with storage blocked simply does not remember. */
    }
    if (!saved || typeof saved.w !== "number" || typeof saved.h !== "number") {
      el.style.width = "";
      el.style.height = "";
      return;
    }
    var size = clampSize(saved.w, saved.h);
    el.style.width = size.w + "px";
    el.style.height = size.h + "px";
  }

  /** A remembered size the window has since grown too small for. */
  function fitSize(el) {
    if (!el.style.width) return;
    var size = clampSize(parseFloat(el.style.width), parseFloat(el.style.height));
    el.style.width = size.w + "px";
    el.style.height = size.h + "px";
  }

  /**
   * The box after moving the [dir] edges by [dx], [dy] from [start], kept
   * whole inside the window. The opposite edges stay where they were.
   */
  function resized(start, dir, dx, dy) {
    var max = sizeLimits();
    var left = start.left;
    var top = start.top;
    var w = start.width;
    var h = start.height;
    var right = start.left + start.width;
    var bottom = start.top + start.height;
    if (dir.indexOf("e") >= 0) w = start.width + dx;
    if (dir.indexOf("w") >= 0) w = start.width - dx;
    if (dir.indexOf("s") >= 0) h = start.height + dy;
    if (dir.indexOf("n") >= 0) h = start.height - dy;
    w = Math.min(Math.max(w, MIN_W), max.w);
    h = Math.min(Math.max(h, MIN_H), max.h);
    if (dir.indexOf("w") >= 0) left = right - w;
    if (dir.indexOf("n") >= 0) top = bottom - h;
    // Pulled past the window: the moving edge stops at the margin, and the
    // size gives way rather than the opposite edge.
    if (left < MARGIN) {
      if (dir.indexOf("w") >= 0) w -= MARGIN - left;
      left = MARGIN;
    }
    if (top < MARGIN) {
      if (dir.indexOf("n") >= 0) h -= MARGIN - top;
      top = MARGIN;
    }
    if (left + w > window.innerWidth - MARGIN) w = window.innerWidth - MARGIN - left;
    if (top + h > window.innerHeight - MARGIN) h = window.innerHeight - MARGIN - top;
    return {
      left: Math.round(left),
      top: Math.round(top),
      w: Math.round(Math.max(w, Math.min(MIN_W, max.w))),
      h: Math.round(Math.max(h, Math.min(MIN_H, max.h))),
    };
  }

  function setBox(box) {
    overlay.style.width = box.w + "px";
    overlay.style.height = box.h + "px";
    overlay.style.left = box.left + "px";
    overlay.style.top = box.top + "px";
    overlay.style.right = "auto";
    overlay.style.bottom = "auto";
    overlay.classList.add("placed");
  }

  function rememberBox(box) {
    try {
      // The console's wide box is its own; only the conversation's is kept.
      if (!overlay.classList.contains("wide")) {
        localStorage.setItem(SIZE_KEY, JSON.stringify({ w: box.w, h: box.h }));
      }
      localStorage.setItem(STORE_KEY, JSON.stringify({ left: box.left, top: box.top }));
    } catch (err) {
      /* Not remembering is a smaller problem than throwing while resizing. */
    }
  }

  function startResize(event, dir) {
    if (event.button !== 0 || !overlay) return;
    event.preventDefault();
    event.stopPropagation();
    var r = overlay.getBoundingClientRect();
    var start = { left: r.left, top: r.top, width: r.width, height: r.height };
    var x0 = event.clientX;
    var y0 = event.clientY;
    overlay.classList.add("sizing");
    setBox({ left: start.left, top: start.top, w: start.width, h: start.height });

    function move(e) {
      setBox(resized(start, dir, e.clientX - x0, e.clientY - y0));
    }
    function drop(e) {
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerup", drop, true);
      document.removeEventListener("pointercancel", drop, true);
      if (!overlay) return;
      overlay.classList.remove("sizing");
      var box = resized(start, dir, e.clientX - x0, e.clientY - y0);
      setBox(box);
      rememberBox(box);
    }
    // Capture, on the document, for the same reason as the drag.
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerup", drop, true);
    document.addEventListener("pointercancel", drop, true);
  }

  /** The top-left corner by keyboard: left and up grow, right and down shrink. */
  function onSizerKey(event) {
    var step = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    }[event.key];
    if (!step || !overlay) return;
    event.preventDefault();
    var r = overlay.getBoundingClientRect();
    var box = resized(
      { left: r.left, top: r.top, width: r.width, height: r.height },
      "nw",
      step[0],
      step[1]
    );
    setBox(box);
    rememberBox(box);
  }

  /**
   * Moving the launcher to another corner.
   *
   * A CORNER IS A GUESS about somebody else's layout. On a page with a dark
   * left-hand nav, bottom-left is a green button on a green sidebar, sitting
   * over the account menu. So the person can move it: hold it and drag.
   *
   * CORNERS ONLY. It follows the pointer freely while held and, let go, glides
   * to the nearest corner. A button left in the middle of a page is over
   * whatever that page puts in its middle, and the dock is laid out to open
   * above a corner — so a corner is the only place either of them belongs.
   * Settling into the corner CLASSES, not a left/top, means it stays in its
   * corner as the window resizes without any clamping of its own.
   *
   * A PRESS IS STILL A PRESS. Nothing moves until the pointer has travelled
   * [DRAG_SLOP] pixels, so a click with a shaky hand still opens the box, and
   * the click that ends a real drag is swallowed rather than opening it.
   * Measured in pixels rather than as a long-press timer, because a timer is a
   * wait on every drag and a mouse user has no reason to expect one.
   *
   * The dock moves with it. It opens above its launcher's corner, so a box
   * the person had dragged elsewhere is forgotten along with the old corner.
   */
  var CORNER_KEY = "avokaido.ideas.corner";
  var CORNER_GAP = 24; // the corner classes' offset — see the stylesheet
  var DRAG_SLOP = 5;
  var launcherDragged = false;

  function rememberedCorner() {
    try {
      var saved = localStorage.getItem(CORNER_KEY);
      return CORNERS.indexOf(saved) < 0 ? null : saved;
    } catch (e) {
      return null; // A browser with storage blocked simply does not remember.
    }
  }

  function startLauncherDrag(event) {
    if (event.button !== 0) return;
    var button = event.currentTarget;
    if (button.classList.contains("settling")) return; // still gliding
    var box = button.getBoundingClientRect();
    var startX = event.clientX;
    var startY = event.clientY;
    var grabX = startX - box.left;
    var grabY = startY - box.top;
    var moved = false;

    function move(e) {
      if (!moved) {
        var dx = e.clientX - startX;
        var dy = e.clientY - startY;
        if (dx * dx + dy * dy < DRAG_SLOP * DRAG_SLOP) return;
        moved = true;
        button.classList.add("dragging");
        // The dock's frame would swallow the pointer as it crosses it,
        // exactly as it would during a drag of the dock itself.
        if (overlay) overlay.classList.add("dragging");
      }
      placeAt(button, e.clientX - grabX, e.clientY - grabY);
    }
    function drop() {
      document.removeEventListener("pointermove", move, true);
      document.removeEventListener("pointerup", drop, true);
      document.removeEventListener("pointercancel", drop, true);
      if (!moved) return; // never left the slop: a press, and the click opens
      button.classList.remove("dragging");
      if (overlay) overlay.classList.remove("dragging");
      // Up to the click this drag is about to produce, and no further: a
      // flag left standing would eat the next press, a keyboard's included.
      launcherDragged = true;
      setTimeout(function () {
        launcherDragged = false;
      }, 0);
      settleInCorner(button, nearestCorner(button));
    }

    // Capture, on the document, for the same reason as the dock's drag.
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerup", drop, true);
    document.addEventListener("pointercancel", drop, true);
  }

  /** Whichever corner the middle of the launcher is closest to. */
  function nearestCorner(el) {
    var b = el.getBoundingClientRect();
    var view = document.documentElement;
    var top = b.top + b.height / 2 < view.clientHeight / 2;
    var left = b.left + b.width / 2 < view.clientWidth / 2;
    return (top ? "top-" : "bottom-") + (left ? "left" : "right");
  }

  /**
   * The glide, then the handover to the corner class.
   *
   * Animated as left/top, because the drag leaves it positioned by left/top
   * and a transition cannot run from `left` to `right`. Measured against the
   * layout viewport (`clientWidth`), which is what `right: 24px` is measured
   * against too — `innerWidth` counts the scrollbar, and would end the glide
   * a scrollbar's width from where the class then puts it.
   */
  function settleInCorner(button, to) {
    var view = document.documentElement;
    var left =
      to.indexOf("left") > 0 ? CORNER_GAP : view.clientWidth - button.offsetWidth - CORNER_GAP;
    var top =
      to.indexOf("top") === 0 ? CORNER_GAP : view.clientHeight - button.offsetHeight - CORNER_GAP;

    var from = corner;
    corner = to;
    try {
      localStorage.setItem(CORNER_KEY, to);
      if (to !== from) localStorage.removeItem(STORE_KEY);
    } catch (err) {
      /* Not remembering is a smaller problem than throwing while dropping. */
    }
    if (overlay && to !== from) {
      overlay.classList.remove(from);
      overlay.classList.add(to);
      overlay.style.left = overlay.style.top = "";
      overlay.style.right = overlay.style.bottom = "";
    }

    button.classList.add("settling");
    button.style.left = left + "px";
    button.style.top = top + "px";

    var finished = false;
    function done() {
      if (finished) return;
      finished = true;
      button.removeEventListener("transitionend", onEnd);
      clearTimeout(timer);
      button.classList.remove("settling", from);
      button.classList.add(to);
      button.style.left = button.style.top = "";
      button.style.right = button.style.bottom = "";
    }
    function onEnd(e) {
      if (e.propertyName === "left" || e.propertyName === "top") done();
    }
    button.addEventListener("transitionend", onEnd);
    // For everywhere the transition never runs: reduced motion, a drop that
    // is already in its corner, a tab hidden mid-glide.
    var timer = setTimeout(done, 400);
  }

  /**
   * Re-clamping when the WINDOW changes, not just when the box does.
   *
   * The gap the other three clamps leave. A dock dragged to the right-hand edge
   * of a wide window sits at a left/top that was legal then; narrow the window,
   * rotate the phone, or open a devtools panel, and half of it — including the
   * close button and the grip — is outside the viewport, with no way to get it
   * back because the grip went with it. The remembered position makes it
   * permanent across reloads.
   *
   * Only a box somebody has moved: an undragged one is positioned by the corner
   * classes and reflows on its own. And not under a preview's panel, which is
   * what the clamp would measure: a box at the right of a wide window would be
   * moved to fit the window-sized panel, and come back from `narrow` somewhere
   * nobody put it. `widen` clamps again on the way out.
   */
  function reclamp() {
    if (overlay) fitSize(overlay);
    if (!overlay || !overlay.style.left || overlay.classList.contains("panel")) return;
    placeAt(
      overlay,
      parseFloat(overlay.style.left),
      parseFloat(overlay.style.top)
    );
  }

  function onWindowResize() {
    reclamp();
  }
  function onOrientationChange() {
    requestAnimationFrame(reclamp);
  }
  window.addEventListener("resize", onWindowResize);

  /**
   * PINCH ZOOM MOVES THE VISIBLE PART, NOT THE WINDOW (AVO-912). Ctrl/Cmd +
   * scroll shrinks the window, and the rules above follow it; a pinch (or a
   * trackpad's) only magnifies a piece of the page, and `position: fixed` stays
   * on the unmagnified window — so the box and its launcher ended up outside
   * the part of the screen anybody could see. While pinched, the host is
   * sized as the window, moved onto the visible part and scaled back down to
   * it: its fixed children are then laid out in that box, and every corner,
   * clamp and size limit above lands inside what is on screen. Clicks go
   * through the host to the page; only the launcher and the box take them.
   * Unpinched, the host is left exactly as it was before.
   */
  var vv = window.visualViewport || null;
  function followVisualViewport() {
    if (!host || !vv) return;
    var scale = vv.scale || 1;
    if (Math.abs(scale - 1) < 0.01) {
      host.style.transform = "";
      host.style.transformOrigin = "";
      host.style.width = "0";
      host.style.height = "0";
      host.style.pointerEvents = "";
      return;
    }
    host.style.width = window.innerWidth + "px";
    host.style.height = window.innerHeight + "px";
    host.style.pointerEvents = "none";
    host.style.transformOrigin = "0 0";
    host.style.transform =
      "translate(" + vv.offsetLeft + "px," + vv.offsetTop + "px) scale(" + 1 / scale + ")";
  }
  if (vv) {
    vv.addEventListener("resize", followVisualViewport);
    vv.addEventListener("scroll", followVisualViewport);
    followVisualViewport();
    teardown.push(function () {
      vv.removeEventListener("resize", followVisualViewport);
      vv.removeEventListener("scroll", followVisualViewport);
    });
  }
  // Rotation on iOS reports the new size a frame late, so the resize event
  // above can clamp against the dimensions being left behind.
  window.addEventListener("orientationchange", onOrientationChange);
  teardown.push(function () {
    window.removeEventListener("resize", onWindowResize);
    window.removeEventListener("orientationchange", onOrientationChange);
  });

  function onKey(event) {
    if (event.key === "Escape") {
      event.stopPropagation();
      close("escape");
    }
  }

  /**
   * Fires `avokaido:<name>` on the document. Returns false only when the
   * event was [cancelable] and the page called `preventDefault()`.
   */
  function emit(name, detail, cancelable) {
    try {
      return document.dispatchEvent(
        new CustomEvent("avokaido:" + name, {
          detail: detail || {},
          cancelable: cancelable === true,
        })
      );
    } catch (e) {
      /* A host page with a broken CustomEvent polyfill is not our problem to
         crash over — the widget still works without the notification. */
      return true;
    }
  }

  /**
   * "See it now" under a build that went live: `avokaido:reload` from the
   * chat. See [makeReloader]; the build served now is read from this page's
   * own address, same origin, so the header is readable without CORS.
   */
  var reloadFor = makeReloader({
    announce: function (detail) {
      return emit("reload", detail, true);
    },
    tell: function (message) {
      postToFrame(message);
    },
    served: function () {
      return fetch(location.href, {
        method: "HEAD",
        cache: "no-store",
        credentials: "same-origin",
      }).then(function (response) {
        return response.headers.get("X-Avo-Build");
      });
    },
    reload: function () {
      location.reload();
    },
    setTimeout: function (fn, ms) {
      return setTimeout(fn, ms);
    },
    clearTimeout: function (t) {
      clearTimeout(t);
    },
  });
  teardown.push(reloadFor.cancel);

  /**
   * A BUTTON UNDER AN ANSWER, PRESSED: take this page to `path`.
   *
   * The chat answers questions about this app from the app's own guide, and
   * offers its pages as buttons. Pressed, it asks for the page here, because
   * only this script may move it. ONLY A PLAIN PATH ON THIS SITE: the chat made
   * it from the app's guide, but this is the page that moves, so it is
   * checked again — no other site, no `javascript:`, nothing to fill in.
   *
   * The app gets the first word. `avokaido:navigate` is cancelable: an app that
   * routes itself calls `preventDefault()` and takes `event.detail.path` to
   * its router, and the box stays open. Otherwise the browser goes there, and
   * the box opens again on the page it lands on ([REOPEN_KEY]). Either way the
   * chat is told it went (`avokaido:navigated`), so it does not move the page
   * itself as it does for a widget from before this.
   */
  function navigateFor(data) {
    var path = data && typeof data.path === "string" ? data.path : "";
    var id = data && typeof data.id === "number" ? data.id : 0;
    if (!isPlainPath(path)) return;
    postToFrame({ type: "avokaido:navigated", id: id });
    routeTo(path, null);
  }

  /**
   * TAKES THE PAGE TO [path] WITHOUT LOADING IT AGAIN, WHEREVER IT CAN. A full
   * load throws away what the person has open, and a single-page app — every
   * Flutter app, most React and Vue ones — starts again from nothing, which
   * reads as the site crashing. In order:
   *
   *   1. The app's own router: a cancelable `avokaido:navigate` on the page,
   *      which an app that routes itself takes with `preventDefault()` (the
   *      Dart package's `onNavigate`).
   *   2. In place. A hash-routed app (`/#/calendar`) by its hash; any other by
   *      the history API, then `popstate`, which every single-page router
   *      follows for the back button. Then it is checked: when nothing on the
   *      page changed within the moment a router takes, the app did not
   *      follow, and the browser goes there after all. A Flutter page whose
   *      accessibility is off changes nothing a script can see, so for one it
   *      is taken as followed.
   *   3. A full load, with the note that opens the box again on the page it
   *      lands on ([REOPEN_KEY]), carrying [stepId] for a step.
   */
  var ROUTE_WAIT_MS = 800;

  function routeTo(path, stepId) {
    var routed = false;
    try {
      routed = !document.dispatchEvent(
        new CustomEvent("avokaido:navigate", { detail: { path: path }, cancelable: true }),
      );
    } catch (e) {
      /* No CustomEvent: in place, below. */
    }
    if (routed) return;
    var full = function () {
      leaveReopen(stepId);
      location.assign(path);
    };
    if (/^#\//.test(location.hash)) {
      location.hash = "#" + path;
      return;
    }
    var canvas = flutterState(document) === "off";
    var changed = false;
    var watch = null;
    try {
      if (!canvas && typeof MutationObserver !== "undefined") {
        watch = new MutationObserver(function (records) {
          for (var i = 0; i < records.length; i++) {
            if (!host || !host.contains(records[i].target)) changed = true;
          }
        });
        watch.observe(document.body, { childList: true, subtree: true, characterData: true });
      }
      history.pushState(null, "", path);
      window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
    } catch (e) {
      if (watch) watch.disconnect();
      full();
      return;
    }
    if (canvas || !watch) return;
    setTimeout(function () {
      watch.disconnect();
      if (!changed) full();
    }, ROUTE_WAIT_MS);
  }

  /**
   * THE PAGE, READ — after asking a Flutter app to switch its accessibility
   * on, when it is off. Only the app can (a script's click does not count):
   * `avokaido:read-request` on the document is the ask, which the Dart
   * package answers with the app's `onReadRequest`. It is given a moment;
   * a page still unreadable then is read as such (`UNREADABLE_FLUTTER`).
   *
   * A PAGE STILL LOADING IS GIVEN A MOMENT TOO (AVO-1222, `pageBusy`): read
   * once what it marks busy is gone, or as it is after [BUSY_WAIT_MS]. Both
   * waits together stay inside the chat's own wait for a reading (four
   * seconds, `kPageReadWait` in cloud_services' `idea_embed.dart`).
   */
  var READ_WAIT_MS = 1500;
  var BUSY_WAIT_MS = 2000;

  function readSoon() {
    var hands = handsNow();
    var canvas = flutterState(document) === "off";
    if (!canvas && !pageBusy(document, host)) return Promise.resolve(hands.read());
    if (canvas) emit("read-request", { needs: "semantics" });
    return new Promise(function (done) {
      var started = Date.now();
      (function check() {
        var waited = Date.now() - started;
        var drawing = waited < READ_WAIT_MS && flutterState(document) === "off";
        var loading = waited < BUSY_WAIT_MS && pageBusy(document, host);
        if (!drawing && !loading) {
          // One frame more: the tree is filled in, and the page drawn, as it
          // is painted.
          setTimeout(function () {
            done(hands.read());
          }, 120);
          return;
        }
        setTimeout(check, 100);
      })();
    });
  }

  /**
   * THE VISITOR PRESSED "DO IT" IN THE CHAT: run one of the app's actions.
   *
   * The chat confirmed with the visitor before sending this; it names an
   * action the app registered and the values the model filled in. The app's
   * `run` does the work, in its own session — this script only finds it,
   * hands it the declared values (`runAction`), and posts back how it went
   * (`avokaido:acted`), always, so the chat never waits on an answer that
   * cannot come. Then `avokaido:action` on the page, for the app's own
   * measuring.
   */
  function actFor(data) {
    var id = data && typeof data.id === "number" ? data.id : 0;
    var actionId = data && typeof data.actionId === "string" ? data.actionId : "";
    runAction(actions, actionId, data && data.args).then(function (result) {
      if (destroyed) return;
      postToFrame({ type: "avokaido:acted", id: id, ok: result.ok, message: result.message });
      emit("action", { actionId: actionId, args: result.args, ok: result.ok });
    });
  }

  /**
   * BACK WHERE THE BUTTON TOOK THEM. A page [navigateFor] sent somewhere with
   * a plain navigation is a new page, and this script starts again on it with
   * the box shut. The note left before going says to open it — once, and only
   * within a minute, so a note from a navigation that never happened opens
   * nothing later. The chat itself picks up its conversation as it does after
   * any reload.
   */
  function reopenAfterNavigate() {
    var note = readReopen();
    try {
      localStorage.removeItem(REOPEN_KEY);
    } catch (e) {
      return;
    }
    if (note.at && Date.now() - note.at < 60000) {
      // A step that took the page here: the chat is told on the open, and
      // carries on from the page it landed on.
      if (note.step != null) resumedStep = note.step;
      open();
    }
  }

  /**
   * The note left before the page goes somewhere: a time — and, since 1.23,
   * the step that sent it, as `{ at, step }`. A plain number is a note from
   * a button under an answer, or from an older script.
   */
  function readReopen() {
    var raw = null;
    try {
      raw = localStorage.getItem(REOPEN_KEY);
    } catch (e) {
      return { at: 0, step: null };
    }
    if (!raw) return { at: 0, step: null };
    if (/^\d+$/.test(raw)) return { at: Number(raw), step: null };
    try {
      var o = JSON.parse(raw);
      var step = typeof o.step === "string" || typeof o.step === "number" ? o.step : null;
      return { at: Number(o.at) || 0, step: step };
    } catch (e) {
      return { at: 0, step: null };
    }
  }

  function leaveReopen(stepId) {
    try {
      localStorage.setItem(
        REOPEN_KEY,
        stepId == null ? String(Date.now()) : JSON.stringify({ at: Date.now(), step: stepId }),
      );
    } catch (e) {
      /* Storage blocked: the box simply stays shut on the next page. */
    }
  }

  /** Takes back a note this page left, when the page did not go anywhere. */
  function takeBackReopen(stepId) {
    if (readReopen().step === stepId) {
      try {
        localStorage.removeItem(REOPEN_KEY);
      } catch (e) {
        /* Nothing to take back. */
      }
    }
  }

  /**
   * A TEST OF A FLOW STARTS OR ENDS — `avokaido:watch { on }` from the chat,
   * answered with `avokaido:watching { on }`, or `{ on: false, error: "off" }`
   * on a page that does not allow it (`debug: false`, `pageAgent: false`).
   *
   * While it runs, the problem log (`src/watch.js`) notes what went wrong on
   * this page, and whatever it noted since the last answer rides along on the
   * next `avokaido:page`, `avokaido:stepped` or `avokaido:problems` as
   * `problems: { entries, dropped }` — each entry handed over once. Ending the
   * test, closing for good or a new page drops the log and puts everything
   * it listened to back.
   */
  function watchFor(data) {
    var want = !!(data && data.on === true);
    if (want && !debug) {
      postToFrame({ type: "avokaido:watching", on: false, error: "off" });
      return;
    }
    if (want) {
      if (!problemLog) {
        problemLog = createProblemLog({ window: window, document: document, host: host, origin: origin });
        teardown.push(function () {
          problemLog.stop();
        });
      }
      problemLog.start();
    } else if (problemLog) {
      problemLog.stop();
    }
    postToFrame({ type: "avokaido:watching", on: !!(problemLog && problemLog.active()) });
  }

  /**
   * What the log noted since the chat last heard — `avokaido:problems { id }`,
   * answered with `{ id, problems }`: for a test somebody walks themselves,
   * where no step brings it along. `problems` is absent when there is nothing
   * new, or no test.
   */
  function problemsFor(data) {
    var id = data && (typeof data.id === "number" || typeof data.id === "string") ? data.id : 0;
    postToFrame(withProblems({ type: "avokaido:problems", id: id }));
  }

  /** [message] with what the problem log noted since it last went out. */
  function withProblems(message) {
    var noted = problemLog ? problemLog.take() : null;
    if (noted) message.problems = noted;
    return message;
  }

  /**
   * THE BOX READS THIS PAGE — `avokaido:read { id }` from the chat, answered
   * with `avokaido:page { id, page }` or `{ id, error }` ("off", "failed").
   * `page` is `{ text, path, title, refs }`: the outline `src/page.js`
   * makes, which the chat sends with the question. Read now, never ahead, so
   * it is the screen they are asking about.
   */
  function handsNow() {
    if (!hands) {
      hands = createPageHands({
        document: document,
        window: window,
        host: host,
        draw: point,
        navigate: function (path, stepId) {
          goTo(path, stepId);
        },
        lookUp: function (factId, args) {
          return runFact(facts, factId, args);
        },
        act: function (actionId, args) {
          return runAction(actions, actionId, args).then(function (result) {
            emit("action", { actionId: actionId, args: result.args, ok: result.ok });
            return result;
          });
        },
        ask: function (detail) {
          try {
            return document.dispatchEvent(
              new CustomEvent("avokaido:step", { detail: detail, cancelable: true }),
            );
          } catch (e) {
            return true;
          }
        },
      });
    }
    return hands;
  }

  function readFor(data) {
    var id = data && (typeof data.id === "number" || typeof data.id === "string") ? data.id : 0;
    if (!pageAgent) {
      postToFrame({ type: "avokaido:page", id: id, error: "off" });
      return;
    }
    readSoon().then(
      function (page) {
        postToFrame(withProblems({ type: "avokaido:page", id: id, page: page }));
      },
      function () {
        postToFrame({ type: "avokaido:page", id: id, error: "failed" });
      },
    );
  }

  /**
   * ONE STEP ON THIS PAGE, for the person — `avokaido:step { id, stepId?,
   * tool, ref, args, allowed }` from the chat, answered with `avokaido:stepped { id, ok,
   * message, label, confirm?, page? }`: how it went and the page as it is
   * after it, so the chat's next step is about the screen as it now is.
   *
   * `confirm` is this page saying the step waits for the person's yes
   * (`confirmFor` in `src/page.js`); the chat asks them and sends the step
   * again with `allowed: true`. Refused and waiting steps do nothing at all.
   *
   * A STEP MAY TAKE THE PAGE AWAY — a link clicked, a form sent, a page
   * gone to. The note `navigateFor` leaves is left before every click and
   * every page, carrying the step's id, and taken back if the page stays: on
   * the page it lands on the box opens again and the chat is told the step
   * it was in the middle of (`resumed` on `avokaido:open`).
   */
  function stepFor(data) {
    var id = data && (typeof data.id === "number" || typeof data.id === "string") ? data.id : 0;
    var answer = function (result, withPage) {
      if (destroyed) return;
      var message = {
        type: "avokaido:stepped",
        id: id,
        ok: result.ok,
        message: result.message,
        label: result.label || "",
      };
      if (result.confirm) message.confirm = result.confirm;
      if (result.data != null) message.data = result.data;
      if (!withPage) {
        postToFrame(withProblems(message));
        return;
      }
      readSoon().then(
        function (page) {
          message.page = page;
          postToFrame(withProblems(message));
        },
        // The step's answer still goes; the chat reads again if it needs.
        function () {
          postToFrame(withProblems(message));
        },
      );
    };
    if (!pageAgent) {
      answer({ ok: false, message: "off", label: "" }, false);
      return;
    }
    // The chat's own name for the step, kept on the note a page load
    // leaves behind, so the chat knows which one it was in the middle of.
    var stepId = data && typeof data.stepId === "string" && data.stepId.length <= 80 ? data.stepId : id;
    var step = {
      id: stepId,
      tool: data && typeof data.tool === "string" ? data.tool : "",
      ref: data && typeof data.ref === "string" ? data.ref : "",
      args: data && data.args && typeof data.args === "object" ? data.args : {},
      allowed: !!(data && data.allowed === true),
    };
    var leaves = step.tool === "click";
    // Seen to happen: the box gets out of the way of what it is about to
    // touch, and the cursor goes there first.
    var target = step.ref ? handsNow().element(step.ref) : null;
    if (target) dodge(target);
    var shows = target && (step.tool === "click" || step.tool === "type" || step.tool === "select");
    (shows ? glide(target) : Promise.resolve()).then(function () {
      if (leaves) leaveReopen(stepId);
      return handsNow().run(step);
    }).then(function (result) {
      // Long enough for the app to draw what the step changed — a menu open,
      // a row added, the next screen of a router.
      setTimeout(function () {
        if (leaves) takeBackReopen(stepId);
        answer(result, result.ok || !!result.confirm);
      }, result.ok ? settleFor(step.tool) : 0);
    });
  }

  /**
   * A STEP THAT GOES TO A PAGE: the same way a button under an answer does
   * (`navigateFor`) — the app's router first, then the browser — with the
   * step's id on the note, so the chat carries on from where it lands.
   */
  function goTo(path, stepId) {
    routeTo(path, stepId);
  }

  /**
   * POINTING AT SOMETHING ON THE PAGE: a ring around it and, when the chat
   * has a word to say about it, a note beside it. Drawn in this widget's own
   * shadow root, over the page and taking no clicks, so the person can press
   * the very thing it rings. It follows the element as the page scrolls, and
   * goes on the next step, on `avokaido:unpoint`, and when the box closes.
   * A ring with no note (a click, a typed field) fades by itself.
   */
  var ring = null;
  var ringNote = null;
  var ringTarget = null;
  var ringFrame = 0;
  var ringFade = null;

  function point(el, note) {
    unpoint();
    if (!root || !el || typeof el.getBoundingClientRect !== "function") return;
    ringTarget = el;
    if (typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
    }
    ring = document.createElement("div");
    ring.className = "agent-ring";
    ring.setAttribute("aria-hidden", "true");
    root.appendChild(ring);
    if (note) {
      ringNote = document.createElement("div");
      ringNote.className = "agent-note";
      ringNote.setAttribute("role", "status");
      ringNote.textContent = squash(note, 160);
      root.appendChild(ringNote);
    } else {
      ringFade = setTimeout(unpoint, 1600);
    }
    followRing();
  }

  function followRing() {
    if (!ring || !ringTarget) return;
    var r = ringTarget.getBoundingClientRect();
    var pad = 4;
    ring.style.left = r.left - pad + "px";
    ring.style.top = r.top - pad + "px";
    ring.style.width = r.width + pad * 2 + "px";
    ring.style.height = r.height + pad * 2 + "px";
    if (ringNote) {
      var below = r.bottom + 10 + ringNote.offsetHeight < window.innerHeight;
      var left = Math.max(8, Math.min(r.left, window.innerWidth - ringNote.offsetWidth - 8));
      ringNote.style.left = left + "px";
      ringNote.style.top = (below ? r.bottom + 10 : Math.max(8, r.top - 10 - ringNote.offsetHeight)) + "px";
    }
    if (ringTarget.isConnected === false) {
      unpoint();
      return;
    }
    ringFrame = window.requestAnimationFrame(followRing);
  }

  function reducedMotion() {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) {
      return false;
    }
  }

  /**
   * THE BOX'S CURSOR: a dot that goes to what a click or a field is about to
   * touch, so the person sees where — a quarter of a second, or at once for
   * somebody who asked for less motion. Over the page, taking no clicks.
   */
  var cursor = null;
  var cursorFade = null;

  function glide(el) {
    if (!root || !el || typeof el.getBoundingClientRect !== "function") return Promise.resolve();
    var r = el.getBoundingClientRect();
    var x = Math.round(r.left + Math.min(r.width / 2, 28));
    var y = Math.round(r.top + r.height / 2);
    if (!cursor) {
      cursor = document.createElement("div");
      cursor.className = "agent-cursor";
      cursor.setAttribute("aria-hidden", "true");
      var from = overlay ? overlay.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2 };
      cursor.style.transform = "translate(" + Math.round(from.left) + "px," + Math.round(from.top + 40) + "px)";
      root.appendChild(cursor);
      void cursor.offsetWidth;
    }
    cursor.style.transform = "translate(" + x + "px," + y + "px)";
    // Gone soon after it lands: it is drawn where the element WAS, and the
    // next step may scroll the page under it.
    if (cursorFade) clearTimeout(cursorFade);
    cursorFade = setTimeout(hideCursor, 1200);
    var still = reducedMotion();
    return new Promise(function (done) {
      setTimeout(done, still ? 0 : 260);
    });
  }

  function hideCursor() {
    if (cursorFade) clearTimeout(cursorFade);
    cursorFade = null;
    if (cursor) cursor.remove();
    cursor = null;
  }

  /**
   * TUCKED WHILE IT WORKS (`avokaido:tuck { on }` from the chat): the dock
   * shrinks to a strip that says what is happening, and a pill on the page
   * says the box is helping, with Stop. The person watches the page, not the
   * box. The dock moves out from over whatever a step touches (`dodge`), and
   * goes back to where and how big it was when the chat untucks it.
   */
  var pill = null;
  var tuckedFrom = null;

  function tuck(on) {
    if (on) {
      if (overlay && !overlay.classList.contains("tucked")) {
        tuckedFrom = {
          left: overlay.style.left,
          top: overlay.style.top,
          right: overlay.style.right,
          bottom: overlay.style.bottom,
          placed: overlay.classList.contains("placed"),
        };
        overlay.classList.add("tucked");
      }
      showPill();
      return;
    }
    if (overlay && overlay.classList.contains("tucked")) {
      overlay.classList.remove("tucked");
      if (tuckedFrom) {
        overlay.style.left = tuckedFrom.left;
        overlay.style.top = tuckedFrom.top;
        overlay.style.right = tuckedFrom.right;
        overlay.style.bottom = tuckedFrom.bottom;
        overlay.classList.toggle("placed", tuckedFrom.placed);
      }
    }
    tuckedFrom = null;
    if (pill) pill.remove();
    pill = null;
    hideCursor();
  }

  function showPill() {
    if (pill || !root) return;
    pill = document.createElement("div");
    pill.className = "agent-pill";
    pill.setAttribute("role", "status");
    var words = document.createElement("span");
    words.textContent = "Avokaido is helping";
    var stop = document.createElement("button");
    stop.type = "button";
    stop.textContent = "Stop";
    stop.addEventListener("click", function () {
      // The chat stops, and untucks the box; this half stops showing now.
      postToFrame({ type: "avokaido:stop" });
      unpoint();
      hideCursor();
    });
    pill.appendChild(words);
    pill.appendChild(stop);
    root.appendChild(pill);
  }

  /** Out from over [el], when the tucked dock covers it: to the far side. */
  function dodge(el) {
    if (!overlay || !overlay.classList.contains("tucked") || typeof el.getBoundingClientRect !== "function") return;
    var d = overlay.getBoundingClientRect();
    var t = el.getBoundingClientRect();
    var over = t.right > d.left && t.left < d.right && t.bottom > d.top && t.top < d.bottom;
    if (!over) return;
    var top = t.top + t.height / 2 > window.innerHeight / 2 ? 16 : window.innerHeight - d.height - 16;
    var left = t.left + t.width / 2 > window.innerWidth / 2 ? 16 : window.innerWidth - d.width - 16;
    placeAt(overlay, left, top);
  }

  /**
   * POINT AND ASK (`avokaido:pick { id }` from the chat): the next click on
   * the page is the person showing the box what they mean, not a click on
   * the page. What is under the pointer is outlined; a click is taken before
   * the page sees it (capture phase, every pointer and mouse event of it);
   * Escape, `avokaido:unpick` or a minute without a click cancel. Answered
   * with `avokaido:picked { id, label, context }` — see `pickContext` in
   * `src/page.js` — or `{ id, cancelled }`, `{ id, error: "private" | "off" }`.
   */
  var picking = null;

  function startPick(id) {
    endPick({ cancelled: true });
    if (!pageAgent || !root) {
      postToFrame({ type: "avokaido:picked", id: id, error: "off" });
      return;
    }
    var hands = handsNow();
    var pickRing = document.createElement("div");
    pickRing.className = "agent-ring picking";
    pickRing.setAttribute("aria-hidden", "true");
    pickRing.style.display = "none";
    var hint = document.createElement("div");
    hint.className = "agent-pill hint";
    hint.setAttribute("role", "status");
    hint.textContent = "Click what you want to ask about · Esc to cancel";
    root.appendChild(pickRing);
    root.appendChild(hint);
    // Out of the way of what they mean to point at: the box would sit over
    // it otherwise. The hint says how to come back without picking.
    if (overlay) overlay.classList.add("away");
    var ours = function (el) {
      return !el || el === host || (host && host.contains(el));
    };
    var under = function (e) {
      var el = document.elementFromPoint(e.clientX, e.clientY);
      return ours(el) ? null : el;
    };
    var move = function (e) {
      var el = under(e);
      if (!el) {
        pickRing.style.display = "none";
        return;
      }
      var r = el.getBoundingClientRect();
      pickRing.style.display = "";
      pickRing.style.left = r.left - 3 + "px";
      pickRing.style.top = r.top - 3 + "px";
      pickRing.style.width = r.width + 6 + "px";
      pickRing.style.height = r.height + 6 + "px";
    };
    var swallow = function (e) {
      if (ours(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    var take = function (e) {
      if (ours(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      var el = under(e) || e.target;
      var got = hands.pick(el);
      endPick(got ? { label: got.label, context: got.context } : { error: "private" });
    };
    var key = function (e) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      endPick({ cancelled: true });
    };
    var on = [
      [document, "pointermove", move],
      [document, "pointerdown", swallow],
      [document, "mousedown", swallow],
      [document, "pointerup", swallow],
      [document, "mouseup", swallow],
      [document, "click", take],
      [window, "keydown", key],
    ];
    on.forEach(function (l) {
      l[0].addEventListener(l[1], l[2], true);
    });
    picking = {
      id: id,
      off: function () {
        on.forEach(function (l) {
          l[0].removeEventListener(l[1], l[2], true);
        });
        pickRing.remove();
        hint.remove();
        if (overlay) overlay.classList.remove("away");
      },
      timer: setTimeout(function () {
        endPick({ cancelled: true });
      }, 60000),
    };
  }

  function endPick(result) {
    if (!picking) return;
    var p = picking;
    picking = null;
    clearTimeout(p.timer);
    p.off();
    var message = { type: "avokaido:picked", id: p.id };
    for (var k in result) message[k] = result[k];
    postToFrame(message);
  }

  function unpoint() {
    if (ringFrame) window.cancelAnimationFrame(ringFrame);
    ringFrame = 0;
    if (ringFade) clearTimeout(ringFade);
    ringFade = null;
    if (ring) ring.remove();
    if (ringNote) ringNote.remove();
    ring = null;
    ringNote = null;
    ringTarget = null;
  }

  /**
   * Messages from the page inside the frame.
   *
   * ORIGIN-CHECKED, AND SOURCE-CHECKED. Any page can postMessage to any window,
   * so without the first check any script on the customer's page could close
   * our dialog or fake a submission; without the second, another frame from the
   * same origin could. Neither is a serious attack — the worst case is a
   * dialog that shuts — but a widget on somebody else's page should not be the
   * loosest thing on it.
   */
  function onMessage(event) {
    if (event.origin !== origin) return;
    // Avokaido itself, showing this page in its develop studio: see
    // [onStudioMessage]. Nothing else is taken from it.
    if (window.parent !== window && event.source === window.parent) {
      onStudioMessage(event.data);
      return;
    }
    if (!frame || event.source !== frame.contentWindow) return;
    var type = event.data && event.data.type;
    if (type === "avokaido:ready") {
      frameReady = true;
      if (readyTimer) {
        clearTimeout(readyTimer);
        readyTimer = null;
      }
      // Opened before it was up: it is told now, and focused again — a frame
      // focused before its document existed loses it.
      if (shown) {
        tellOpen(null);
        focusFrame();
      } else {
        // Built ahead: themed and shaped now, out of sight, so the open it
        // is kept for shows it already in the site's colours.
        tellTheme();
        tellLayout();
      }
      emit("ready", {});
    } else if (type === "avokaido:painted") {
      paintedAt = Date.now();
      var bootMs = Number(event.data.bootMs) || 0;
      // Opened before it had drawn: now the open's real cost is known.
      if (shown && !openReported) {
        openReported = true;
        tellOpen(paintedAt - openedAt);
      }
      emit("painted", { bootMs: bootMs });
    } else if (type === "avokaido:submitted") {
      emit("submitted", {});
      // STAYS OPEN WHEN THE PAGE ASKS IT TO, which is one case and a real one:
      // somebody from the team, signed in inside the box, who sent a
      // suggestion in order to build it. Closing on them would shut the
      // console two seconds after the thing it operates on came into
      // existence. Everybody else still gets the close — the flag is absent
      // from an ordinary submission, and absent is the old behaviour.
      if (event.data.keepOpen) return;
      // Long enough to read "Sent", short enough not to feel stuck. Closing
      // instantly would leave somebody unsure whether it went.
      setTimeout(function () {
        close("submitted");
      }, 2200);
    } else if (type === "avokaido:navigate") {
      navigateFor(event.data);
    } else if (type === "avokaido:reload") {
      reloadFor(event.data);
    } else if (type === "avokaido:action") {
      actFor(event.data);
    } else if (type === "avokaido:read") {
      readFor(event.data);
    } else if (type === "avokaido:step") {
      stepFor(event.data);
    } else if (type === "avokaido:watch") {
      watchFor(event.data);
    } else if (type === "avokaido:problems") {
      problemsFor(event.data);
    } else if (type === "avokaido:unpoint") {
      unpoint();
    } else if (type === "avokaido:tuck") {
      tuck(event.data.on === true);
    } else if (type === "avokaido:pick") {
      startPick(event.data.id);
    } else if (type === "avokaido:unpick") {
      endPick({ cancelled: true });
    } else if (type === "avokaido:close") {
      close("page");
    } else if (type === "avokaido:dismiss") {
      // ESCAPE PRESSED INSIDE THE CHAT. Focus is in the frame once it opens,
      // so the key never reaches this page's own listener; the page passes
      // it on. Put away and kept, as Escape here would — not thrown away, as
      // a page asking to be closed is.
      close("escape");
    } else if (type === "avokaido:hide") {
      duck(true);
    } else if (type === "avokaido:show") {
      duck(false);
    } else if (type === "avokaido:expand") {
      resize(true);
    } else if (type === "avokaido:collapse") {
      resize(false);
    } else if (type === "avokaido:wide") {
      widen(true);
    } else if (type === "avokaido:narrow") {
      widen(false);
    } else if (type === "avokaido:cover") {
      if (overlay) overlay.classList.add("covered");
    } else if (type === "avokaido:uncover") {
      if (overlay) overlay.classList.remove("covered");
    } else if (type === "avokaido:chrome") {
      // THE PAGE DRAWS ITS OWN HEADER AND ×: ours go (see the stylesheet).
      // Sent by the page right after it is ready; an older page never sends
      // it and keeps our grip and ×. `own: false` hands them back.
      if (overlay) overlay.classList.toggle("own-chrome", event.data.own === true);
    } else if (type === "avokaido:x") {
      // Its own ×, pressed: exactly what ours did — put away and kept.
      close("button");
    } else if (type === "avokaido:grip") {
      pageGrip(event.data);
    } else if (type === "avokaido:pending") {
      setPending(event.data.state);
    } else if (type === "avokaido:news-ticket") {
      keepNewsTicket(event.data.ticket);
    } else if (type === "avokaido:look") {
      setLook(event.data.look);
    } else if (type === "avokaido:launcher") {
      setLauncher(event.data.launcher);
    } else if (type === "avokaido:level") {
      setLevel(event.data);
    } else if (type === "avokaido:copy") {
      answerCopy(event.data.id, event.data.path);
    }
  }

  /**
   * A COPY OF THIS PAGE, for a before-and-after — `avokaido:copy` from the
   * chat, `{ id }`, answered with `{ type: "avokaido:copy", id, copy }` or
   * `{ …, error }` ("off", "too_big", "failed").
   *
   * OR OF ANOTHER PAGE OF THIS SITE, `{ id, path }`: a link tried on the
   * design canvas (AVO-1371), copied in a frame out of sight
   * ([copyOtherPage]). Errors as above, and "path" (not a page of this
   * site) or "timeout".
   *
   * ASKED FOR, NEVER OFFERED: the chat asks only once somebody has said they
   * want to see their change on the page, and this page answers only the
   * frame it opened (`onMessage` checks both), or Avokaido's develop studio
   * around it ([onStudioMessage], which gives [post]). Taken now rather than at open,
   * so it is the page as it is when they ask — the screen they talked about.
   */
  function answerCopy(id, path, post) {
    post = post || postToFrame;
    if (opts.pageCopy === false) {
      post({ type: "avokaido:copy", id: id, error: "off" });
      return;
    }
    var taking = typeof path === "string" && path !== "" ? copyOtherPage(path) : copyPage();
    taking.then(
      function (copy) {
        post({ type: "avokaido:copy", id: id, copy: copy });
      },
      function (e) {
        post({
          type: "avokaido:copy",
          id: id,
          error: e && /^(too_big|path|timeout)$/.test(e.message) ? e.message : "failed",
        });
      },
    );
  }

  /**
   * THE DEVELOP STUDIO. Avokaido shows an app's own page in a frame beside
   * its chat, for the people who build the app, and its design canvas works
   * on a copy of that page as the box's canvas does. The studio is the page
   * around this one, so it cannot be the frame this widget opened: it is
   * known by being the parent window AND at the widget's own origin
   * (`onMessage` checks both), the same origin the box is served from.
   *
   *   avokaido:studio          → `{ type: "avokaido:studio", pageCopy, path }`,
   *                              at once: a widget is here, whether it
   *                              gives copies (`data-page-copy`), and the
   *                              page's path.
   *   avokaido:copy { id, path? } → as for the box ([answerCopy]).
   *
   * Asked for, never offered, as for the box; answered to that origin only.
   */
  function onStudioMessage(data) {
    var type = data && data.type;
    if (type === "avokaido:studio") {
      postToStudio({
        type: "avokaido:studio",
        pageCopy: opts.pageCopy !== false,
        // Which page of the site this is: the canvas says so, and a change is
        // built on that page. The path only, as the box is given it.
        path: location.pathname,
      });
    } else if (type === "avokaido:copy") {
      answerCopy(data.id, data.path, postToStudio);
    }
  }

  function postToStudio(message) {
    try {
      window.parent.postMessage(message, origin);
    } catch (e) {
      /* The studio went away while the copy was taken. */
    }
  }

  /**
   * A request waiting in the closed box — `avokaido:pending` from the chat,
   * `{ state: "ready" | "waiting" | null }`.
   *
   * × KEEPS THE CONVERSATION, so a request that was ready to send, or still
   * being asked about, is in there after the box is closed — and nothing on
   * the page said so. The chat knows; it tells this half, and the launcher
   * gets a dot and says which when pointed at. Reopening lands on it, which
   * is the chat's half.
   *
   * TOLD TO THE HOST PAGE TOO, as `avokaido:pending` on the document, for an
   * app with its own menu item — there is no launcher of ours to put a dot on.
   * Anything but the two states is no request: a dot that cannot be cleared
   * is worse than one that does not show.
   */
  var PENDING_SAYS = {
    ready: "Your request is ready to send",
    waiting: "Your request is waiting",
  };
  var pending = null;

  /**
   * UPDATES ON THEIR SUGGESTIONS. For a person the app signed in with a
   * token (`identify({ token | getToken })`), how many of their suggestions
   * moved since they last opened the chat — asked once the link has answered,
   * and again when `identify()` changes who it is. Shown with the same dot as
   * a request waiting, said in words ([newsWords]); a request waiting is said
   * first. Opening the box clears it: the chat shows what moved and tells the
   * server so. Only the count reaches this page, never a title.
   *
   * Asked once per page load and per person, and the count kept only in
   * memory (a single-page app asks once per load, not per screen).
   *
   * AND FOR SOMEBODY THE APP DID NOT NAME, A TICKET. The chat remembers a
   * person by this browser, or by the sign-in of an app built with Avokaido,
   * without this page knowing who — and it keeps that in its own storage,
   * which this page cannot read. So once the chat has loaded it hands over a
   * news ticket (`avokaido:news-ticket`), which this page keeps per link and
   * sends on later loads. THE ONE THING ABOUT A PERSON IN THE SITE'S STORAGE,
   * deliberately: it names nobody and is good for nothing but "N updates".
   * A ticket the server no longer knows is dropped at its first 404.
   */
  var news = 0;
  var newsSeq = 0;
  var NEWS_TICKET_KEY = "avokaido.ideas.news-ticket:" + key;

  function readNewsTicket() {
    try {
      var t = localStorage.getItem(NEWS_TICKET_KEY);
      return isNewsTicket(t) ? t : null;
    } catch (e) {
      return null;
    }
  }

  function keepNewsTicket(t) {
    if (!isNewsTicket(t)) return;
    try {
      localStorage.setItem(NEWS_TICKET_KEY, t);
    } catch (e) {
      /* Private mode: no badge before the chat loads, nothing worse. */
    }
  }

  function dropNewsTicket() {
    try {
      localStorage.removeItem(NEWS_TICKET_KEY);
    } catch (e) {
      /* Nothing to drop. */
    }
  }

  function setNews(n) {
    var next = n > 0 ? n : 0;
    if (next === news) return;
    news = next;
    drawPending();
    emit("news", { updates: news });
  }

  function checkNews() {
    var seq = ++newsSeq;
    var asked = user;
    if (destroyed || !key || !audienceShown || !allowed()) return setNews(0);
    (asked ? identityTokenOf(asked, ID_TOKEN_WAIT_MS) : Promise.resolve(null))
      .then(function (token) {
        if (seq !== newsSeq) return null;
        // The app's own token when it gave one; else the chat's ticket.
        var ticket = token ? null : readNewsTicket();
        if (!token && !ticket) return null;
        var headers = token
          ? { "X-Avokaido-Identity": token }
          : { "X-Avokaido-News-Ticket": ticket };
        return fetch(origin + "/api/idea/visitor/" + encodeURIComponent(key) + "/news", {
          credentials: "omit",
          headers: headers,
        }).then(function (r) {
          if (r.status === 404 && ticket) dropNewsTicket();
          return r.ok ? r.json() : null;
        });
      })
      .then(function (body) {
        if (seq !== newsSeq || asked !== user) return;
        // A 404 (identity off for this link, or an older backend) is no news.
        setNews(body && typeof body.updates === "number" ? body.updates : 0);
      })
      .catch(function () {});
  }

  /** The box opened: what moved is on its way to being seen. */
  function clearNews() {
    newsSeq++;
    setNews(0);
  }

  function setPending(state) {
    var next = state === "ready" || state === "waiting" ? state : null;
    if (next === pending) return;
    pending = next;
    drawPending();
    emit("pending", { state: pending });
  }

  /**
   * The dot, the bubble's words and the accessible name, for the state now.
   * The round lamp's bubble names it when nothing is waiting; the pill has its
   * name written on it, and only speaks up when something is.
   */
  function drawPending() {
    var el = root && root.querySelector(".launcher");
    if (!el) return;
    var round = shape() === "icon";
    var says = pending ? PENDING_SAYS[pending] : newsWords(news);
    // HOW FAR THE CONVERSATION IS, while one is going: the words the chat's
    // own pill says, so pointing at the button tells what the fill means.
    var progress = level
      ? level.thinking ? "Thinking…" : level.percent + " % understood"
      : "";
    el.classList.toggle("pending", Boolean(pending) || news > 0);
    el.classList.toggle("progress", Boolean(progress) && !says);
    var tip = el.querySelector(".tip");
    if (tip) tip.textContent = says || progress || (round ? label : "");
    var name = says ? label + ". " + says
      : progress ? label + ". " + progress
      : round ? label : "";
    if (name) el.setAttribute("aria-label", name);
    else el.removeAttribute("aria-label");
  }

  /**
   * The button's face for the shape now ([shape]): the label on the pill, the
   * mark in the circle. Its listeners, its dot and its bubble stay — only the
   * face and the class change — so a switch from the More menu happens in
   * place, under the pointer that asked for it.
   */
  var markSeq = 0;
  function drawLauncher() {
    var el = root && root.querySelector(".launcher");
    if (!el) return;
    var round = shape() === "icon";
    var face = el.querySelector(".face");
    if (!face) {
      face = document.createElement("span");
      face.className = "face";
      el.insertBefore(face, el.firstChild);
    }
    if (face.getAttribute("data-shape") !== shape()) {
      face.setAttribute("data-shape", shape());
      el.classList.toggle("icon", round);
      // Always the avocado (AVO-886): the label is its accessible name and
      // tip, never text drawn in its place.
      // The liquid's clip needs an id; one per mark, so two widgets on a
      // page never share one.
      var clip = "avk-liquid-" + ++markSeq;
      face.innerHTML =
        '<svg class="mark" viewBox="' + MARK_VIEWBOX + '" aria-hidden="true">' +
        '<defs><clipPath id="' + clip + '"><path class="surface" d=""/></clipPath></defs>' +
        '<g class="ghost">' + MARK_SHAPES + "</g>" +
        '<g class="liquid" clip-path="url(#' + clip + ')">' +
        '<path class="body" d="' + MARK_BODY + '"/>' + MARK_SHAPES + "</g></svg>";
      liquid.drawn = false;
    }
    drawPending();
    drawLevel();
  }

  /**
   * HOW MUCH OF THE REQUEST IS UNDERSTOOD — `avokaido:level` from the chat,
   * `{ percent, thinking, active }`: the same number as its "% understood"
   * pill, whether a reply is being written, and whether a conversation is
   * going at all. Null when none is — nothing said yet, started again, sent,
   * or the frame gone — and the mark is solid again.
   */
  var level = null;

  function setLevel(data) {
    var d = data || {};
    var next = d.active === true
      ? {
          percent: Math.max(0, Math.min(100, Math.round(Number(d.percent) || 0))),
          thinking: d.thinking === true,
        }
      : null;
    if (
      next === level ||
      (next && level && next.percent === level.percent && next.thinking === level.thinking)
    ) {
      return;
    }
    level = next;
    drawPending();
    drawLevel();
  }

  /**
   * THE LIQUID, moved the way the chat's mark moves it (cloud_services
   * `idea_lamp.dart`): the level is a spring toward the percentage, with a
   * little overshoot; the surface keeps a slow wave and sloshes when the
   * number jumps; the mark breathes while a reply is being written and gives
   * one small bounce when the request is ready. The waves are taller here in
   * the mark's units, so they still show at 28 pixels.
   *
   * ONE ANIMATION FRAME LOOP, and only while something moves: settled, not
   * breathing and not bouncing, it stops. A resumed chat
   * starts at its level rather than filling up from empty again. With
   * reduced motion the level just is the percentage and nothing moves.
   */
  var liquid = {
    level: 0, velocity: 0, opacity: 1, scale: 1, clock: 0,
    last: 0, thinkingSince: null, readyAt: null, raf: 0, drawn: false,
  };

  function stillMotion() {
    try {
      return Boolean(
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
    } catch (e) {
      return false;
    }
  }

  function drawLevel() {
    var el = root && root.querySelector(".launcher");
    var on = Boolean(el && level && shape() === "icon");
    if (el) el.classList.toggle("filling", on);
    if (!on) {
      if (liquid.raf) cancelAnimationFrame(liquid.raf);
      liquid.raf = 0;
      liquid.drawn = false;
      var mark = el && el.querySelector(".mark");
      if (mark) {
        mark.style.opacity = "";
        mark.style.transform = "";
      }
      return;
    }
    var target = level.percent / 100;
    var ready = level.percent >= 100 && !level.thinking;
    if (!liquid.drawn) {
      // Starts where the conversation is, not from empty.
      liquid.drawn = true;
      liquid.level = target;
      liquid.velocity = 0;
      liquid.thinkingSince = level.thinking ? liquid.clock : null;
      liquid.readyAt = ready ? -Infinity : null;
    } else {
      if (level.thinking) {
        if (liquid.thinkingSince === null) liquid.thinkingSince = liquid.clock;
      } else {
        liquid.thinkingSince = null;
      }
      if (ready) {
        if (liquid.readyAt === null) liquid.readyAt = liquid.clock;
      } else {
        liquid.readyAt = null;
      }
    }
    if (!liquid.raf) {
      liquid.last = 0;
      liquid.raf = requestAnimationFrame(tickLiquid);
    }
  }

  function tickLiquid(now) {
    liquid.raf = 0;
    var el = root && root.querySelector(".launcher");
    var mark = el && el.querySelector(".mark");
    var surface = mark && mark.querySelector(".surface");
    if (!surface || !level || shape() !== "icon") return;
    var seconds = liquid.last ? Math.max(0, (now - liquid.last) / 1000) : 0;
    liquid.last = now;
    liquid.clock += seconds;
    var dt = Math.min(0.05, seconds);
    var target = level.percent / 100;
    var still = stillMotion();

    if (still) {
      liquid.level = target;
      liquid.velocity = 0;
    } else {
      // About 9% overshoot, settled in roughly a second.
      liquid.velocity += (38 * (target - liquid.level) - 7.5 * liquid.velocity) * dt;
      liquid.level += liquid.velocity * dt;
    }

    // Breathing with the chat's pill: .55 → 1 → .55 over 1.4 s.
    var since = liquid.thinkingSince;
    var breath = since === null || still
      ? 1
      : 0.55 + 0.45 * (1 - Math.abs(2 * (((liquid.clock - since) / 1.4) % 1) - 1));
    liquid.opacity += (breath - liquid.opacity) * (1 - Math.exp(-dt / 0.08));

    // Ready: one bounce to 1.06 over 0.8 s, 0.45 s after.
    var at = liquid.readyAt;
    var u = at === null || still ? -1 : (liquid.clock - at - 0.45) / 0.8;
    liquid.scale = u > 0 && u < 1 ? 1 + 0.06 * Math.sin(Math.PI * u) : 1;

    // The surface, in the mark's own units (viewBox 38 −1 194 297).
    var amp = still
      ? 0
      : (level.thinking ? 14 : 10) + Math.min(24, Math.abs(liquid.velocity) * 36);
    var base = 296 + amp + 2 - liquid.level * (297 + 3 * amp + 6);
    var d = "M26 326";
    for (var i = 0; i <= 24; i++) {
      var x = 26 + (218 * i) / 24;
      var y = base + amp * (0.65 * Math.sin(x / 24 + 1.7 * liquid.clock) +
        0.35 * Math.sin(x / 10.5 - 2.6 * liquid.clock));
      d += "L" + x.toFixed(1) + " " + y.toFixed(1);
    }
    surface.setAttribute("d", d + "L244 326Z");
    mark.style.opacity = liquid.opacity > 0.999 ? "" : liquid.opacity.toFixed(3);
    mark.style.transform = liquid.scale === 1 ? "" : "scale(" + liquid.scale.toFixed(4) + ")";

    // RESTING WHEN NOTHING HAPPENS. This loop runs on somebody else's page,
    // so once the level has settled, with nothing breathing or bouncing, it
    // stops — the surface keeps its last wave — until the chat says more.
    var settled =
      Math.abs(target - liquid.level) < 0.001 &&
      Math.abs(liquid.velocity) < 0.001 &&
      (since === null || still) &&
      (at === null || u >= 1 || still);
    if (!settled && !destroyed) liquid.raf = requestAnimationFrame(tickLiquid);
  }
  teardown.push(function () {
    if (liquid.raf) cancelAnimationFrame(liquid.raf);
    liquid.raf = 0;
  });
  window.addEventListener("message", onMessage);
  teardown.push(function () {
    window.removeEventListener("message", onMessage);
  });

  /**
   * The floating button, unless you already have your own.
   *
   * Somebody with their own lightbulb in their own header does not want a
   * second floating one; somebody with nothing wants the floating one and no
   * code. Both, so neither has to fight the widget — `launcher: "none"` turns
   * the button off and `open()` stays available.
   */
  if (launcher !== "none") {
    var start = function () {
      // Where the person last put it wins over where the page put it. Read
      // here rather than at create, because only a launcher can be moved.
      corner = rememberedCorner() || corner;
      mount();
      // Its colours are the page's, so the page is read before it is drawn.
      readTheme();
      var button = document.createElement("button");
      button.type = "button";
      button.className = "launcher " + corner;
      button.hidden = !allowed();
      // The round button's name is spoken from `aria-label` and shown in our
      // own bubble when it is pointed at (`.tip`) — not a `title`, which would
      // put the browser's tooltip on top of ours a second later. The face —
      // the label, or the mark — is drawn by `drawLauncher` once the button
      // is in the page, and again whenever the shape is switched.
      // The dot for a request waiting, and the bubble that says what it is —
      // both hidden from a screen reader, which hears the name instead (see
      // `drawPending`).
      var dot = document.createElement("span");
      dot.className = "dot";
      dot.setAttribute("aria-hidden", "true");
      var tip = document.createElement("span");
      tip.className = "tip";
      tip.setAttribute("aria-hidden", "true");
      button.appendChild(dot);
      button.appendChild(tip);
      button.addEventListener("pointerdown", startLauncherDrag);
      // INTENT: pointing at it, tabbing to it or touching it is the moment to
      // build the chat — the press is a few hundred milliseconds behind.
      button.addEventListener("pointerenter", warm);
      button.addEventListener("focus", warm);
      button.addEventListener("touchstart", warm, { passive: true });
      button.setAttribute("aria-expanded", "false");
      button.addEventListener("click", function () {
        // The click that ends a drag is the drop, not a press.
        if (launcherDragged) return;
        // Pressed during the intro: they have got it — the intro ends as a
        // skip, and the box opens.
        if (introRun) introRun.skip();
        // A TOGGLE. The button that opened the box is the obvious way to put
        // it away again, and it is always in the same place — the × is in
        // whichever corner of the box the page's layout left it.
        if (shown) close("launcher");
        else open();
      });
      root.appendChild(button);
      drawLauncher();
      if (decided) maybeIntro();
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", start);
      teardown.push(function () {
        document.removeEventListener("DOMContentLoaded", start);
      });
    } else {
      start();
    }
  }

  // Sent here by a button under an answer: open again, after the launcher.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", reopenAfterNavigate);
    teardown.push(function () {
      document.removeEventListener("DOMContentLoaded", reopenAfterNavigate);
    });
  } else {
    setTimeout(reopenAfterNavigate, 0);
  }

  /**
   * ONCE MORE WHEN THE PAGE HAS LOADED, for the launcher's sake. It is drawn
   * at DOMContentLoaded, before an app's web fonts — and often its buttons —
   * exist; it should not wear Avo's green until somebody first opens the box.
   * Only once a widget is drawn, and only once.
   */
  if (document.readyState !== "complete") {
    var onLoad = function () {
      if (host) readTheme();
    };
    window.addEventListener("load", onLoad);
    teardown.push(function () {
      window.removeEventListener("load", onLoad);
    });
  }

  /**
   * AND ONCE WHEN A FLUTTER APP HAS DRAWN ITS FIRST FRAME. Its screen is a
   * canvas whose colours are read off its pixels (see `readCanvas`), and from
   * a script tag the launcher is drawn while the app's engine is still
   * loading: nothing is on the canvas at DOMContentLoaded, often nothing at
   * load. Flutter says when there is, with `flutter-first-frame` on the
   * window — said as the frame is handed over, so the read waits a moment
   * for it to reach the canvas.
   */
  var firstFrameTimer = null;
  var onFirstFrame = function () {
    clearTimeout(firstFrameTimer);
    firstFrameTimer = setTimeout(function () {
      if (host) readTheme();
    }, 250);
  };
  window.addEventListener("flutter-first-frame", onFirstFrame);
  teardown.push(function () {
    clearTimeout(firstFrameTimer);
    window.removeEventListener("flutter-first-frame", onFirstFrame);
    clearTimeout(themeRetryTimer);
    if (themeOnVisible) document.removeEventListener("visibilitychange", themeOnVisible);
  });

  /**
   * Removes the widget from the page.
   *
   * Exists because a single-page app that unmounts the component holding this
   * would otherwise leave a shadow root, a launcher and three window listeners
   * behind on every route change — the leak that makes an embed feel like it is
   * fighting the host application.
   */
  function destroy() {
    destroyed = true;
    unpoint();
    endPick({ cancelled: true });
    tuck(false);
    waiting = [];
    close("api");
    discard();
    for (var i = 0; i < teardown.length; i++) teardown[i]();
    teardown = [];
    for (var j = 0; j < hints.length; j++) hints[j].remove();
    hints = [];
    if (host) host.remove();
    host = null;
    root = null;
  }

  return {
    /**
     * Opens the box. Given the menu item it was opened from — the element,
     * the click's event, or a rectangle in window pixels — it opens right
     * under it; see `anchorOf`.
     */
    open: function (anchor) {
      open(anchor);
    },
    close: function (reason) {
      close(reason || "api");
    },
    /** Builds the chat now, out of sight, so the next open is instant. For
     *  a host app that knows better than `preload` when it will be wanted. */
    warm: function () {
      if (decided) warm();
      else waiting.push(warm);
    },
    destroy: destroy,
    /** Whether the button would show for this visitor on this page right
     *  now — false until the link has answered. */
    isShown: function () {
      return allowed();
    },
    /**
     * Says who is looking, or that nobody is (`null`). For an app that signs
     * somebody in after the widget booted, and for signing them out again.
     * `{ id, email, traits, getIdToken }` — see `readUser` for the last.
     */
    identify: function (next) {
      user = readUser(next);
      if (answer) checkVisitor();
      if (shown) tellIdentity();
      else checkNews();
    },
    /**
     * Replaces what the box may run in this app — call it again as the
     * screen changes, and with `[]` for nothing. The chat is told the list
     * on its next open. See `readActions` for the shape and the caps.
     */
    setActions: function (list) {
      actions = readActions(list);
    },
    /**
     * Replaces what the box may look up in this app — read-only lookups,
     * `{ id, name, about, params, get }`. The chat is told the list on its
     * next open. See `readFacts`.
     */
    setFacts: function (list) {
      facts = readFacts(list);
    },
    /**
     * Shows the chat's intro again — for a Help menu's "show the chat
     * again". Shown even when seen before, and even when the team turned it
     * off: somebody asked for it.
     */
    replayIntro: function () {
      if (decided && allowed()) maybeIntro(true);
    },
  };
}


/**
 * The `<script>` bootstrap.
 *
 * Reads configuration off the tag's own `data-*` attributes and creates one
 * widget. This is the entry the hosted `dist/v1.js` build uses, and it is the
 * only file that touches `document.currentScript` — which is why it has to be
 * an entry point rather than something inside the widget: `currentScript` is
 * null by the time any callback runs, so reading it later silently finds
 * nothing.
 */


/** What `data-route` (and `data-page-copy`) may say to switch it off. */
var ROUTE_OFF = ["off", "false", "no", "0"];

/**
 * The visitor, as the tag's `data-user-*` attributes describe them, or null.
 *
 *   <script … data-user-id="42" data-user-email="anna@acme.com"
 *           data-user-traits='{"role":"admin","plan":"pro"}'>
 *
 * Only needed for a link whose admin chose who sees the button. Traits are
 * JSON; a value that does not parse is reported and ignored rather than
 * hiding the button over a quoting mistake nobody can see.
 */
function userFrom(el) {
  var id = el.getAttribute("data-user-id") || "";
  var email = el.getAttribute("data-user-email") || "";
  var rawTraits = el.getAttribute("data-user-traits");
  var traits = {};
  if (rawTraits) {
    try {
      var parsed = JSON.parse(rawTraits);
      if (parsed && typeof parsed === "object") traits = parsed;
    } catch (err) {
      console.warn("[avokaido] data-user-traits is not JSON; ignoring it");
    }
  }
  return id || email || rawTraits ? { id: id, email: email, traits: traits } : null;
}

/**
 * The app's own theme, as the tag's `data-theme` gives it, or undefined.
 *
 *   <script … data-theme="avo">                    always Avo's look
 *   <script … data-theme='{"primary":"#3451D1","radius":10}'>
 *
 * PLAIN VALUES, because a person writes this one by hand: each is credited
 * to "the app's theme" (see `themeOption`), and wins over what the widget
 * reads off the page. Left out, the page is read. JSON that does not
 * parse is reported and ignored — the page is read as if it were not there —
 * rather than costing the widget its look over a quoting mistake.
 */
function themeFrom(el) {
  var raw = (el.getAttribute("data-theme") || "").trim();
  if (!raw) return undefined;
  if (raw.toLowerCase() === "avo") return "avo";
  try {
    return themeOption(JSON.parse(raw)) || undefined;
  } catch (err) {
    console.warn('[avokaido] data-theme is neither "avo" nor JSON; ignoring it');
    return undefined;
  }
}

/**
 * Asleep inside the frame this widget opens to copy another page of the site
 * (AVO-1371, `copyOtherPage`): that page is read, never used, so it gets no
 * launcher, no conversation, and nothing is sent from it.
 */
function inCopyFrame() {
  try {
    return !!(window.frameElement && window.frameElement.hasAttribute("data-avokaido-copy"));
  } catch (e) {
    return false;
  }
}

var script = document.currentScript;
if (script && !inCopyFrame()) {
  var key = (script.getAttribute("data-key") || "").trim();
  if (!key) {
    // Named clearly, because the symptom otherwise is "nothing happened" on a
    // page the developer has just edited.
    console.error("[avokaido] the widget needs data-key on its script tag");
  } else {
    var widget = createIdeaWidget({
      key: key,
      // THE TAG FIRST, THEN THE SLOT. An app that learned who is signed in
      // before this deferred script ran cannot call identify() yet, so it may
      // leave the visitor at `window.avokaido.user` instead — see "Choosing
      // who sees it" in the README for the three-line helper that does this.
      // The slot is an object in the page's own memory, so it may carry a
      // `getIdToken` function; an attribute never can, and never should.
      user:
        userFrom(script) ||
        (window.avokaido && typeof window.avokaido.user === "object"
          ? window.avokaido.user
          : null),
      // WHERE THE INTERVIEW LIVES, and the default is deliberately the origin
      // this file was served from: an embed on a preview channel then frames
      // the preview and one on production frames production, which is the case
      // somebody actually needs and which a hard-coded hostname would make
      // impossible.
      //
      // `data-origin` exists because that default is wrong in one situation —
      // the file being served from somewhere that does not host the interview.
      // A third-party CDN is the obvious one, and publishing to npm puts this
      // file on jsDelivr and unpkg whether we like it or not, where the derived
      // origin would be the CDN and the widget would frame
      // `https://cdn.jsdelivr.net/idea/…`. Self-hosting the script has the same
      // shape.
      origin:
        script.getAttribute("data-origin") ||
        new URL(script.src, location.href).origin,
      label: script.getAttribute("data-label") || undefined,
      launcher: script.getAttribute("data-launcher") || undefined,
      position: script.getAttribute("data-position") || undefined,
      preload: script.getAttribute("data-preload") || undefined,
      // Read once: an app's theme is the app's, not a screen's.
      theme: themeFrom(script),
      // READ ON EVERY OPEN, WHICH IS THE WHOLE REASON IT IS A FUNCTION. Every
      // other attribute here is read once, because none of them changes: the
      // key, the origin and the corner are the same on every screen of the
      // app. Where somebody is standing is the opposite — it is different on
      // every screen, and an attribute read once at load would describe the
      // page the app booted on forever.
      //
      // AN ATTRIBUTE AT ALL, rather than options-only, so the two integrations
      // that cannot pass a function can still use this: a plain `<script>` tag,
      // and the Dart wrapper, which mounts through one. Both set the attribute
      // as the person navigates:
      //
      //   document.getElementById("avokaido-idea-widget")
      //     .setAttribute("data-context", "Calendar, week view");
      //
      // A page that never sets it sends nothing, which is the default and the
      // behaviour every existing embed keeps.
      context: function () {
        return script.getAttribute("data-context") || "";
      },
      // OPT OUT, NEVER OPT IN, and read once because it is a property of the
      // application rather than of a screen: a site whose paths must not leave
      // it does not become a site whose paths may halfway through a session.
      //
      //   <script … data-route="off">
      //
      // Anything other than "off" or "false" leaves the route on, so a typo
      // fails in the direction of the documented default rather than silently
      // switching a feature off for everybody.
      route: ROUTE_OFF.indexOf(
        String(script.getAttribute("data-route") || "").toLowerCase(),
      ) < 0,
      // The same kind of switch, for the copy a before-and-after is drawn
      // into (see src/copy.js):
      //
      //   <script … data-page-copy="off">
      pageCopy: ROUTE_OFF.indexOf(
        String(script.getAttribute("data-page-copy") || "").toLowerCase(),
      ) < 0,
      // And for the box reading this page and doing steps on it for the
      // person (see src/page.js):
      //
      //   <script … data-page-agent="off">
      pageAgent: ROUTE_OFF.indexOf(
        String(script.getAttribute("data-page-agent") || "").toLowerCase(),
      ) < 0,
      // And for the problem log the box keeps while somebody tests a flow
      // with it (see src/watch.js):
      //
      //   <script … data-debug="off">
      debug: ROUTE_OFF.indexOf(
        String(script.getAttribute("data-debug") || "").toLowerCase(),
      ) < 0,
    });

    // The other way in, for a page that already has its own button. Its
    // first argument goes straight through: `openIdeas(menuItem)`, or the
    // click's event, opens the box under the item (see `anchorOf`).
    window.avokaido = window.avokaido || {};
    window.avokaido.openIdeas = widget.open;
    window.avokaido.closeIdeas = function () {
      widget.close("api");
    };
    window.avokaido.destroyIdeas = widget.destroy;
    // Who is looking, for an app that signs somebody in after load:
    // `{ id, email, traits }`, and `getIdToken` for an app whose users sign
    // in through Avokaido (see readUser in widget.js).
    window.avokaido.identify = widget.identify;
    // For a page with its own menu item: whether to show it. See also the
    // `avokaido:visibility` event, which says the same thing when it changes.
    window.avokaido.isShown = widget.isShown;
    // The chat's short intro, again — for the app's Help menu (intro.js).
    window.avokaido.replayIntro = widget.replayIntro;

    // WHAT THE BOX MAY RUN IN THIS APP — functions, so there is no attribute
    // for it, only code (see readActions in widget.js):
    //
    //   window.avokaido.actions.register({ id, name, about, params, run });
    //
    // An app that registers before this deferred script ran leaves a queue
    // there instead — the README's helper makes `{ queue, set, register,
    // unregister }` that pushes `["set", list]`, `["register", action]` and
    // `["unregister", id]` — and it is replayed here, in order, before the
    // real methods take its place. A plain array left there is a `set`.
    //
    // And WHAT IT MAY LOOK UP, the same way: `window.avokaido.facts`, with
    // `get` where an action has `run` (see readFacts in widget.js).
    window.avokaido.actions = registry(readActions, widget.setActions, window.avokaido.actions);
    window.avokaido.facts = registry(readFacts, widget.setFacts, window.avokaido.facts);

    // THE SAME THING BY ATTRIBUTE, for the integrations that cannot call a
    // function — the Dart wrapper mounts through this tag and sets attributes
    // as somebody signs in and out, exactly as it does for data-context. A
    // description only: an attribute is readable by every script on the page,
    // so there is no attribute for a token, and a change here replaces a
    // visitor that identify() gave a `getIdToken` with one that has none.
    if (typeof MutationObserver !== "undefined") {
      var tag = script;
      new MutationObserver(function () {
        widget.identify(userFrom(tag));
      }).observe(tag, {
        attributes: true,
        attributeFilter: ["data-user-id", "data-user-email", "data-user-traits"],
      });
    }
  }
}

/**
 * `{ set, register, unregister }` over one list the app keeps in code —
 * actions, or facts — handing the whole list to [apply] on every change.
 * A queue left at [early] before this deferred script ran is replayed here,
 * in order (`early.queue.forEach`); a plain array left there is a `set`.
 */
function registry(read, apply, early) {
  var registered = [];
  var api = {
    set: function (list) {
      registered = Array.isArray(list) ? list.slice() : [];
      apply(registered);
    },
    register: function (item) {
      // Read alone first, so one that does not fit warns once, here, and is
      // never kept to warn again on every later change.
      if (!read([item]).length) return;
      registered = registered.filter(function (a) {
        return !a || a.id !== item.id;
      });
      registered.push(item);
      apply(registered);
    },
    unregister: function (id) {
      registered = registered.filter(function (a) {
        return !a || a.id !== id;
      });
      apply(registered);
    },
  };
  if (Array.isArray(early)) {
    api.set(early);
  } else if (early && Array.isArray(early.queue)) {
    early.queue.forEach(function (call) {
      var name = call && call[0];
      if (name === "set" || name === "register" || name === "unregister") {
        api[name](call[1]);
      }
    });
  }
  return api;
}

})();
