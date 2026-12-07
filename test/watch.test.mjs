// The problem log (src/watch.js), over a hand-made window and document — the
// package has no DOM library, and the log only touches listeners, a few
// globals it wraps, and the DOM's plain properties. A browser check covers
// real errors and real requests.
//
//   node --test test/

import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  CLICK_GAP_MS,
  DEAD_CLICK_MS,
  LOG_MAX,
  STALL_MS,
  WATCH_MAX_MS,
  createProblemLog,
  errorText,
  logUrl,
} from "../src/watch.js";

// ─── Fakes ──────────────────────────────────────────────────────────────────

class Target {
  constructor() {
    this.listeners = {};
  }
  addEventListener(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn);
  }
  fire(type, event = {}) {
    for (const fn of [...(this.listeners[type] || [])]) fn(event);
  }
  count(type) {
    return (this.listeners[type] || []).length;
  }
}

function el(tag, attrs = {}, kids = [], props = {}) {
  const node = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    attrs,
    childNodes: [],
    parentElement: null,
    getAttribute(n) {
      return n in this.attrs ? this.attrs[n] : null;
    },
    ...props,
  };
  for (const k of kids) {
    const child = typeof k === "string" ? { nodeType: 3, nodeValue: k } : k;
    child.parentElement = node;
    node.childNodes.push(child);
  }
  return node;
}

