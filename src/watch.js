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

import { scrubText } from "./copy.js";
import { closest, isDisabled, isPrivate, nameOf, roleOf, squash } from "./page.js";

/** The most entries one test keeps; past it they are counted, not kept. */
export var LOG_MAX = 50;
/** The longest text of one entry. */
var LOG_TEXT_MAX = 200;
/** The longest address, after the query and hash are gone. */
var LOG_URL_MAX = 160;
/** How long after a click something has to have happened. */
export var DEAD_CLICK_MS = 1500;
/**
 * A click followed by another this soon is not judged at all. Whatever the
 * page did next may answer either one, and a click that starts a request a
 * moment later (a debounce) should not be called dead because the next came
 * first.
 */
export var CLICK_GAP_MS = 400;
/** Sitting in a field this long without typing is a stall. */
export var STALL_MS = 30000;
/** A test the chat never ended ends by itself. */
export var WATCH_MAX_MS = 30 * 60 * 1000;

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
export function logUrl(raw, base) {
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
export function errorText(value) {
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
export function controlLabel(el, env) {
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
export function createProblemLog(cfg) {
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
