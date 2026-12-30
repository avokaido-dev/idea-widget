# Changelog

## Unreleased

**The console's develop studio can ask for the page copy.** Avokaido's console
shows an app in a frame beside its Develop chat. The widget on that page now
answers the window around it, when that window is at the widget's own origin
(`data-origin`, by default where the script was loaded from):

- `avokaido:studio` is answered at once with
  `{ type: "avokaido:studio", pageCopy, path }`: a widget is here, whether it
  gives copies, and the page's path.
- `avokaido:copy { id, path? }` is answered as it is for the box
  (`{ type: "avokaido:copy", id, copy }` or `{ …, error }`).

Nothing else is taken from that window, every other window is still ignored,
and `data-page-copy="off"` answers `off` here as well.

**The chat's intro comes once.** It counts as seen as soon as it is on screen.
Before, only Skip, Escape, the launcher or the last card counted, so somebody
who reloaded or went on to another page met it again, and an app that takes the
widget down on some pages showed it over and over.

**Updates for somebody the app did not name.** The chat now remembers people by
the sign-in of an app built with Avokaido, or by the browser alone (like an
anonymous cart). It hands the widget a count-only news ticket,
`avokaido:news-ticket { ticket }`, which the widget keeps per link in the site's
localStorage (`avokaido.ideas.news-ticket:<key>`) and sends as
`X-Avokaido-News-Ticket` for the badge when the app gave no token. It names
nobody and is good only for "N updates". It is dropped at its first 404.