function world() {
  const timers = [];
  let t = 1000;
  const clock = {
    now: () => t,
    setTimeout: (fn, ms) => {
      const timer = { fn, at: t + ms, done: false };
      timers.push(timer);
      return timer;
    },
    clearTimeout: (timer) => {
      if (timer) timer.done = true;
    },
    advance(ms) {
      t += ms;
      for (const timer of timers) {
        if (!timer.done && timer.at <= t) {
          timer.done = true;
          timer.fn();
        }
      }
    },
  };

  const observers = [];
  class FakeObserver {
    constructor(cb) {
      this.cb = cb;
      this.on = false;
      observers.push(this);
    }
    observe() {
      this.on = true;
    }
    disconnect() {
      this.on = false;
    }
  }
  const mutate = (target) => {
    for (const o of observers) if (o.on) o.cb([{ target }]);
  };

  const xhrs = [];
  class FakeXhr extends Target {
    constructor() {
      super();
      this.status = 0;
      xhrs.push(this);
    }
  }
  FakeXhr.prototype.open = function () {};
  FakeXhr.prototype.send = function () {};
  const xhrOpen = FakeXhr.prototype.open;

  const written = [];
  const consoleError = (...args) => written.push(args);
  const answers = [];
  const fetchFn = (url) => {
    const next = answers.shift() || { status: 200 };
    return next.reject ? Promise.reject(next.reject) : Promise.resolve({ status: next.status, url });
  };

  const win = new Target();
  Object.assign(win, {
    console: { error: consoleError },
    fetch: fetchFn,
    XMLHttpRequest: FakeXhr,
    MutationObserver: FakeObserver,
    location: { href: "https://app.test/agreements/new?draft=9#top", pathname: "/agreements/new", hash: "" },
  });
  const body = el("body");
  const host = el("avokaido-widget");
  host.contains = (n) => n === host || n?.inWidget === true;
  const doc = new Target();
  Object.assign(doc, { body, documentElement: body, getElementById: () => null });

  const log = createProblemLog({
    window: win,
    document: doc,
    host,
    origin: "https://app-avokaido-eu.web.app",
    ...clock,
  });
  return { log, win, doc, clock, mutate, xhrs, xhrOpen, written, answers, fetchFn, consoleError, host };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

// ─── Pure parts ─────────────────────────────────────────────────────────────

describe("logUrl", () => {
  it("keeps a path on this site, and host and path on another", () => {
    assert.equal(logUrl("/api/agreements?token=abc#x", "https://app.test/a"), "/api/agreements");
    assert.equal(logUrl("https://api.other.test/v1/send?key=1", "https://app.test/a"), "api.other.test/v1/send");
  });

  it("drops credentials and says nothing for data:, blob: or junk", () => {
    assert.equal(logUrl("https://user:pw@app.test/x", "https://app.test/"), "/x");
    assert.equal(logUrl("data:image/png;base64,AA", "https://app.test/"), "");
    assert.equal(logUrl("blob:https://app.test/1", "https://app.test/"), "");
    assert.equal(logUrl("http://[bad", "https://app.test/"), "");
  });

  it("scrubs an email in a path", () => {
    assert.equal(logUrl("/users/anna@foretag.se/edit", "https://app.test/"), "/users/name@example.com/edit");
  });
});

describe("errorText", () => {
  it("is the message, with a name that says more than Error", () => {
    assert.equal(errorText(new TypeError("x is undefined")), "TypeError: x is undefined");
    assert.equal(errorText(new Error("boom")), "boom");
    assert.equal(errorText("plain"), "plain");
    assert.equal(errorText({ code: 7 }), '{"code":7}');
    assert.equal(errorText(null), "");
  });
});

// ─── The log ────────────────────────────────────────────────────────────────

describe("createProblemLog", () => {
  it("touches nothing until a test starts, and puts everything back after", () => {
    const w = world();
    assert.equal(w.win.fetch, w.fetchFn);
    assert.equal(w.win.count("error"), 0);
    w.log.start();
    assert.notEqual(w.win.fetch, w.fetchFn);
    assert.notEqual(w.win.console.error, w.consoleError);
    assert.notEqual(w.win.XMLHttpRequest.prototype.open, w.xhrOpen);
    assert.equal(w.win.count("error"), 1);
    assert.equal(w.doc.count("click"), 1);
    w.log.stop();
    assert.equal(w.win.fetch, w.fetchFn);
    assert.equal(w.win.console.error, w.consoleError);
    assert.equal(w.win.XMLHttpRequest.prototype.open, w.xhrOpen);
    assert.equal(w.win.count("error"), 0);
    assert.equal(w.doc.count("click"), 0);
    assert.equal(w.log.active(), false);
  });

  it("leaves a wrapper somebody put on after it", () => {
    const w = world();
    w.log.start();
    const theirs = () => {};
    w.win.fetch = theirs;
    w.log.stop();
    assert.equal(w.win.fetch, theirs);
  });

  it("logs a script error with where, never the stack", () => {
    const w = world();
    w.log.start();
    const error = new TypeError("Cannot read properties of undefined (reading 'id')");
    w.win.fire("error", { error, filename: "https://app.test/assets/main.js?v=3", lineno: 120 });
    const { entries } = w.log.take();
    assert.equal(entries.length, 1);
    assert.equal(entries[0].kind, "error");
    assert.equal(entries[0].text, "TypeError: Cannot read properties of undefined (reading 'id') (/assets/main.js:120)");
    assert.equal(entries[0].path, "/agreements/new");
    assert.ok(!JSON.stringify(entries).includes("at "));
  });

  it("logs a picture that did not load, but not the widget's own", () => {
    const w = world();
    w.log.start();
    w.win.fire("error", { target: el("img", {}, [], { src: "https://app.test/logo.png?sig=1" }) });
    w.win.fire("error", { target: el("img", {}, [], { src: "https://app.test/x.png", inWidget: true }) });
    const { entries } = w.log.take();
    assert.deepEqual(entries.map((e) => e.text), ["img /logo.png did not load"]);
  });

  it("logs an uncaught promise", () => {
    const w = world();
    w.log.start();
    w.win.fire("unhandledrejection", { reason: new Error("Signing failed") });
    assert.equal(w.log.take().entries[0].text, "Uncaught in a promise: Signing failed");
  });

  it("logs console.error, scrubbed, still writing it, but not the widget's own lines", () => {
    const w = world();
    w.log.start();
    w.win.console.error("Could not invite", "anna@foretag.se");
    w.win.console.error("[avokaido] 1 action(s) did not fit");
    assert.equal(w.written.length, 2);
    const { entries } = w.log.take();
    assert.deepEqual(entries.map((e) => [e.kind, e.text]), [["console", "Could not invite name@example.com"]]);
  });

  it("logs a refused or unanswered fetch by method, path and status — not an aborted one", async () => {
    const w = world();
    w.log.start();
    w.answers.push({ status: 422 }, { reject: new TypeError("Failed to fetch") }, { reject: { name: "AbortError" } }, { status: 200 });
    await w.win.fetch("/api/agreements?draft=1", { method: "post", body: "secret" }).catch(() => {});
    await w.win.fetch("https://api.other.test/v1/send").catch(() => {});
    await w.win.fetch("/api/search").catch(() => {});
    await w.win.fetch("/api/ok");
    await tick();
    const { entries } = w.log.take();
    assert.deepEqual(entries.map((e) => e.text), [
      "POST /api/agreements answered 422",
      "GET api.other.test/v1/send got no answer",
    ]);
    assert.ok(!JSON.stringify(entries).includes("secret"));
  });

  it("does not log the widget's own requests", async () => {
    const w = world();
    w.log.start();
    w.answers.push({ status: 500 });
    await w.win.fetch("https://app-avokaido-eu.web.app/idea/x/session");
    await tick();
    assert.equal(w.log.take(), null);
  });

  it("logs a refused XMLHttpRequest", () => {
    const w = world();
    w.log.start();
    const xhr = new w.win.XMLHttpRequest();
    xhr.open("PUT", "/api/templates/7?x=1");
    xhr.send("body");
    xhr.status = 403;
    xhr.fire("loadend");
    assert.equal(w.log.take().entries[0].text, "PUT /api/templates/7 answered 403");
  });

  it("calls a click on a button after which nothing happened a dead click", () => {
    const w = world();
    w.log.start();
    const send = el("button", {}, ["Send for signing"]);
    w.doc.fire("click", { target: send });
    w.clock.advance(DEAD_CLICK_MS);
    const { entries } = w.log.take();
    assert.equal(entries[0].kind, "dead_click");
    assert.equal(entries[0].text, 'button "Send for signing": nothing happened after a click');
  });

  it("says when the dead button was disabled", () => {
    const w = world();
    w.log.start();
    const send = el("button", { disabled: "" }, ["Send"]);
    w.doc.fire("click", { target: send });
    w.clock.advance(DEAD_CLICK_MS);
    assert.match(w.log.take().entries[0].text, /it is disabled, and nothing says why/);
  });

  it("is not a dead click when the page changed, a request went, or the address moved", async () => {
    for (const happen of ["change", "request", "address"]) {
      const w = world();
      w.log.start();
      w.doc.fire("click", { target: el("button", {}, ["Next"]) });
      if (happen === "change") w.mutate(w.doc.body);
      if (happen === "request") await w.win.fetch("/api/next");
      if (happen === "address") w.win.location.pathname = "/agreements/2";
      w.clock.advance(DEAD_CLICK_MS);
      await tick();
      assert.equal(w.log.take(), null, happen);
    }
  });

  it("judges a click when the next comes, on what happened before it", () => {
    const w = world();
    w.log.start();
    w.doc.fire("click", { target: el("button", {}, ["Send for signing"]) });
    w.clock.advance(CLICK_GAP_MS);
    w.doc.fire("click", { target: el("button", {}, ["Next"]) });
    w.mutate(w.doc.body); // the second click's answer, not the first's
    w.clock.advance(DEAD_CLICK_MS);
    assert.deepEqual(w.log.take().entries.map((e) => e.text), ['button "Send for signing": nothing happened after a click']);
  });

  it("leaves a click undecided when the next comes too soon", () => {
    const w = world();
    w.log.start();
    w.doc.fire("click", { target: el("button", {}, ["Search"]) });
    w.clock.advance(CLICK_GAP_MS - 100);
    w.doc.fire("click", { target: el("button", {}, ["Next"]) });
    w.mutate(w.doc.body);
    w.clock.advance(DEAD_CLICK_MS);
    assert.equal(w.log.take(), null);
  });

  it("does not count the widget's own drawing as a change", () => {
    const w = world();
    w.log.start();
    w.doc.fire("click", { target: el("a", { href: "/x" }, ["Templates"]) });
    w.mutate({ inWidget: true });
    w.clock.advance(DEAD_CLICK_MS);
    assert.equal(w.log.take().entries[0].kind, "dead_click");
  });

  it("ignores clicks on plain text and inside the widget", () => {
    const w = world();
    w.log.start();
    w.doc.fire("click", { target: el("p", {}, ["Hello"]) });
    w.doc.fire("click", { target: el("button", {}, ["x"], { inWidget: true }) });
    w.clock.advance(DEAD_CLICK_MS);
    assert.equal(w.log.take(), null);
  });

  it("names a control inside a private part by its role alone", () => {
    const w = world();
    w.log.start();
    const wrap = el("div", { "data-avokaido-private": "" }, [el("button", {}, ["Pay Anna Svensson"])]);
    w.doc.fire("click", { target: wrap.childNodes[0] });
    w.clock.advance(DEAD_CLICK_MS);
    assert.equal(w.log.take().entries[0].text, "button: nothing happened after a click");
  });

  it("calls sitting in a field without typing a stall, and typing resets it", () => {
    const w = world();
    w.log.start();
    const field = el("input", { "aria-label": "Party name" });
    w.doc.fire("focusin", { target: field });
    w.clock.advance(STALL_MS - 1000);
    w.doc.fire("input", { target: field });
    w.clock.advance(STALL_MS - 1000);
    assert.equal(w.log.take(), null);
    w.clock.advance(1000);
    assert.equal(w.log.take().entries[0].text, 'textbox "Party name": in the field 30 seconds without typing');
  });

  it("calls a field the page refused twice a stall", () => {
    const w = world();
    w.log.start();
    const field = el("input", { "aria-label": "Email", "aria-invalid": "true" });
    w.doc.fire("focusin", { target: field });
    w.doc.fire("focusout", { target: field });
    assert.equal(w.log.take(), null);
    w.doc.fire("focusin", { target: field });
    w.doc.fire("focusout", { target: field });
    assert.equal(w.log.take().entries[0].text, 'textbox "Email": the page refused what was entered, twice');
  });

  it("hands each entry over once, and counts repeats as one", () => {
    const w = world();
    w.log.start();
    w.win.console.error("same");
    w.win.console.error("same");
    const first = w.log.take();
    assert.equal(first.entries.length, 1);
    assert.equal(first.entries[0].count, 2);
    assert.equal(w.log.take(), null);
  });

  it("keeps at most LOG_MAX entries and counts the rest", () => {
    const w = world();
    w.log.start();
    for (let i = 0; i < LOG_MAX + 5; i++) w.win.console.error("line " + i);
    const { entries, dropped } = w.log.take();
    assert.equal(entries.length, LOG_MAX);
    assert.equal(dropped, 5);
  });

  it("ends by itself after WATCH_MAX_MS, and a stopped log hands over nothing", () => {
    const w = world();
    w.log.start();
    w.win.console.error("before");
    w.clock.advance(WATCH_MAX_MS);
    assert.equal(w.log.active(), false);
    assert.equal(w.log.take(), null);
    assert.equal(w.win.fetch, w.fetchFn);
  });

  it("cuts a long message short", () => {
    const w = world();
    w.log.start();
    w.win.console.error("x".repeat(5000));
    assert.ok(w.log.take().entries[0].text.length <= 200);
  });
});
