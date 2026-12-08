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
export var COPY_MAX_CHARS = 7500000;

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
export var SHRINK_OVER_BYTES = 200000;
export var SHRINK_MAX_SIDE = 1600;
export var SHRINK_MIN_SIDE = 480;
var SHRINK_QUALITY = 0.82;

/** A transparent pixel, for a picture that cannot come along. */
var BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

var EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
/** International numbers and ones written with an area code in brackets. */
var PHONE = /\+\d[\d\s().-]{7,}\d|\(\d{2,5}\)\s?\d[\d\s-]{4,}\d/g;

/** Text with emails and phone numbers swapped for made-up ones. */
export function scrubText(text) {
  return String(text)
    .replace(EMAIL, "name@example.com")
    .replace(PHONE, "+46 70 000 00 00");
}

/** `url(…)` in a stylesheet, made absolute against the sheet it came from. */
export function cssUrlsAbsolute(css, base) {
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
export function cssUrlsIn(css) {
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
export function lighter(blob, side) {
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
export function sideFor(img) {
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
export function copyPage(doc) {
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
export var OTHER_PAGE_WAIT_MS = 20000;

/**
 * ANOTHER PAGE OF THIS SITE, copied like this one (AVO-1371: other pages on
 * the canvas). [path] is a path from the site's root; anything else is
 * refused. The page is opened out of sight in a frame the size of this
 * window — the same site, so it can be read like this page — given a moment
 * to draw itself ([drawn]), copied, and taken away. The widget in that frame
 * stays asleep (`data-avokaido-copy`, see script-tag.js). Rejects with
 * `path`, `timeout`, `too_big` or `failed`.
 */
export function copyOtherPage(path) {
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