**Updates on their suggestions, on the launcher.** For a person the app signed
in with a token (`identify({ token | getToken })`), the widget asks once per
page load how many of their suggestions moved since they last opened the chat
(`GET /api/idea/visitor/:key/news`, token in `X-Avokaido-Identity`, no cookie).
The launcher shows the waiting-request dot with the count in words ("1 update
on your suggestions"); a request waiting is said first. The host page gets
`avokaido:news { updates }`. Opening the box clears it. Nothing is kept in the
site's storage.

## 1.29.0

**Other pages of the site, copied for the design canvas.** The box's design
canvas (AVO-1371) shows a test copy of the page you are on. A link to another
page of the same site now opens a test copy of that page too:

- The copy keeps where such a link goes, as a path from the site's root
  (`/about`) and nothing after it: never a query, where `?token=` lives. A
  link off the site, or within the page, is left as it is.
- `avokaido:copy` from the chat may name a page, `{ id, path }`. The widget
  opens it out of sight in a frame the size of the window, waits for it to
  draw itself (fonts in, nothing changing for 0.4 s, at most 6 s), copies it
  the way it copies this page, and takes the frame away (`copyOtherPage`).
  Errors are as before, plus `path` (not a page of this site) and `timeout`
  (20 s).
- The widget inside that frame stays asleep (`data-avokaido-copy`): no
  launcher, no conversation, nothing sent.

**Remembering who suggested what.** `identify()` and `options.user` take a
`token` (or a `getToken` function): a short HS256 JWT the app's own server
signs with the link's identity secret. The widget hands it to the chat on
every open, and again when `identify()` changes who is signed in, as
`avokaido:identity { identityToken }` (null when nobody is). Never decoded
here, never put in an attribute; only an own property of the object counts,
as for `getIdToken`. See "Remembering who suggested what" in the README.

## 1.28.1

**The page copy keeps a site's photos.** A picture over 200 KB is drawn again
before it goes into the copy (`copyPage`):

- at twice the size it is shown on the page, 480–1600 px on its longest side;
- as WebP, or JPEG where the browser writes no WebP (Safari). A see-through
  PNG stays PNG.

Until now, every picture over 1.5 MB was left out, and some sites' photos are
all that heavy: 1200 × 896 PNGs of 1.6–2.0 MB showed as blank boxes (AVO-1371).

- SVG, GIF, fonts, a picture the browser cannot draw, and one that would not
  come out lighter all stay as they are.
- A cross-site picture the browser refuses from its own cache is fetched once
  more from the network. This happens when the page showed it before its site
  allowed reading it.

## 1.28.0

**A problem log while somebody tests a flow.** The box can test a flow with
somebody from the team — walk it, or watch them walk it — and say where it got
in the way. Much of what gets in the way never shows on the screen it reads,
so while a test runs (`avokaido:watch { on: true }` from the chat) the widget
keeps a short log: script errors and uncaught promises (message, path and
line, never the stack), `console.error` text, requests answered 4xx/5xx or
never answered (method, address without its query, status — never a body),
pictures and scripts that did not load, clicks on a control after which
nothing happened for 1.5 s (`dead_click`), and fields somebody sat in for 30 s
without typing or that the page refused twice (`stall`).

- What it noted since the chat last heard rides on the next `avokaido:page`,
  `avokaido:stepped`, or `avokaido:problems` (asked for with
  `avokaido:problems { id }`) as `problems: { entries, dropped }`.
- Scrubbed as a reading is, each text cut to 200 characters, at most 50
  entries, a repeat counted once; the widget's own requests and lines left out.
- Nothing is listened to or wrapped before a test starts, and `fetch`,
  `XMLHttpRequest`, `console.error` and every listener are put back when it
  ends — `avokaido:watch { on: false }`, 30 minutes, or `destroy()`.
- A click followed by another within 400 ms is not judged at all: what the
  page did next could answer either one.
- `debug: false` (`data-debug="off"`) never keeps one; neither does
  `pageAgent: false`. An older chat never sends `avokaido:watch`, so nothing
  changes for it.

## 1.27.0

**"See it now" shows the new build.** When something built from the box went
live, the chat only said "reload the page to see it", and a reload a moment
too early drew the old site again — people cleared their cache to get past it.
The chat's **See it now** now sends `avokaido:reload` (`{ buildId }`), and the
widget reloads the page once the site serves that build: it asks the page's
own address with `HEAD`, past every cache, once a second until the
`X-Avo-Build` header the Avokaido router sets names it, and reloads then —
at once without a `buildId` or when a request fails, and after 15 seconds
whatever the header says. The page hears a cancelable `avokaido:reload` first
(`detail.buildId`); one that calls `preventDefault()` keeps the page as it is.
The chat is told `avokaido:reloading`. A second press while it waits is
ignored.

## 1.26.1

**A page still loading is read once it has loaded.** A click that goes to the
next screen of a single-page app often draws a placeholder first. The box read
the page 450 ms after the click, got the placeholder's "Loading…", and said the
page was still loading while everything was on screen. Before every reading, a
step's and the chat's own, the widget now waits while the page shows something
marked busy (`aria-busy="true"`, or a progress bar with no value), for two
seconds at most, then reads it.

## 1.26.0

**The chat introduces itself.** The first time somebody sees the button, the
avocado wakes up and a short, animated intro shows what the chat is for: a
message typing itself ("this is the chat"), a cursor finding a button ("point,
ask, find"), and — when the page has a get-started tour to offer
(`window.avokaido.tour`, from Avokaido's onboarding module) — "want a guided
tour?", whose yes starts that tour. Swedish or English from `<html lang>`,
coloured with the site's own theme, still for anybody who asked for less
motion, and full width on a phone. Shown once per browser and once per
identified person (`avokaido.ideas.intro`). On by default; a team turns it
off in Chat options, which reaches the widget as `intro: false` on the
audience answer. The page hears `avokaido:intro` on the window
(`{state: "start" | "done" | "skipped", tour}`), and
`window.avokaido.replayIntro()` shows it again.

## 1.25.0

**Flutter apps.** Flutter draws on a canvas; a reader sees its accessibility
tree, which only the app — or a person's own key — can switch on. Before the
box reads a Flutter page whose tree is off, `avokaido:read-request` fires on
the document (the Dart package's `onReadRequest`, 1.2.0, calls
`ensureSemantics()`), and the page is read once the tree is there, within a
second and a half. A page still unreadable is read as exactly that:
`page could not be read: it is drawn on a canvas (Flutter) and its
accessibility is off` — never an empty page that reads as still loading.
With the tree on, steps press Flutter's own controls.

**Going to a page stays in the app.** After the app's own router
(`avokaido:navigate`, now also the Dart package's `onNavigate`), a page is
reached in place: a hash-routed app by its hash, any other by the history API
and `popstate`, which every single-page router follows. Only when nothing on
the page changed does the browser load it.

**Now.** Every reading carries the person's local day, time and time zone —
`now: Thursday 12 November 2026, 10:02 (Europe/Stockholm, UTC+01:00)` — so
"today at 10" means their today.

## Unreleased

- The box's frame asks for the microphone (`allow="… microphone"`), so the
  chat's Hands-free switch can listen. The browser still asks the person
  first; before, it refused at once without asking, because the box is on
  another origin than the page it sits on.
- The box opens in its corner by the launcher every time, even after it was
  dragged earlier in the session. Only the place is reset: the conversation
  and the size the person chose are kept.

## 1.24.0

**Faster, and seen to happen.**
- A step waits for the page only as long as it needs: 450 ms after a click,
  a page or an action, 60 ms after a field, a pick or a point, none after a
  lookup (`settleFor` in `src/page.js`).
- A control the app drew again since the page was read is found again by
  its role and name, when exactly one matches, instead of failing.
- `avokaido:tuck { on }`: while the box works, the dock shrinks to a strip,
  moves off whatever a step touches, and a pill at the top of the page says
  "Avokaido is helping" with **Stop** (`avokaido:stop` to the chat). A dot
  goes to each field or button before it is used, then fades; none of it
  moves for somebody who asked for less motion.

**Point and ask.** `avokaido:pick { id }`: the next click on the page is
the person showing the box what they mean. It is taken in the capture phase
and never reaches the page; the dock steps aside; Escape, `avokaido:unpick`
or a minute cancel. Answered `avokaido:picked { id, label, context }`: the
element, its row (with the table's column names), card or form, under the
same rules as a reading.

**What the page is saying.** A reading lists `alert "…"` lines (role
`alert`/`status`, `aria-live`) and a field's own error (`aria-invalid` with
`aria-errormessage`/`aria-describedby`), and returns `alerts`, at most three,
for the chat's suggested questions.

**Facts the box can look up.** Read-only lookups the app registers, like
actions with `get` instead of `run` (`facts`, `setFacts()`,
`window.avokaido.facts`). The `look_up` step never waits for a yes; the
answer goes back on `avokaido:stepped` as `data`: JSON, contacts replaced,
cut at 4,000 characters. `avokaido:open` carries `facts`.

Also carries the chat's `stepId` across a page load — missed from 1.23.0.

## 1.23.0

**The box can help people on the page they are on.** It reads the page as a
short outline (`avokaido:read` → `avokaido:page`), and does one step at a
time for the person who asks (`avokaido:step` → `avokaido:stepped`): point at
something with a note beside it, click, type, pick an option, scroll, go to a
page here, or run one of the app's actions. New in `src/page.js`.

- Every step is checked on the page, whatever the chat asked: nothing hidden,
  disabled, gone, or part of the box; never a secret field (its value is not
  read either), never another site; nothing inside `data-avokaido-no-act`,
  and nothing read from `data-avokaido-private`.
- A click that submits a form, or is named with a word there is no taking
  back (delete, send, pay, sign, …), and every app action, waits for the
  person's yes: answered `confirm`, done only when sent again `allowed`.
- Typing goes through the field's own value setter and fires `input` and
  `change`, so React and other frameworks see it.
- `avokaido:step`, cancelable, fires on the page before every step.
- A step that takes the page somewhere opens the box again on the page it
  lands on, and the chat is told which step it was (`open.resumed`).
- `pageAgent: false` / `data-page-agent="off"` turns it off for a page.
- `avokaido:open` carries `pageAgent`. A chat from before this ignores it and
  never reads; an older widget never sends it, and the chat then does not try.

**Upstreamed from 1.21.1 (AVO-829).** A parked dock and a preview's ducked
scrim are `visibility: hidden` as well as transparent, so an iPhone's swipes
reach the page under them.

## 1.22.0

**The box can run things in your app — only what your app registers.** An
app declares its actions in code (`actions` on `createIdeaWidget`,
`widget.setActions(list)`, or `window.avokaido.actions.set / register /
unregister` with the script tag, queued when called before it loads): an
`id`, a `name`, a sentence (`about`), up to six `params`, and a `run(args)`
function of its own. The chat may only pick one and fill in the values; it
shows the person what it is about to do, and only on **Do it** asks this
script to run it (`avokaido:action`). This script calls `run` with the
declared params as strings, and answers `avokaido:acted { id, ok, message }`
— a throw or a rejection is `ok: false` with its message, an unknown action
`"No such action"`.

- `run` stays in the page: every `avokaido:open` carries the list without
  it (`actions`, absent when there are none), and nothing else.
- No credential is carried and nothing is authorised here: `run` works in
  the app's own session, with the app's own checks.
- Caps, which the chat shares: 20 actions; `id` `/^[a-z0-9][a-z0-9-]*$/` up
  to 40; `name` 40; `about` 200; 6 `params`, each `name` like an id up to 30
  and `about` 120; `message` 300. What does not fit is left out whole, with
  one warning.
- `avokaido:action` fires on the page after each ask, with `{ actionId,
  args, ok }`.
- A chat from before this ignores `actions` on `open` and never sends the
  message; an older script never sends `actions`, so the chat offers none.

**A button under an answer takes the page there.** The box can now answer
simple questions about the app it sits on ("where are receipts?") and offer
the page as a button. Pressed, the chat asks for it (`avokaido:navigate`), and
this script checks it is a plain path on this site, says it took it
(`avokaido:navigated`), and goes there.

- The app gets the first word: a cancelable `avokaido:navigate` event on the
  page, whose `detail.path` an app that routes itself can take to its router
  with `preventDefault()`. The box then stays open.
- Otherwise it is a normal navigation, and the box opens again on the page it
  lands on (once, within a minute).
- A chat from before this never sends the message; an older script never
  answers it, and the chat then moves the page itself from the press.

## 1.21.0

**Who sees the button, in groups.** The audience check now understands the
console's groups of rules: any group admits, and a group can exclude. Beside
people, pages and traits, a group can name countries (decided from the
visitor's time zone), languages (the browser's) and a percentage of visitors
(a stable bucket per visitor). Avokaido settles what it can and hands the page
what is left of each group; the page decides pages, languages and the
percentage, so no path of the page and nothing of the visitor's languages is
sent.

- The check asks about the visitor whenever the link says to (`ask`), even
  about nobody — a country rule needs the time zone, which only the page can
  state. The POST carries `tz` and `visitor` (null for nobody).
- The percentage is dealt by the visitor's `id`, else `email`, else an
  anonymous id this browser makes up and keeps (`avokaido.ideas.vid`). The
  id is never sent: the bucket is FNV-1a of a salt and the id, worked out on
  the page.
- An answer without groups — a backend older than this file — is decided
  exactly as before: `show`, and the link's `paths`. A 404 still shows to all.

Release after the backend that answers with groups, and before the console
that writes them.

## 1.20.0

**A preview of the change fills the whole window.** "Open bigger" on a
before-and-after (`avokaido:wide`) made the box a centred panel of at most
1200 by 820 over a dimmed page; it now covers the whole window, edge to edge,
with no radius, border or shadow, until the preview closes. Closing it still
hands back the box exactly where and how big it was. On a phone nothing
changes: the box was the whole screen already.

## 1.19.0

**A copy of the page, for a before-and-after.** When somebody asks to see
their suggestion on the page before sending it ("Yes, show me" in the chat),
the chat asks this script for a copy of the page (`avokaido:copy`) and the
change is drawn into it and shown beside it.

- Taken at that moment, not before: the markup as it is now, every
  stylesheet the page can read, and its own fonts and pictures inside the
  copy (a picture another site does not allow reading becomes a blank of the
  same size).
- Left behind: scripts, frames, this widget, and whatever was typed. Emails
  and phone numbers in the text are replaced.
- `pageCopy: false` / `data-page-copy="off"` switches it off; the chat then
  draws the change from the code, as before.

## 1.18.0

**The box wears the dark side of the brand sheet on a dark page.** The
design system in Avokaido now holds a brand sheet with light and dark
colours, and the audience check's `theme` can carry `dark: { primary,
background, text }`.

- The page decides which side: its read background (off the elements, or a
  canvas app's pixels), else the browser's dark-mode preference before the
  page has drawn — what a Flutter app on `ThemeMode.system` follows.
- A sheet with only light colours on a dark page keeps its primary and
  leaves the background and text to the page, rather than putting a light
  box on a dark site.
- The app's own `theme` / `data-theme` still wins, value by value, over
  either side.

## 1.17.1

**Moving the box by its header follows the pointer smoothly.** The chat
draws its own header, so it measured the drag and sent every step to this
page — and its main thread is busy drawing, so the steps came late and in
bursts (on Courtside, gaps of 35–65 ms where 19 were sent). The box lagged
and stuttered. Now, when the chat says where the press was (`sx`, `sy` on
`avokaido:grip` `start`), the frame stops taking the pointer for the drag
and this page follows it directly, as it does for the corner resize. A
browser that keeps the pointer with the frame still moves the box by the
frame's reports.

## 1.17.0

**The round button is the Avokaido mark, and it fills as the chat
understands.** `launcher: "icon"` used to be a lightbulb. It is now the
Avokaido mark — the one behind the conversation — and while somebody is
talking to the box it fills from the bottom like liquid with the chat's
"% understood": a spring level, a slow wave that sloshes when the number
jumps, a breath while a reply is being written, one bounce when the request
is ready. Pointing at it says "45 % understood" (or "Thinking…"). Solid
again once nothing is going: not started, started again, sent.

- The chat says how far it is with `avokaido:level` (`{ percent, thinking,
  active }`); the pill gets the same words in its bubble.
- One animation-frame loop, and only while something moves; reduced motion
  holds it still.

**Which button, chosen without a release.** The team can choose the pill or
the round mark in Settings → Design system (`launcher` from the audience
check), and each person can switch in the box's More menu
(`avokaido:launcher`, kept in `avokaido.ideas.launcher`). Order: the
person, the team, the code. Never over `launcher: "none"`.

- `avokaido:theme` adds `launcher` (null where there is none to switch)
  and `launcherLabel`, for the menu's words.
- An unrecognised `launcher` is the pill, as it always looked.

## 1.16.0

**The box wears the design system your team saved in Avokaido.** Until now
it only read the page — on a Flutter app, three colours off the screen, with
Avokaido's fonts and corners. Now the audience check also answers `theme`:
the primary, background, text, fonts and corners from Settings → Design
system for the link's app (or for all apps), worked out from the saved tokens
by the server.

- Order: the person's choice, then the team's `look`, then the app's own
  `theme` / `data-theme`, **then the design system**, then the page. The code
  outranks the design system value by value; the page fills what neither
  gives. Fonts and corners now reach a canvas app's box.
- A canvas app is still read again while it has not drawn and the look still
  leans on it — including when the code or the design system gave a primary
  but not the background. The remembered brand stands in for every role they
  leave out until then.
- **The colours read off the page are reported**, so the team sees them in
  Settings ("Read off the site") and can keep them with one press:
  `POST /api/idea/look/<key>` with `{ primary, background, text }`, only
  when the page itself gave the primary, once per page view, no credentials.
- `systemTheme` and `withSystem` in `src/theme.js`.

## 1.15.1

**A Flutter app keeps its look from screen to screen, and after a refresh.**
On Courtside's booking week the only colour strong enough for a brand is one
small avatar; the rest is sage. On a big window that avatar shrank under the
read's floor, the read found no brand, and the whole match — the dark
background and light text it had found too — gave way to Avokaido's cream.
Refreshing on that screen did it every time; arriving from the sign-in
screen, which is full of the green, did not.

- **The brand floor is on the real screen.** A colour counts as the brand
  when it covers 0.03% of the read's sample *or* about a 20 × 20 badge of the
  window, whichever is less. Up to about 1440 × 900 nothing changes; on
  bigger windows a small brand mark is no longer lost.
- **The site's brand is remembered.** A brand read off one screen is kept in
  that site's storage (`avokaido.ideas.brand`: the primary, background and
  text, three colours and nothing else). A later screen with the same
  background and no brand of its own uses it, and while a canvas app has not
  drawn yet after a refresh the remembered look stands in instead of Avo's
  green — the read that follows still happens and wins. A different
  background (a switch to light mode) is a different look, and memory is not
  used.

## 1.15.0

**Each person can switch the box between the site's colours and
Avokaido's, for themselves.** The box's More menu (the chat's half) says
"Use Avokaido's colours" or "Use this site's colours" and sends
`avokaido:look`. The widget keeps the choice in this browser
(`avokaido.ideas.look`), puts it on the launcher and the box at once, and
tells the chat. It never changes the host page, and nobody else's box.

- Order: the person's choice, then the team's (`look` from the audience
  check, set in the console), then the app's `theme` / `data-theme`. "This
  site's colours" undoes an `"avo"` from the team or the code for that
  person only.
- `avokaido:theme` now also carries `look` (`"avo"` | `"site"`) and
  `siteLook`: whether the page has colours to match, so the chat offers
  the switch only when there is somewhere to switch to. On Avokaido's look
  the page is read once more to know.

## 1.14.0

**The team can choose Avokaido's look over the site's, from the console.**
Until now, a widget that matched the site's colours could only be taken
back to Avokaido's look in the app's own code (`data-theme="avo"`), which
means a release of the app.

- The audience check, which the widget already waits on before showing its
  button, now answers the link's `look`. `"avo"` turns page-matching off
  for that page view, before the button is first shown, so it is never seen
  in the site's colours first. It wins over the page and over a `theme` /
  `data-theme` given in code.
- Anything else, or no `look` at all (an older backend, the 404 fallback),
  changes nothing.

## 1.13.1

**The launcher on a Flutter app takes its colours from the start, too.**
1.13.0 read the app's screen when the widget mounted and when the launcher
was first shown. If Flutter had not drawn yet by then, the launcher kept
Avo's green until somebody opened the box. That happens in a tab opened in
the background, which the browser does not draw, or on a slow load.

- `matchTheme` now says `waiting: true` when Avo default stands only
  because a canvas app has not drawn yet (`readCanvas` gives
  `{ readable: false, waiting: true }`). A canvas the browser refuses does
  not wait.
- The widget then reads again after 0.5, 1, 2, 4 and 8 seconds, and no more.
  In a hidden tab it waits until the tab is looked at, instead of using up
  those tries.

## 1.13.0

**A Flutter app gets its own colours too.** An app drawn into a canvas —
Flutter web, `data-render="canvas"`, or a canvas over 60% of the window — has
no elements to read, so until now it always got Avo default. Now the widget
reads the app's screen itself.

- **Read off the pixels.** The app's canvases (for Flutter, only the ones in
  its glass pane) are drawn small, about 120,000 pixels, into a canvas of the
  widget's own that never goes on the page. Exact colours are counted there.
  The **background** is the most-drawn neutral colour covering 15% or more.
  The **primary** is the strongest colour by strength × √area, with the same
  0.06 floor as a button. The **text** is the most-drawn colour under that
  floor that holds 4.5:1 on the background. Fonts, size and corners are not
  in the pixels, so they stay Avo's. The rest is worked out as before, so
  Courtside's dark booking week gives a #0F1511 box, #C0C9C1 text and a
  #34735C button, where it used to be Avo's cream.
- **Read on load, on Flutter's first frame (`flutter-first-frame`), and on
  every open**, in a few milliseconds. A canvas that has not been drawn yet,
  or that the browser will not hand over (a picture from another site on it),
  gives Avo default until the next read. Only three colours come out of the
  read; the pixels are counted and dropped, and never sent anywhere.
- The app's own `theme` / `data-theme` still wins, value by value.

## 1.12.0

**It looks like your site, opens under your menu, and the chat draws its own
header.** The host-page half of the "Suggest a change" redesign.

- **Theme matching.** The widget reads your page — the primary colour from a
  `--brand`-style variable or your most prominent coloured button, your text
  and background colours, fonts, text size and button radius — and works the
  rest out with contrast checks (the design handoff's matcher, ported line for
  line in `src/theme.js` and held to its example themes in
  `test/theme.test.mjs`). The launcher is your primary with on-primary text and
  hover, in your body font; the box is a card in your background colour with
  your radius + 8, a 1px border and a shadow tinted with your text colour (none
  of those on a full screen). Read on load and again on every open, read-only.
  No primary found means Avo default, everywhere — now #2C4112 on #F5F3EC with
  a 20px card, from avo-design-tokens, where the launcher used to be #2f6b3b
  on a white 16px card.
- **Canvas apps** (Flutter web, `data-render="canvas"`, or a canvas over 60%
  of the window) are not read, and get Avo default unless you give a theme.
- **`data-theme` / `theme`**: your app's theme as JSON with plain values
  (`{"primary":"#3451D1","radius":10}`), which wins over the page value by
  value — or `"avo"` to switch matching off. Bad values are dropped and bad
  JSON ignored, with a warning.
- **Top-menu mode opens under the item.** `openIdeas(element)` (or the click's
  event, or a rectangle for a canvas app) opens the box 8px under that item,
  left- or right-aligned to stay on screen, above it when there is no room
  below. With `launcher: "none"` and no argument it uses what was pressed in
  the last 1.5 s, so existing `openIdeas()` calls get it too. A menu open does
  not overwrite where the person dragged the box.
- **A request waiting** in the closed box puts an accent dot on the launcher,
  and pointing at it says "Your request is ready to send" or "Your request is
  waiting" (also in its accessible name). New `avokaido:pending` event on the
  document, `detail.state`, for an app with its own menu item.
- **The round lamp names itself** in a dark bubble when pointed at, instead
  of the browser's `title` tooltip.

**New messages with the chat** (see "Messages between the widget and the chat"
in the README):

- From the chat: `avokaido:chrome` `{ own: true }` hides the widget's
  invisible grip, its × and its corner bracket, because the chat draws its own
  header (tabs, More, ×) and resize arc — every edge and corner but the top
  right still resizes; `avokaido:x` is the chat's own ×; `avokaido:grip`
  `{ phase, dx, dy }` moves the box by the chat's header, in screen pixels
  since the press; `avokaido:pending` `{ state }`.
- To the chat: `avokaido:theme` `{ vars, matched, from, src, full }` on ready
  and before every open; `avokaido:layout` `{ full }` on ready, before every
  open, and whenever the window crosses the full-screen line (561 × 441).

A chat that sends none of the new messages gets the box it had — grip, × and
all — in the new colours. The chat half ships in cloud_services' matching
release.

## 1.11.0

**Room for a preview of the change.** The framed page can now show a
clickable preview of a suggested change before it is sent, and a preview
wants something like the size it will run at — more than the console's 768
by 640 in a corner. So the page can ask for a centred panel:

- **`avokaido:wide`** makes the box a panel in the middle of the window,
  `min(1200px, 94vw)` by `min(820px, 90vh)`, over a dim scrim that covers
  your page and the launcher. A click on the scrim does nothing; the preview
  has its own close. The × and Escape still close the whole box.
- **`avokaido:narrow`** hands back exactly the box that was there before —
  the conversation's size or the console's, in its corner or wherever it had
  been dragged or resized to. Nothing about that box is changed by the panel,
  and it is not re-clamped against the panel's size while it is up.
- **Closing drops the panel**, so the next open is the box as it was before
  the preview, with no scrim. A panel is never put up behind a box that is
  not showing.
- **On a phone**, or any viewport where the box is already full screen, the
  panel is the same full screen and there is no scrim; `narrow` still puts
  the state right.
- Ducking for a screenshot takes the scrim with the box.

Nothing changes on your page until the framed page sends `avokaido:wide`,
which the hosted interview does from cloud_services' matching release. A
page that sends it to an older widget gets the box it already had.

## 1.10.0

**The box can be resized, and a zoomed-in browser gets a box it can use.**

- **Resize it** from any edge, or from the bottom corners and the top-left
  one; the top right is the close button. The top-left corner, the one to
  pull on a box in the bottom right, shows a bracket on hover and takes the
  arrow keys (left and up grow it, right and down shrink it). Never smaller
  than 300 by 380, never past the window. The size is remembered per host
  page, like the position, and fitted to the window again when it changes.
  The console's wide box is its own and leaves the chosen size alone.
- **Full screen on a short viewport too**, not only a narrow one: below 440
  pixels tall — which is what a browser zoomed to 200% or more is — the box
  takes the screen, as it does on a phone.
- **Full screen even after a drag.** A box somebody had moved carried its
  position inline, which beat the full-screen rule, so the one person who
  had moved it never got the full screen on a phone.
- **A corner box's top stays in the window.** It sits 88 pixels off the
  edge, but its height was only capped at the viewport less 32, so on a short
  window its header and close button went above the top.

Pages built for 384 by 588 should handle any size from 300 by 380 up. The
hosted interview does from cloud_services' matching release.

## 1.9.0

**The chat opens in a blink, and is where you left it.** The chat is a whole
web app, and it used to be built on the click and thrown away on close — so
every open was several seconds of a white box. Now:

- It is **built ahead**, out of sight: `data-preload` / `preload` is
  `"intent"` by default (when the launcher is pointed at, focused or
  touched, or after a few idle seconds once the tab is visible), `"eager"`
  (as soon as the launcher may show), or `"off"` (only on the click, as
  before). Built ahead, it holds no connection until it is opened.
  `widget.warm()` builds it now, for an app that knows better.
- **Closing keeps it**, out of sight, so reopening is instant and the
  conversation is where it was left. It is thrown away once finished with:
  after a suggestion is sent, or when the page asks to be closed.
- It is **told where the person is on every open** (route and context), so a
  chat kept across pages still files the screen the suggestion was made on.
- It **connects ahead** to where the chat loads from (`<link
  rel="preconnect">` to Avokaido and to the renderer's CDN), and **focuses
  the chat** on open, so the first keystroke lands in it.
- **Escape inside the chat** now closes the dock. Focus is in the chat once
  it opens, so the key never reached the page's own listener; the chat
  passes it on.
- New events: `avokaido:painted` (`detail.bootMs`).

**One change to what leaves your page:** when you pass `getIdToken`, the
token it returns is also handed to the chat when it opens — posted to
Avokaido's own origin only, never `*` — so the chat can show the
workspace's own people what building a request would take. It still goes
nowhere but Avokaido.

## 1.8.0

**A signed-in user can be proven, not just described.** `identify()` takes a
`getIdToken` function beside `id`, `email` and `traits`. For a link limited to
certain visitors, the audience check asks it for the user's ID token and sends
it as `Authorization: Bearer`; Avokaido verifies it against the app's own
sign-in and reads the visitor's id, verified email and `role` from it. That is
what a link's new **Verified sign-ins only** rule needs — for apps whose users
sign in through Avokaido (Avokaido hosting with sign-in turned on).

The function is kept in memory and never serialised, put in an attribute or
posted; only the token it returns leaves your page, in that one header, with
`credentials: "omit"` as before. It has to be the object's own property, so a
Firebase `User` passed as it is still only describes the visitor. A throw, a
rejection or no answer within four seconds checks without it. Nothing changes
for a page that does not pass it.

## 1.7.0

**The close button goes under the dock's own scrim.** The close button and the
drag grip sit over the framed page, so when that page opened something over
itself — a screenshot shown full size — the close button stayed lit and
pressable on top of the dimmed dock. The framed page can now say when it is
showing a scrim (`avokaido:cover`) and when it has stopped
(`avokaido:uncover`); in between, the widget dims the close button to match and
neither it nor the grip takes a click. Nothing changes on your page.

## 1.6.1

**Page rules follow a single-page app at once.** `pushState` fires no event, so
a link with page rules only noticed a change of screen on its half-second
check, and the launcher could stay up to 500ms on a page it was ruled off —
long enough to be seen on a loading screen. Where the browser has the
Navigation API, the widget now listens to its `currententrychange`, which fires
as the app changes screen; the half-second check stays for browsers without
it. Nothing is patched on your page, and nothing else changes.

## 1.6.0

**The launcher can be moved.** Hold it and drag it anywhere; let go and it
glides to the nearest of the four corners. Corners only, on purpose — a button
left in the middle of your page is over whatever your page puts there, and the
dock is laid out to open above a corner. The corner is remembered per browser
(`avokaido.ideas.corner` in your origin's localStorage) and wins over
`data-position`, which now says where the launcher *starts*. The dock follows
it to its new corner, open or closed.

A press is still a press: nothing moves until the pointer has travelled five
pixels, and the click that ends a drag does not open the dock. On a phone a
finger on the launcher moves it rather than scrolling the page.

**The launcher is a toggle.** Pressing it while the dock is open closes it,
and `avokaido:closed` reports that as `reason: "launcher"`. It carries
`aria-expanded`.

**24px from the corner, not 20.** Launcher and dock both, so neither sits
against the edge of the window. The dock still opens 88px from the corner, so
the gap between the two is 16px rather than 20px.

Nothing else changes: same API, same size, and nothing new leaves your page.

## 1.5.0

A link can now choose **who sees the button**: signed-in visitors only,
certain addresses or `@domains`, visitors with certain traits
(`role = admin, owner`), and certain pages (`/settings*`). Set it per link in
Feature ideas; tell the widget who is looking with `data-user-id`,
`data-user-email` and `data-user-traits`, or `avokaido.identify()`. See
"Choosing who sees it" in the README.

The launcher now waits for the link to answer before it appears — one cached
request per page view, and a second only for a link with people rules. It
stays hidden if the link is switched off, is embedded on an origin its list
does not allow, or cannot be reached. `openIdeas()` follows the same answer.

It is visibility, not access control, and is documented as such.

Also new: `data-launcher="icon"`, a round lightbulb in place of the labelled
pill; and, for a page that opens the dock from its own menu item, an
`avokaido:visibility` event and `avokaido.isShown()` saying when that item
should show.

## 1.4.0

The launcher is Avokaido green — `#2f6b3b` rather than `#1f7a4d`, and
`#24552e` on hover.

It is the same green as the interview that opens out of it. Those were two
different greens, which nobody sees side by side, because the button is behind
the box it opens — but they are seen about four hundred milliseconds apart,
and that is close enough to notice. The close button's greys move onto the
same scale for the same reason.

Nothing else changes: same size, same shape, same shadow, same position, same
API, and nothing new leaves your page. If you have overridden the launcher's
colour from your own stylesheet you are unaffected — the widget draws inside a
shadow root and your override was never reaching it anyway; if you want a
different colour, that is still a feature request.

## 1.3.0

The widget now sends the page's **route** — `location.pathname` plus the hash,
so `/#/calendar` — alongside the origin it already sent. Which screen somebody
was on is the first thing anybody implementing their suggestion has to work
out, and until now the only way to answer it was to opt into `context`, which
most embeds never will.

**The query string is never sent**, and that is the line this feature is drawn
on. `?token=`, `?email=`, `?invite=` and everything like them stay on your
page, and the query is dropped from inside the hash too: `#/session/9?tab=sets`
is sent as `#/session/9`. The reduction happens in your browser, before the
request, which is the only place that promise means anything.

A path SEGMENT can still name something — `/patients/4821` is sent as it
stands, because a route is only useful if it is the route. If your application
cannot make that trade, switch it off:

```html
<script src="…/widget/v1.js" data-key="avk_…" data-route="off" defer></script>
```

```js
createIdeaWidget({ key: "avk_…", route: false });
```

This is a change in what leaves your page, so read
[What it sends](README.md#what-it-sends) before you take it.

- `data-route` is read once at load rather than on every open, unlike
  `data-context`: whether paths may leave a site is a property of the site, not
  of a screen. Anything other than `off`/`false`/`no`/`0` leaves it on, so a
  typo fails towards the documented default.
- `routeOf` is exported for its own tests. It is internal and may change shape
  in a patch release; `createIdeaWidget` is the API.
- No change to the other `data-*` attributes, the DOM events, or the rest of
  the `createIdeaWidget` options.

## 1.2.0

A new `context` option: where in YOUR app the person is standing, so the
interview does not spend one of its four questions asking what they were doing.
A string, an object, or — preferably — a function, read at the moment the box
opens rather than when your app booted.

```js
createIdeaWidget({
  key: "avk_…",
  context: () => ({ screen: "Calendar", view: "week" }),
});
```

Opt-in, and it changes nothing for an embed that does not pass it: the frame
URL carries no `at` parameter and the interview behaves exactly as before.
Nothing is read off your page — the widget still sends your origin and never
your path. What `context` sends is what you write in it, so write a screen and
not a record.

- The frame URL is now built at `open()` rather than once at `createIdeaWidget`,
  which is what lets the context describe the screen somebody is actually on.
  No behavioural change for anything else in it.
- `flattenContext` is exported for its own tests. It is internal and may change
  shape in a patch release; `createIdeaWidget` is the API.
- No change to the `data-*` attributes, the DOM events, or the rest of the
  `createIdeaWidget` options.

## 1.1.0

The framed page may now ask the dock to stay open after a suggestion is sent,
by putting `keepOpen: true` on the `avokaido:submitted` message. Additive: an
ordinary submission does not carry the flag and closes exactly as before, and
the `avokaido:submitted` DOM event fires either way.

It exists for one case. A team member signed in inside the box builds the
suggestion they just sent — and the dock closing two seconds afterwards would
shut the console on the thing it operates on.

- No change to the `data-*` attributes, the DOM events, the `createIdeaWidget`
  API, or the hosted `/widget/v1.js` URL.

## 1.0.0

First public release. Extracted from the Avokaido monorepo unchanged in
behaviour, then split into a core module and two entry points so it can be
either pasted as a script tag or imported by a bundler.

- `createIdeaWidget(options)` — the programmatic API, new. The script-tag build
  now calls it with the tag's `data-*` attributes.
- `destroy()` — new. Removes the widget and every listener it added, for
  single-page apps that unmount the component holding it.
- `window.avokaido.destroyIdeas()` — new, the script-tag equivalent.

No change to the `data-*` attributes, the `avokaido:*` message contract, the
DOM events, or the hosted `/widget/v1.js` URL.
