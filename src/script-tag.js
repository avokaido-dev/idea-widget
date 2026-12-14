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

import { createIdeaWidget, readActions, readFacts } from "./widget.js";
import { themeOption } from "./theme.js";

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
