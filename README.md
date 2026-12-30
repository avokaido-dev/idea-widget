# avokaido-idea-widget

A suggestion box you can put in your product in one line. Your users describe
what they want changed, a hosted interview turns it into a request your team
can act on, and it lands in your Avokaido inbox.

The interview asks one question at a time, keeps a draft in front of the person
as it takes shape, and — the part that matters — gives them a rough sense of how
big the change looks *before* asking whether they still want to send it. Somebody
can withdraw a nice-to-have once they learn it is expensive. That is the feature,
not a failure.

**This repository is the embeddable half**: the launcher, the dock, the drag
handle, the screenshot handshake. It is MIT-licensed, has no dependencies, and
is about six hundred lines you can read in one sitting. The interview itself is
a hosted service — see [What this does not include](#what-this-does-not-include).

## Quick start

Paste this before `</body>`:

```html
<script src="https://app-avokaido-eu.web.app/widget/v1.js"
        data-key="avk_YOUR_KEY" defer></script>
```

That is the whole install. You get a floating launcher in the bottom-right, and
the widget is served from our CDN so a fix reaches your page without you
redeploying anything.

Get `avk_YOUR_KEY` from **Feature ideas → Embed the suggestion widget** in your
Avokaido workspace.

### About the key

**It is a public identifier, not a secret.** It goes in your HTML, so anyone who
views source can read it — the same as a Firebase web API key, a Stripe
publishable key or an Intercom `app_id`. Committing it is fine. Concealment is
not available for anything that reaches a browser, so it is not what protects
you.

What protects you is how little the key can do:

- It authorises two things, and both of them are things somebody on your team
  chose to make public: **starting an interview**, and **reading your roadmap**
  — the requests your team has explicitly published for that link. A request is
  on that list only because somebody put it there, and what the list carries is
  the title and one word for how far it has got: not the summary, not the
  problem, not who sent it.
- It cannot read your inbox, read anyone else's conversation, or file an idea
  directly.
- It is a **different key** from the server-to-server ingest key. That one can
  write straight into your inbox and is a real secret; this one is refused there.
- Every link has **daily limits** on interviews and messages, and opening
  interviews is **rate-limited per IP**. This is what actually bounds somebody
  who scrapes your key.
- You can **restrict it to your own origins** — see below.

## Restricting where it works

In **Feature ideas → Embed the suggestion widget**, each link has a list of
origins it may be embedded on:

```
https://app.example.com
https://example.com
```

The browser reports the embedding page's origin, and your page's JavaScript
cannot change what it reports. So this stops your snippet working if somebody
copies it onto another site.

**It is a deterrent, not a domain lock, and it matters that you know which.** The
key is public, so a script that is not a browser sends whatever origin it likes
and still reaches the form. What bounds that is the daily limits above, not this
list. Restricting origins is worth doing — it removes the easy case — but do not
plan around it being airtight.

**It covers starting an interview, not reading the roadmap.** An interview
writes a document and spends a model call, so it is worth gating on where the
request came from; the roadmap is a page of titles your team published on
purpose, and refusing it to somebody whose browser sent no referrer — a link
opened from Slack, a privacy browser, a sandboxed parent — would deny the
ordinary reader to protect against nothing.

Leaving the list **empty keeps the link working from anywhere**, on a smaller
daily allowance. That allowance is a separate budget from your configured
origins' one, so un-attested traffic cannot exhaust the allowance your real embed
depends on, and vice versa.

### One link for every environment

Use **one link, and the same key, everywhere**: production, staging and every
preview. Commit the key once. Your release promotes the code from staging to
production unchanged, and the key goes with it. So a separate staging key would
become production's key at the next release, and production would lose its
button if that link does not list production's address.

Instead, put every address the product is served from on the one link, in its
list of origins (**Feature ideas → Embed the suggestion widget**, see
[Restricting where it works](#restricting-where-it-works)):

```
https://app.example.com
https://staging.app.example.com
https://preview.app.example.com
```

A link with an empty list already works on all of them.

You do not need a second link to tell a test from a real request. The widget
sends the origin of the page it is on (see [What it sends](#what-it-sends)), and
your inbox labels a suggestion from staging or a preview "From stage" or "From
preview".

If you would rather not edit code to change the key, read it from your build's
environment. Give it the same value in every environment:

```sh
# Flutter web — the same key for every build
flutter build web --dart-define=IDEA_WIDGET_KEY=avk_...
```

```js
// npm, from your own build's environment — the same key for every build
createIdeaWidget({ key: process.env.IDEA_WIDGET_KEY });
```

To replace the key, use **Rotate key…** on the link. It issues a new key. The
old key keeps working on every address it has been seen on until the new key
is seen there too — 30 days at most. So you commit the new key and promote it as
usual, and production keeps its button while the release is on its way.

### Or install it

For anyone who bundles their frontend and would rather pin a version:

```sh
npm install avokaido-idea-widget
```

```js
import { createIdeaWidget } from "avokaido-idea-widget";

const widget = createIdeaWidget({ key: "avk_YOUR_KEY" });

// If your app unmounts the component holding it:
widget.destroy();
```

Both channels ship the same code. Pick the script tag if you want fixes
automatically; pick the package if you want to control when they land. See
[Versioning](#versioning).

### Dart and Flutter web

There is a Dart wrapper in [`dart/`](dart), published as
[`avokaido_idea_widget`](https://pub.dev/packages/avokaido_idea_widget). It
injects this script and bridges the events into a `Stream`, so there is still
only one copy of the widget:

```dart
await AvokaidoIdeas.install(key: 'avk_YOUR_KEY');
```

## Choosing who sees it

Each link can limit **who the button is shown to**, in **Feature ideas → Embed
the suggestion widget → (globe icon)**. Rules sit in groups: every rule of a
group must hold, any group admits, and a group can exclude instead. Leave them
all empty and everybody sees it, which is how every link starts.

| Rule | Example | Needs your page to say who is looking |
|---|---|---|
| Signed-in visitors only | — | yes — an id or an email |
| Verified sign-ins only | — | yes — `getIdToken` (apps whose users sign in through Avokaido) |
| These people | `anna@acme.com`, `@pilot-customer.io` | yes — an email |
| Visitors whose traits match | `role = admin, owner` · `plan = pro` | yes — traits |
| On these pages | `/settings*`, `/app/*`, `/#/admin*` | no |
| In these countries | `SE`, `NO` | no — decided from the browser's time zone |
| Speaking these languages | `sv`, `en-GB` | no — the browser's languages; `sv` covers `sv-SE` |
| A percentage of visitors | `10 %` | no — a stable bucket per visitor, see below |

Tell the widget who is looking with attributes:

```html
<script src="https://app-avokaido-eu.web.app/widget/v1.js"
        data-key="avk_YOUR_KEY"
        data-user-id="42"
        data-user-email="anna@acme.com"
        data-user-traits='{"role":"admin","plan":"pro"}'
        defer></script>
```

or, when you only learn it after the page loads, from code — and again with
`null` when they sign out:

```js
window.avokaido.identify({ id: "42", email: "anna@acme.com", traits: { role: "admin" } });
window.avokaido.identify(null);
```

If your app may know the visitor before the widget's deferred script has
loaded, use a helper that works either way — it calls `identify()` once the
widget is there, and otherwise leaves the visitor where the widget picks it up
when it starts:

```js
export function identifyForAvokaido(user) {
  if (window.avokaido?.identify) window.avokaido.identify(user);
  else window.avokaido = { ...(window.avokaido || {}), user };
}
```

Changing the `data-user-*` attributes later works too, which is what the Dart
wrapper does. With the package, pass `user` to `createIdeaWidget` or call
`widget.identify()`.

### When your users sign in through Avokaido

An app on Avokaido's hosting with sign-in turned on can do better than
describe its visitor: it can hand the widget the signed-in user's ID token.
Pass `getIdToken` with the visitor, and drive it from the auth state, so a
refreshed token and a sign-out both reach the widget:

```js
import { onIdTokenChanged } from "firebase/auth";
import { firebaseAuth } from "@/lib/firebase";

onIdTokenChanged(firebaseAuth(), (user) => {
  identifyForAvokaido(
    user
      ? { id: user.uid, email: user.email, getIdToken: () => user.getIdToken() }
      : null,
  );
});
```

The audience check then sends the token as `Authorization: Bearer`, and
Avokaido verifies it against your app's own sign-in: the visitor is the
token's user id, its verified email and its `role` — not what the page says.
That is what the **Verified sign-ins only** rule asks for, and a token that does
not verify, or belongs to another app, counts as nobody.

- `getIdToken` stays a function in the widget's memory. It is never
  serialised, never put in an attribute, never posted; only the token it
  returns is sent, and only in that header. There is no `data-user-*`
  attribute for it.
- It has to be the object's **own** property. Passing a Firebase `User`
  straight to `identify()` describes the visitor, as it always did, and does
  not send its token.
- A throw, a rejection, or no answer within four seconds checks without the
  token, so a bug in your sign-in hides the button from a verified-only link
  rather than leaving it undecided.

**The button stays hidden until Avokaido has answered**, so it never flashes in
front of somebody it was meant to be hidden from — and stays hidden if we cannot
be reached, since the interview it opens could not load either. `openIdeas()`
respects the same answer. A switched-off link, or one embedded on an origin its
list does not allow, now hides the button too, instead of showing one that opens
onto "No suggestion form here".

**Who is looking is decided on our side; which page is decided on yours.** Your
list of people is never published in your page source — the widget sends the
visitor's id, email and traits, they are compared and dropped, never stored or
logged. Page patterns are handed to the widget and matched in the browser, so
no path of yours is sent to decide them, and a single-page app can change screen
without asking again. Traits are matched case-insensitively, and a list
(`"roles": ["editor", "admin"]`) matches if any value does. `*` in a page
pattern matches anything; a pattern without `#` ignores the hash.

**Countries, languages and the percentage need nothing from your page.** A
country is read from the time zone the browser states (a region, never a
position), which the widget sends with the check. Languages are the browser's
own list, compared on the page and never sent. A percentage puts each visitor
in a stable bucket from their id, else their email, else an anonymous id the
widget makes up once and keeps in this browser's storage (`avokaido.ideas.vid`);
that id is never sent anywhere — the bucket is worked out on the page from the
id and a salt we hand over. The same person, signed in, lands in the same
bucket on every browser; a visitor nobody named lands in the same bucket on
every visit from the same browser.

**This chooses who sees the button. It is not access control.** Your page
describes its own visitor, so anybody who can edit it — or who posts to the
interview with the key, which is public — can describe themselves however they
like. Use it to put the button in front of the right people; do not use it to
keep anybody out. A verified sign-in proves who is looking, but the button
still only opens a suggestion box.

## Remembering who suggested what

Out of the box the chat is anonymous: "your earlier suggestions" lives in one
browser. If your app signs its own users in, your server can vouch for them,
and the chat then remembers each person's suggestions on any device, counts an
"add my voice to that request" once per person, and tells the interview a few
facts you choose (their plan, their role).

1. In Avokaido, open Feature ideas → your link → **Identify signed-in users**
   and create the identity secret. It is shown once; keep it on your server.
2. On your server, sign a short token for whoever is signed in:

   ```js
   import { SignJWT } from "jose";

   const secret = new TextEncoder().encode(process.env.AVOKAIDO_IDENTITY_SECRET);
   const token = await new SignJWT({
     email: user.email,              // optional
     name: user.name,                // optional
     traits: { plan: "pro", role: "admin" }, // optional: ≤ 20 plain values, ≤ 2 KB
   })
     .setProtectedHeader({ alg: "HS256" })
     .setSubject(String(user.id))    // required
     .setAudience("avokaido-ideas")  // required, exactly this
     .setIssuedAt()
     .setExpirationTime("15m")       // at most an hour
     .sign(secret);
   ```

3. Hand it to the widget — a function is best, so an expired token is fetched
   again on the next open:

   ```js
   window.avokaido.identify({
     id: user.id,
     getToken: () => fetch("/api/avokaido-token").then((r) => r.text()),
   });
   ```

   `token: "eyJ…"` works too. There is deliberately no `data-` attribute for
   it: every script on the page can read an attribute.

The widget never reads the token; it passes it to the chat, which passes it to
Avokaido, which checks the signature. A token that does not check out leaves
the person anonymous, exactly as before, and nothing breaks.

Once someone is signed in this way, the chat greets them by name ("Welcome
back, Omar") and says which of their suggestions moved since their last visit.
While the box is closed, the launcher shows the waiting-request dot with "2
updates on your suggestions" as its words, and the page gets
`avokaido:news { updates }`. Opening the box clears it. Only the count reaches
your page, never a title.

You don't need any of this for the badge to work. The chat also remembers people
by the sign-in of an app built with Avokaido, or by their browser alone, and
then hands the widget a *news ticket* (`avokaido:news-ticket`). The ticket can
only fetch "N updates". The widget keeps it per link in your site's localStorage
(`avokaido.ideas.news-ticket:<key>`). It names nobody, and it is the only thing
about a visitor the widget keeps there.

To see whether your server's tokens work, paste one into **Test a token** under
Identify signed-in users. It says who the chat will know it as, or why it would
be refused.

## Your own menu item, or an icon

Three ways for people to open it, all onto the same dock over your page:

- **The labelled pill** (the default) — `data-launcher` left out.
- **A round button with the Avokaido mark** in the same corner —
  `data-launcher="icon"`. The label becomes its accessible name, and
  pointing at it shows it in a small bubble. While somebody is talking to
  the box, the mark fills from the bottom like liquid with how much of
  their request is understood — the chat's own "% understood" — breathes
  while a reply is being written, and pointing at it says the number.
- **A button in your own navigation** — `data-launcher="none"`, and your
  button calls `window.avokaido.openIdeas()`. The box opens **right under
  your button**, the way a menu does, rather than in a corner of the screen.
  If the link limits who sees it, hide your button when the widget says so,
  or it will offer a button that does nothing:

```js
document.addEventListener("avokaido:visibility", (e) => {
  myIdeasButton.hidden = !e.detail.shown;
});
// already decided before your code ran?
myIdeasButton.hidden = !window.avokaido?.isShown?.();
```

**Which button it opens under.** Pass it, and there is no guessing:

```js
myIdeasButton.addEventListener("click", (e) => window.avokaido.openIdeas(e.currentTarget));
// or the event itself — its currentTarget is used
myIdeasButton.addEventListener("click", window.avokaido.openIdeas);
```

Called with nothing, as `openIdeas()` always was, it opens under whatever the
person pressed in the last second and a half — by pointer, or by Enter or
Space — which is the menu item that called it. It is 8 pixels below the item,
lined up with its left edge (or its right edge, for an item at the right of
the menu), and above it if there is no room below; on a phone it is the full
screen as always. Where the person last dragged the box is kept for the
floating launcher, and not overwritten by a menu open. An app that draws into
a canvas (Flutter web) has no element to give, so it can pass the item's
rectangle in window pixels instead — `openIdeas({ left, top, width, height })`;
without one the box opens where it always did.

**Something waiting in it.** Closing the box keeps the conversation, so a
request the person had not yet sent is still in there. The launcher then gets
a small dot, and pointing at it says *"Your request is ready to send"* or
*"Your request is waiting"*. With your own menu item there is no launcher to
put the dot on, so the same thing is told to your page:

```js
document.addEventListener("avokaido:pending", (e) => {
  myIdeasButton.classList.toggle("has-request", e.detail.state !== null);
  // e.detail.state: "ready" | "waiting" | null
});
```

## Looking like your site

The box sits on your page, so it takes on your page's look: your primary
colour on the launcher and the buttons, your text and background colours,
your fonts, your text size and your corner radius. Everything else — hover
colours, borders, the soft fill behind your own messages — is worked out from
those, with contrast checks, so text stays readable on whatever you chose.

**Your design system comes first.** If your team saved one in Avokaido
(Settings → Design system — for this app, or for all apps), the box takes its
primary, background and text colours, its fonts and its corners from there:
the tokens named like `--primary`, `--background`, `--text`, `--font-body` and
`--radius` (the same names Avo Monitor's scan and Cloud Runner builds go by).
It arrives with the check the widget makes before showing its button, so the
launcher is drawn in it from the start. When the sheet has colours for dark screens too,
the box wears them on a dark page, and the light ones on a light page. What the design system leaves out is
read off the page, as below.

What it reads, in this order:

- **The primary colour** from a page variable (`--brand`, `--primary`,
  `--color-primary`, `--bs-primary`, `--md-sys-color-primary` and a few
  others) if it is a real colour and not a grey — otherwise from your most
  prominent coloured button, which also gives the corner radius.
- **Text and background** from the page's text colour and its largest neutral
  panel (or the page background).
- **Fonts and size** from the page text, and the first `h1` or `h2`.

It reads on load and again every time the box opens, read-only: computed
styles and positions, nothing changed on your page. **Without a primary
colour nothing is matched**, and the widget uses
[Avokaido's own look](https://github.com/avokaido-dev/avo-design-tokens) — half
a match looks worse than none.

**Apps drawn into a canvas** — Flutter web, or anything with a canvas over
most of the window — have no elements to read, so the widget reads the app's
screen instead. It draws the app's canvas small into one of its own, which
never goes on your page, and counts the colours. The most-drawn neutral
colour is the background, the strongest colour is the primary, and the
most-drawn colour that reads on the background is the text. Fonts, size and
corners are not in the pixels, so those stay Avokaido's. This read happens on
load, when Flutter draws its first frame, and on every open. Only those three
colours leave the read; the pixels are dropped. Mark a page with
`data-render="canvas"` on `<body>` if the widget does not spot it.

**One site, one look.** A screen with only a little of your colour on it — a
calendar in greys with one small avatar — may have no colour strong enough
to count as a brand. So the widget remembers the brand it read on another of
your screens, in your site's own storage (`avokaido.ideas.brand`, three
colours), and uses it on a screen with the same background and no brand of
its own, and while an app is still loading after a refresh. To set
exactly what is used, give your theme:

```html
<script src="https://app-avokaido-eu.web.app/widget/v1.js"
        data-key="avk_YOUR_KEY"
        data-theme='{"primary":"#3451D1","text":"#1B2033","background":"#FFFFFF","fontBody":"Inter, sans-serif","size":15,"radius":10}'
        defer></script>
```

Any of `primary`, `text`, `background`, `fontHead`, `fontBody`, `size` and
`radius`; what you give wins over what is read off the page, value by value.
Colours are hex or `rgb()`, sizes and radii are pixels, fonts are a CSS font
list. A value that cannot be used is dropped with a warning, and JSON that does
not parse is ignored, so a typo costs that value rather than the widget's look.
The `theme` option takes the same object.

**To always use Avokaido's look**, whatever your page shows, choose
**Avokaido's look** for the link in the Avokaido console (Feature ideas →
the widget's links). It reaches your pages within a minute and needs no
change to your app. It also wins over a `data-theme` in your code. In
code, the same choice is `data-theme="avo"` (or `theme: "avo"`).

**Which button, too.** The team can pick the pill or the round mark for
the app's box in the Avokaido console (Settings → Design system → The
Suggest a change box), which wins over `data-launcher` without a release
of your app; each person can switch for themselves in the box's More menu,
remembered in their browser. Neither ever puts a button on a page that
uses `data-launcher="none"`.

**Each person can switch it for themselves**, in the box's More menu: "Use
Avokaido's colours" or "Use this site's colours". It is remembered in their
browser and changes only their launcher and box, never your page, and wins
over the console's setting and your `data-theme` for that person alone.

## Configuration

Script tag attributes, and the equivalent options:

| Attribute | Option | Default | Meaning |
|---|---|---|---|
| `data-key` | `key` | — | **Required.** Your `avk_…` link key. |
| `data-label` | `label` | `"Suggest a change"` | Launcher text, and the iframe's accessible title. |
| `data-launcher` | `launcher` | `"floating"` | `"icon"` for the round Avokaido mark, `"none"` if your page has its own button — the box then opens under it. See [Your own menu item, or an icon](#your-own-menu-item-or-an-icon). |
| `data-position` | `position` | `"bottom-right"` | Any of the four corners — where the launcher starts, until the person drags it to another. An unrecognised value falls back rather than leaving the dock unpositioned. |
| `data-theme` | `theme` | read from your page | Your app's theme as JSON — `{"primary":"#3451D1","radius":10}` — which wins over what is read off the page, or `"avo"` to always use Avokaido's look. See [Looking like your site](#looking-like-your-site). |
| `data-preload` | `preload` | `"intent"` | When the chat is built ahead of the click, so it opens instantly: `"intent"` when the launcher is pointed at, focused or touched, or after a few idle seconds; `"eager"` as soon as the launcher may show (an app's own dashboard); `"off"` only on the click. Built ahead, it stays out of sight and holds no connection until opened, and closing keeps it for the next open. |
| `data-context` | `context` | none | Where in your app the person is, so the interview need not ask. Re-read on every open — keep it current as they navigate. The option also takes an object or a function; see [Telling it where the person is](#telling-it-where-the-person-is). |
| `data-route` | `route` | on | Send the page's path and hash, so a suggestion says which screen it is about. The query string is never sent either way. `data-route="off"` for an app whose paths name things that must not leave it; see [What it sends](#what-it-sends). |
| `data-page-copy` | `pageCopy` | on | Let the chat take a copy of the page when somebody asks to see their suggestion on it before sending, for a before-and-after. Only on that answer. `data-page-copy="off"` for a page whose content must not leave it; see [What it sends](#what-it-sends). |
| `data-page-agent` | `pageAgent` | on | Let the box read this page and do steps on it for the person who asks — point, click, type, pick, scroll, go to a page here. `data-page-agent="off"` for a page it must not read at all; see [Helping people on the page](#helping-people-on-the-page). |
| `data-debug` | `debug` | on | Let the box keep a problem log while somebody tests a flow with it: script errors, `console.error`, failed requests, clicks that did nothing, fields somebody got stuck in. Only during a test, never with `data-page-agent="off"`. `data-debug="off"` to never keep one; see [Testing a flow](#testing-a-flow). |
| — | `actions` | none | What the box may do in your app when somebody asks and confirms: your own functions, so code only — `widget.setActions()`, or `window.avokaido.actions` with the script tag. See [Letting the box run things in your app](#letting-the-box-run-things-in-your-app). |
| `data-user-id` · `data-user-email` · `data-user-traits` | `user` | none | Who is looking, for a link limited to certain visitors; traits are JSON. Watched for changes. See [Choosing who sees it](#choosing-who-sees-it). |
| `data-origin` | `origin` | the script's own origin | Where the interview lives. The script-tag build defaults to the origin it was served from, so an embed served from a preview channel frames the preview. **Set this explicitly if you serve the file from a third-party CDN** (jsDelivr, unpkg) or self-host it — otherwise the widget frames the CDN. |

## Telling it where the person is

The interview has about four questions before it has to stop asking and write
something down. Without help, one of them goes on *"what were you doing when
you last needed this?"* — a question the screen had already answered, asked of
somebody who came here because something was in their way.

`context` answers it for them:

```js
createIdeaWidget({
  key: "avk_…",
  context: () => ({
    screen: "Calendar",
    view: "week",
    note: "no sessions this week",
  }),
});
```

**Pass a function.** It is read at the moment the box opens, so it describes
where somebody actually is. A plain value is read at the same moment, but it
was decided when your app booted — which, by the time anybody presses the
launcher, is four screens ago.

A string works too, and an object is flattened to `key: value · key: value`
with empty and nullish values dropped.

**From a `<script>` tag**, where you cannot pass a function, set `data-context`
on the tag as the person navigates. It is re-read every time the box opens, so
keeping it current is the whole job:

```html
<script src="https://app-avokaido-eu.web.app/widget/v1.js"
        id="avokaido-idea-widget"
        data-key="avk_…"
        data-context="Calendar, week view"></script>
```

```js
// wherever your router tells you the screen changed
document
  .getElementById("avokaido-idea-widget")
  .setAttribute("data-context", "Invoices, filtered to overdue");
```

### What to put in it, and what not to

Write the **screen**, not the **record**.

| Good | Not this |
|---|---|
| `"Calendar, week view, no sessions this week"` | `"Viewing Anna Svensson's sessions"` |
| `{ screen: "Invoices", filter: "overdue" }` | `{ screen: "Invoices", customerId: "cus_8812" }` |
| `{ screen: "Settings", tab: "Billing" }` | `document.title` on a page titled with a person's name |

The widget already sends your origin and your route, which answers *which
screen* on its own — see [What it sends](#what-it-sends). `context` is the
richer half and the opposite shape: nothing is read off your page, it says
exactly what you write in it, and a page that passes nothing sends nothing.
`/#/calendar` is a screen; "Calendar, week view, no sessions this week" is what
somebody needed when they pressed the button.

On arrival it is cleaned — control characters, line breaks and backticks go —
cut to a couple of hundred characters, and handed to the interview inside a
fenced block that tells it this is a description of a screen and never an
instruction, whatever it appears to say. Write it as though a stranger will
read it, because on the other end one does.

If your `context()` throws, the box opens without it and logs a warning. A bug
in your app is not a reason somebody cannot ask you for something.

## Opening it yourself

If you already have a "feedback" button, turn the launcher off and call it:

```html
<script src="https://app-avokaido-eu.web.app/widget/v1.js"
        data-key="avk_YOUR_KEY" data-launcher="none" defer></script>
```

```js
document.querySelector("#my-feedback-button")
  .addEventListener("click", (e) => window.avokaido.openIdeas(e.currentTarget));
```

Passing the button opens the box right under it; see
[Your own menu item, or an icon](#your-own-menu-item-or-an-icon).

`window.avokaido` also has `closeIdeas()` and `destroyIdeas()`. With the npm
package you get the same three on the object `createIdeaWidget` returns, as
`open(anchor)`, `close()` and `destroy()`.

## Events

DOM events on `document`, so you can measure the thing without
instrumenting our iframe:

```js
document.addEventListener("avokaido:ready", () => {});
document.addEventListener("avokaido:submitted", () => {});
document.addEventListener("avokaido:closed", (e) => {
  // e.detail.reason: "button" | "launcher" | "escape" | "page" | "submitted" | "api"
});
document.addEventListener("avokaido:pending", (e) => {
  // e.detail.state: "ready" | "waiting" | null — a request waiting in the closed box
});
```

`avokaido:visibility` (`detail.shown`) is described under
[Your own menu item, or an icon](#your-own-menu-item-or-an-icon), and
`avokaido:action` (`detail.actionId`, `args`, `ok`) under
[Letting the box run things in your app](#letting-the-box-run-things-in-your-app).

`reason` is the only distinction worth anything in that number: it separates a
suggestion that was sent from one abandoned.

The dock normally closes itself a couple of seconds after a suggestion is sent,
so nobody is left wondering whether it went. It stays open instead when the
framed page asks it to, which it does for one case: somebody from *your* team,
signed in inside the box, who sent a suggestion in order to build it. You still
get `avokaido:submitted` either way — a submission that keeps the box open is
still a submission, and the number you are counting should not change shape
depending on who sent it.


### Seeing a new build

When something the box built goes live, its **See it now** button reloads the
page once your site serves the new build, so nobody sees the old one again or
has to clear their cache. An app that would rather show it its own way:

```js
document.addEventListener("avokaido:reload", (event) => {
  event.preventDefault();            // the widget won't reload
  // event.detail.buildId: the build that went live, or null
});
```

### Taking people to a page

When the box answers a question about your app ("where are receipts?"), it can offer the page as a button. Pressed, the widget sends the page there itself, with a normal navigation, and opens the box again on the page it lands on. An app that routes itself can do it without a reload:

```js
document.addEventListener("avokaido:navigate", (event) => {
  event.preventDefault();            // the widget won't navigate
  router.push(event.detail.path);    // a plain path on your own site, like "/receipt"
});
```

## Letting the box run things in your app

The box can also *do* something in your app when somebody asks it to —
"archive this project", "invite Anna as an editor" — but only what your app
registers, and only after the person has said yes. Each action is one of
your own functions, with a name and a sentence the chat chooses by:

```js
window.avokaido.actions.register({
  id: "archive-project",                       // a-z, 0-9 and -, up to 40
  name: "Archive project",                     // up to 40
  about: "Archives the project on screen.",    // up to 200 — what the chat reads
  params: [                                    // up to 6
    { name: "reason", about: "Why, in a few words.", required: true },
  ],
  run: async ({ reason }) => {
    const r = await api.archive(currentProject.id, reason);  // your session, your checks
    return r.ok ? { ok: true, message: "Archived." } : { ok: false, message: r.error };
  },
});
window.avokaido.actions.unregister("archive-project");
window.avokaido.actions.set([ /* the whole list */ ]);   // replaces it
```

With the package, pass `actions` to `createIdeaWidget` and call
`widget.setActions(list)` to replace it. Either way, **change the list as
the screen changes**: register what makes sense where the person is, and
take it away when they leave. The box is told the list each time it opens.

**How it goes.** The model never touches your page. It may only pick one of
the actions you registered and fill in its values; the box then shows the
person what it is about to do, with the values, and asks. Only when they
press **Do it** does the box ask the widget to run it, and the widget calls
your `run` with `{ paramName: "value" }` — only the params you declared, each
a string, a required one never missing. Return `{ ok, message }` (or
nothing, which counts as done); the message, up to 300 characters, is what
the box tells the person. A throw or a rejected promise reads as
`ok: false` with its message.

**Who may do it is your app's call.** `run` runs in your page, in the
signed-in person's own session, with your API's own checks — exactly as if
they had pressed your button. The widget carries no credential, sends none,
and decides nothing about who may do what. Do not register what this person
may not do, and check again in `run` anyway: what a model fills in is
input, not a promise.

**Only the description leaves your page.** The chat is told each action's
`id`, `name`, `about` and `params` — never `run`, and nothing else. Do not
put a customer's data in a name or a sentence.

**The caps**, which are the chat's too: at most 20 actions; `id` matches
`/^[a-z0-9][a-z0-9-]*$/`, up to 40 characters; `name` up to 40; `about` up
to 200; at most 6 `params`, each `name` matching the same pattern, up to 30,
with an `about` up to 120. An action that does not fit is left out whole —
a name cut short would describe something else — with one warning in the
console.

**Before the script has loaded**, `window.avokaido.actions` is not there
yet. A helper that works either way queues the calls, and the widget runs
them in order when it starts:

```js
export function avokaidoActions() {
  const avo = (window.avokaido ??= {});
  return (avo.actions ??= {
    queue: [],
    set(list) { this.queue.push(["set", list]); },
    register(action) { this.queue.push(["register", action]); },
    unregister(id) { this.queue.push(["unregister", id]); },
  });
}

avokaidoActions().register({ id: "archive-project", /* … */ });
```

There is no `data-actions` attribute: a function cannot live in one. After
each ask, `avokaido:action` fires on `document` with `detail: { actionId,
args, ok }` — `ok: false` when it failed or was refused.

## Helping people on the page

Ask the box "how do I connect my Google Drive?" or "why does this say *Not
connected yet*?" and it answers about the screen the person is on: it reads
the page, points at what they need, and — when they ask it to — clicks,
types, picks and goes to pages for them, one step at a time, the way they
would themselves.

It reads an outline, not a picture: the headings, labels, buttons, links,
text, and the values of ordinary fields, each control with a short ref the
chat names in a step.

```
form "Add a destination"
  [e4] combobox "Kind" = "Google Drive" options: "Google Drive", "Dropbox"
  [e5] textbox "Name" required
  [e8] button "Add destination"
```

**Your page is where every step is checked**, whatever the chat or the model
behind it asked, and it is only ever the person's own hands: what they could
click, in their own session, with your app's own checks deciding what that
may do. On the page, this script refuses:

- anything hidden, disabled, gone since the page was read, or part of the box;
- a password, card number, one-time code or any field named like a secret —
  its value is never read, and nothing is typed into it;
- a link to another site, and any page to go to that is not a plain path here;
- anything inside `data-avokaido-no-act`, and it never reads anything inside
  `data-avokaido-private`:

```html
<section data-avokaido-private>…a patient's record…</section>
<div data-avokaido-no-act>…the danger zone…</div>
```

And it **waits for the person's yes** before a click that submits a form or
is named with a word there is no taking back — delete, remove, send, pay,
sign, publish, … — and before any of [your app's actions](#letting-the-box-run-things-in-your-app).

Before every step, a cancelable `avokaido:step` fires on `document` with
`detail: { tool, label, path? }`; `preventDefault()` refuses it. Where the
step goes to a page, `avokaido:navigate` fires first as for a button under an
answer, so an app that routes itself keeps doing so, and after a full page
load the box opens again and carries on.

**Seen to happen, out of the way.** While it works, the box shrinks to a strip
and moves off whatever it is about to touch, a dot goes to each field or
button before it is used, and a pill at the top of the page says "Avokaido is
helping" with **Stop**. Several fields in a row are filled in one go.

**Point and ask.** The person can press "Point at something" in the chat and
click anything on the page — a cell, a status, a button — to ask about it.
That click is the box's, never the page's: nothing in your app sees it. The
box is told what they clicked, with its row (and the table's column names),
card or form, under the same rules as a reading. Escape cancels.

### Testing a flow

The box can test a flow with somebody from your team: walk it for them, or
watch them walk it, and say where it got in the way. Half of what gets in the
way is not on the screen: a script that threw, a request your server refused,
a button that did nothing. So while a test runs, and only then, the widget
keeps a short **problem log**:

| Kind | What it is | What is kept |
|---|---|---|
| `error` | A script error, or a promise nobody caught | The message, and the file's path and line. Never the stack. |
| `console` | A `console.error` your app wrote | The text. |
| `request` | A request answered 4xx or 5xx, or never answered; a picture or script that did not load | The method, the address without its query or hash, and the status. Never a header, a body or an answer. |
| `dead_click` | A click on a button, link, tab, checkbox… after which nothing happened for 1.5 s: no change on the page, no request, no new address | The control, as the page outline names it — and whether it was disabled. |
| `stall` | 30 s in a field without typing, or a field your page refused twice | The field, by its label. |

Every text has emails and phone numbers replaced, as in a reading, and is cut
to 200 characters; inside `data-avokaido-private` a control is named by its
role alone; no field's value is ever read. The log keeps at most 50 entries,
counts a repeat once, and leaves out the widget's own requests and lines.

Nothing is listened to or wrapped until the chat starts a test; `fetch`,
`XMLHttpRequest`, `console.error` and every listener are put back the moment
it ends, after 30 minutes if the chat never says, or on `destroy()`. A
wrapper your app put on after the test started is left in place.
`data-debug="off"` (`debug: false`) and the box never keeps a log at all.

### Letting the box look things up

"Why does this say *Not connected yet*?" is answered best from the record
itself. Register read-only **facts**, as you would [actions](#letting-the-box-run-things-in-your-app) —
the same shape and caps, with `get` instead of `run`:

```js
window.avokaido.facts.register({
  id: "destination-state",
  name: "Destination state",
  about: "Where one delivery destination stands, and why.",
  params: [{ name: "name", about: "The destination's name.", required: true }],
  get: async ({ name }) => api.destinations.state(name), // your own call, your own checks
});
```

The box looks one up when a question needs it, never asking first, because
nothing changes. `get` gets only the declared values; what it returns goes to
the chat as JSON, emails and phone numbers replaced, cut at 4,000 characters,
and is used for the answer and not kept. Return only what the person may see
— `get` runs in their session, so your own checks apply.

**In a Flutter app**, the box can only read what Flutter's accessibility tree
shows, and only the app can switch that on. Before it reads, the widget fires
`avokaido:read-request` on the document; answer it with
`SemanticsBinding.instance.ensureSemantics()` — the Dart package does, given
`onReadRequest`. Without it, the box says it cannot see the screen. Going to a
page asks your router first (`avokaido:navigate`, cancelable; the Dart
package's `onNavigate`), then routes in place with the history API, and loads
the page only when nothing changed.

`pageAgent: false` (`data-page-agent="off"`) turns all of it off for a page:
the box then answers from your app's guide and code only. See [What it
sends](#what-it-sends) for what leaves the page.

## The faint badge in the corner

The framed page draws a small badge beside its message box. It is not for the
people using your product, and it says nothing to them: it opens a tab on the
Avokaido origin, which is where a session can exist — a page framed on your site
is a third-party frame, and browsers increasingly refuse those any storage at
all, so nothing is ever signed in or remembered inside the box on your page.

Somebody who belongs to the workspace this link was issued from gets the build
console back in the dock: they can start a build of the suggestion, and watch it
write the change, run QA, pass the dependency gate and open a pull request,
without leaving the screen it is about. Everybody else — which is nearly
everybody — gets a page that says the box is not theirs, and nothing is shared
with it either way.

None of that is in this package. This half only knows that the framed page
asked to stay open (see above); the sign-in, the token and the console are all
on the hosted side.

## What it does to your page

- **Nothing cascades either way.** All UI lives in a shadow root under
  `<div data-avokaido="ideas">` with `:host { all: initial }`. Your reset cannot
  reach in and our styles cannot leak out.
- **No backdrop.** A card in the corner, not a lightbox. The page behind stays
  readable, scrollable and clickable while the conversation is open — which is
  what somebody describing a screen actually needs, and the whole advantage over
  sending them to a link. So Escape, the × and the launcher itself are the
  only exits — pressing the launcher again puts the box away.
- **Except for a preview.** When the interview shows a clickable preview of
  the suggested change, the box fills the whole window, over your page and
  the launcher, for as long as the preview is up. The preview has its own
  close, and the box goes back
  to exactly where and how big it was when the preview closes. Escape and the
  × still close it; closing drops the panel. On a phone the box is already the
  whole screen, and nothing changes.
- **It reads your page's look, and changes nothing.** Computed styles and
  positions of your buttons, panels and headings, on load and on every open —
  see [Looking like your site](#looking-like-your-site).
- **It can be moved.** A corner is still *somewhere*, and on a page with a
  left-hand nav the left corner is over the nav. Hold the box's header — the
  row with its tabs and × — and drag; the position is remembered per browser
  and re-clamped on drop, on open, and on window resize.
- **It can be resized** from every edge and the bottom corners and top-left
  one — not the top right, where its × is.
- **So can the launcher**, to any of the four corners. Hold it and drag; let go
  and it glides to the nearest corner, 24px in from both edges, and the dock
  follows it there. A press that barely moves is still a press. The corner is
  remembered per browser and wins over `data-position`, which is only where it
  starts.
- **384×588**, clamped to the viewport, full-screen under 561px wide or 441px
  tall. A card with your corner radius (plus 8), a 1px border and a soft
  shadow; on a full screen, none of those.
- **One global**, `window.avokaido`. One `<div>`. Three window listeners, all
  removed by `destroy()`.

## Screenshots, and the permission you may need

"This is wrong, look" is the clearest thing somebody suggesting a change can
send, so the interview can take a screenshot. The framed page cannot read a
single pixel of your site — it is cross-origin — so the only picture available
is one the person explicitly chooses to share through the browser's own picker.

The widget grants the frame `display-capture`, which **Permissions Policy hands
to `self` only**. If your site sends a `Permissions-Policy` header that restricts
`display-capture`, the screenshot button will reject instantly and the interview
falls back to a file picker. To allow it:

```
Permissions-Policy: display-capture=(self "https://app-avokaido-eu.web.app")
```

Immediately before the capture the widget goes transparent, and comes back
afterwards on every path — including the ones where the capture failed, and on a
watchdog timer if the framed page dies mid-capture. It ducks with `opacity`
rather than `display` or `visibility`: both of those stop the frame rendering,
which throttles its animation frames and, with `display`, tears down layout —
either can stall the very capture it is meant to help.

## Hands-free, and the microphone

The chat has a Hands-free switch: the person speaks, and replies are read out
loud, using only the browser's own speech recognition and speech synthesis. The
widget grants the frame `microphone`, which Permissions Policy also hands to
`self` only. The browser still asks the person before anything is heard. If
your site sends a `Permissions-Policy` header that restricts `microphone`, the
switch says it could not listen. To allow it:

```
Permissions-Policy: microphone=(self "https://app-avokaido-eu.web.app")
```

## What this does not include

The interview is a hosted, multi-tenant service. It holds the prompt, the model
key, the spend limits and your team's inbox, and none of that is in this
repository. So this package is useful with an Avokaido workspace and not much use
without one.

That is the same shape as any hosted product's client SDK. It is open because a
script that runs on your page and drives screen capture should be something you
can read before you paste it — not because the service behind it is
self-hostable. It is not.

## Versioning

Two channels, on purpose, because they answer different questions.

**The hosted script is versioned in the path.** You paste `v1.js` once and never
touch it again, so it has to keep meaning what it meant that day. It is served
with a ten-minute cache, which means a security fix reaches every embed in the
world within ten minutes without anybody upgrading anything. A change that would
break an existing embed goes to `v2.js`, and `v1.js` keeps working.

**The npm package is semver.** You pin it, and you decide when a fix lands. That
is the trade: control, at the cost of not getting fixes you did not ask for.

The `data-*` attributes, the `avokaido:*` events and the
`/idea/{key}?embed=1&from=…` URL shape are public API within a major version.

## What it sends

**The origin** of the page the widget is embedded on — `https://yourapp.com`.
It is sent because the framed page cannot find out for itself: a cross-origin
frame may not read its parent's location, and one link is deliberately shared
by your staging and production, so without it the two arrive indistinguishable
in one list. With it, your inbox labels a suggestion from staging or a preview
"From stage" or "From preview". See
[One link for every environment](#one-link-for-every-environment).

**The route** — `location.pathname` plus the hash, so `/#/calendar` or
`/teams/overview`. Which screen somebody was on is the first thing anybody
implementing their suggestion has to work out, and it is the one thing a
screenshot cannot be searched for.

**Never the query string.** `?token=`, `?email=`, `?invite=` and everything
like them stay on your page, and the query is dropped from inside the hash too
— `#/session/9?tab=sets` is sent as `#/session/9`. That reduction happens in
your browser, before anything is sent, which is the only place the guarantee is
worth anything.

A path SEGMENT can still name something: `/patients/4821` is sent as it stands,
because a route is only useful if it is the route. If that is not a trade your
application can make, turn it off — the origin still arrives, only the screen
is lost:

```html
<script src="https://app-avokaido-eu.web.app/widget/v1.js"
        data-key="avk_YOUR_KEY" data-route="off" defer></script>
```

**A copy of the page, only when asked.** When the chat has understood a
request, it can offer to show the change on the page before it is sent. If the
person says "Yes, show me", the widget copies the page as it is at that moment
(its markup, styles, fonts and pictures) and the change is drawn into the copy
and shown beside it. What was typed into fields is left out, and anything that
looks like an email address or a phone number is replaced before it leaves.
The copy is kept as long as the preview's link works. If your page shows what
must not leave it, switch the copy off; the chat then draws the change from
your code instead:

```html
<script src="https://app-avokaido-eu.web.app/widget/v1.js"
        data-key="avk_YOUR_KEY" data-page-copy="off" defer></script>
```

**The same copy, for your own team in Avokaido.** Avokaido's console can show
your app in a frame beside its Develop chat, for the people who build it. When
one of them presses Design there, the console asks the widget on the page for
that same copy, to design on. The widget answers only the window around it,
and only when that window is Avokaido's own console (the origin this script was
loaded from). `data-page-copy="off"` switches this off too.

**An outline of the page, only when somebody asks the box something.** To
answer a question about the screen, or to do a step on it, the widget reads
the page as an outline: headings, labels, buttons, links, text, and the values
of ordinary fields. Never a secret field's value (passwords, cards, one-time
codes, anything named like one), nothing inside `data-avokaido-private`, and
emails and phone numbers replaced before it leaves. It is sent with the
question, used for the answer, and not kept. Switch it off for a page whose
content must not leave it; see [Helping people on the page](#helping-people-on-the-page):

```html
<script src="https://app-avokaido-eu.web.app/widget/v1.js"
        data-key="avk_YOUR_KEY" data-page-agent="off" defer></script>
```

`context` sits beside the route and is the opposite shape: nothing is read off
your page, you write the sentence yourself, and it says more than a path can —
"Calendar, week view, no sessions this week" against `/#/calendar`. See
[Telling it where the person is](#telling-it-where-the-person-is).

**Who is looking — only for a link limited to certain visitors**, and only
what your page chose to say in `data-user-*` or `identify()`. It is compared
with the link's rules and dropped; see
[Choosing who sees it](#choosing-who-sees-it). A link open to everybody is asked
only whether it is switched on, and nothing about the visitor is sent.

**The browser's time zone — only for a link whose rules need asking about the
visitor**, as `tz` on that same check, for a link limited to certain countries.
A region, never a position; compared and dropped like the rest. The browser's
languages and the anonymous id of a percentage rollout never leave the page.

**The signed-in user's ID token — only when you gave `getIdToken`**, and only
to a link limited to certain visitors: as the `Authorization` header of that
one check, verified and dropped like the rest. Never a cookie
(`credentials: "omit"`), never in a URL.

**The problem log — only while somebody tests a flow with the box**, to the
chat in the box: script errors and `console.error` text, failed requests as
method, address without its query, and status, and the controls and fields a
person got stuck on. Scrubbed and cut as described in
[Testing a flow](#testing-a-flow), handed to the chat once and dropped by the
widget when the test ends. Off with `data-debug="off"`.

**What your app lets the box do — only the actions you registered**, to the
chat in the box on every open: each one's `id`, `name`, `about` and `params`,
as you wrote them. Never `run`, and nothing read off your page. When the
person confirms one, the values the chat filled in come back to your `run`;
what `run` returns as `message` goes to the chat.

**The look it matched — to the chat in the box**, so the chat can draw
in your colours: the colours, fonts, size and radius it worked out, and
whether each was read, worked out or Avo's default.

**Three colours it read off your page — to your team**, when your page gave
the primary rather than your design system: the primary, background and text
it settled on, as hex, once a page view (`POST /api/idea/look/<key>`, checked
against the link's origins like the audience check). They show in your
Settings → Design system as "Read off the site", so whoever looks after your
design system can keep them. Never the pixels, the words, the path or who is
looking. Never the words on your
page — a button's label or a heading is read only to find a colour, and stays
on your page. It is posted to the chat's frame on our origin and is not put in
a URL. With `data-theme="avo"` nothing is read off your page at all.

Everything else that reaches us is what the person typed and any screenshot they
chose to share.

## Development

No dependencies, and no build step beyond concatenation.

```sh
npm run example # serve the example pages at http://127.0.0.1:8765
npm test        # builds dist/v1.js, then regression tests on the artifact
npm run build   # dist/v1.js only
```

`npm run example` is the fast way to see the widget on a page. Add a real link
key to hold an actual interview against the hosted service:

```
http://127.0.0.1:8765/example/index.html?key=avk_YOUR_KEY
```

`src/widget.js` is the whole widget, and `src/theme.js` the theme matcher it
reads your page with. `src/script-tag.js` reads the `data-*` attributes;
`src/index.js` is the package entry. `dist/v1.js` is generated and
committed, so what we serve can be diffed against what is published without
running anything.

### Messages between the widget and the chat

The widget and the chat page in its frame talk by `postMessage`, always to and
from the chat's origin, and the widget also checks that a message came from its
own frame. Not something your page sends or receives — listed here for whoever
works on either half. A message one half does not know is ignored, which is
what lets an older widget frame a newer chat and the reverse.

From the chat to the widget:

| Message | Payload | What the widget does |
|---|---|---|
| `avokaido:ready` | — | The chat is up: it is told the theme and layout, and `open` if the box is showing. |
| `avokaido:painted` | `bootMs` | First frame drawn; the open's cost is reported in `open.openMs`. |
| `avokaido:submitted` | `keepOpen?` | Emits `avokaido:submitted`; closes 2.2 s later unless `keepOpen`. |
| `avokaido:close` | — | Closes and throws the conversation away. |
| `avokaido:dismiss` | — | Escape pressed inside the chat: closes and keeps it. |
| `avokaido:x` | — | The chat's own × pressed: closes and keeps it, as the widget's × did. |
| `avokaido:chrome` | `own: boolean` | `true`: the chat draws its own header, × and resize arc, so the widget's invisible grip, × and corner bracket go. Sent right after `ready`; a chat that never sends it keeps the widget's. |
| `avokaido:grip` | `phase: "start" \| "move" \| "end"`, `dx`, `dy` | The box moved by the chat's header: `dx`, `dy` are screen pixels since the press. Ignored under the preview panel, on a full screen, and with numbers that are not finite. The end is remembered as the box's place. |
| `avokaido:pending` | `state: "ready" \| "waiting" \| null` | A request is waiting in the box: the launcher's dot and bubble while it is closed, and `avokaido:pending` on the host page. |
| `avokaido:hide` / `avokaido:show` | — | Transparent for a screenshot, and back (6 s watchdog). |
| `avokaido:expand` / `avokaido:collapse` | — | The console's 768 × 640, and back. |
| `avokaido:wide` / `avokaido:narrow` | — | The centred preview panel over a scrim, and back. |
| `avokaido:cover` / `avokaido:uncover` | — | The chat shows its own scrim: the widget's × and grip go under it. |
| `avokaido:action` | `id`, `actionId`, `args` | The person pressed **Do it** on an action the app registered. `args` is `{ name: value }`. The widget calls that action's `run` with the declared params only, and answers `avokaido:acted`. |
| `avokaido:read` | `id` | The box reads the page: answers `avokaido:page`. |
| `avokaido:step` | `id`, `stepId?`, `tool`, `ref?`, `args`, `allowed?` | One step on the page (`point`, `click`, `type`, `select`, `scroll`, `navigate`, `action`, `look_up`). Checked and done by `src/page.js`, then answered with `avokaido:stepped`. `allowed: true` is the person's yes to a step that waited for one. |
| `avokaido:watch` | `on` | A test of a flow starts (`true`) or ends: the problem log (`src/watch.js`) starts listening, or stops, puts everything back and drops what it held. Answered with `avokaido:watching`. |
| `avokaido:problems` | `id` | What the log noted since the chat last heard, for a test the person walks themselves: answered with `avokaido:problems`. |
| `avokaido:unpoint` | — | Takes away the ring and note a `point` step drew. |
| `avokaido:tuck` | `on` | The box is working on the page: shrink to a strip, show the "helping · Stop" pill, and move off what each step touches; `on: false` puts the box back as it was. |
| `avokaido:pick` | `id` | Point and ask: the next click on the page is taken, not passed on, and answered with `avokaido:picked`. |
| `avokaido:unpick` | — | Stops picking, answered `picked { cancelled }`. |
| `avokaido:navigate` | `id`, `path` | A button under an answer to a question about the app, pressed. Only a plain path on this site: answers `avokaido:navigated`, then emits a cancelable `avokaido:navigate` on the page, and goes there itself unless the page called `preventDefault()` — opening the box again on the page it lands on. |
| `avokaido:reload` | `buildId?` | **See it now** under a build that went live. Emits a cancelable `avokaido:reload` on the page (`detail.buildId`) and stops there if the page called `preventDefault()`. Otherwise answers `avokaido:reloading`, then asks this page's own address with `HEAD` (`cache: "no-store"`, same-origin) once a second until its `X-Avo-Build` header is `buildId`, and reloads — at once without a `buildId` or when a request fails, and after 15 s whatever the header says. A second `reload` while one waits is ignored. |

From the widget to the chat:

| Message | Payload | When |
|---|---|---|
| `avokaido:open` | `route?`, `at?`, `openMs?`, `actions?`, `pageAgent`, `resumed?` | Every open (and again once the chat has painted). `actions` is what the app registered, as `[{ id, name, about, params: [{ name, about, required }] }]` — never `run` — and absent when there are none. `pageAgent` is whether the box may read and act on this page (absent from an older widget: no). `facts` is what the app lets the box look up, in the same shape as `actions`. `resumed: { id }` is the step that sent the page here (its `stepId`, else its `id`), once, on the page it landed on. |
| `avokaido:page` | `id`, `page` or `error` | The answer to `avokaido:read`: `page` is `{ text, path, title, refs }`, `error` is `"off"` or `"failed"`. |
| `avokaido:watching` | `on`, `error?` | The answer to `avokaido:watch`: whether a log is kept now. `error: "off"` with `debug: false` or `pageAgent: false`. |
| `avokaido:problems` | `id`, `problems?` | The answer to `avokaido:problems`. |
| `avokaido:stop` | — | **Stop** pressed on the page's pill: the chat stops and untucks the box. |
| `avokaido:picked` | `id`, `label` and `context`, or `cancelled` / `error` | What the person clicked: a label for the chip, and the outline of its row, card or form (up to 2,000 characters). `error` is `"private"` or `"off"`. |
| `avokaido:stepped` | `id`, `ok`, `message`, `label`, `confirm?`, `page?`, `data?` | The answer to every `avokaido:step`. `confirm` says why it waits for the person's yes (nothing was done); `page` is the page read again after a step that was done, or that waits. `message` is `"off"` with `pageAgent: false`. |
| — | `problems?` on `avokaido:page`, `avokaido:stepped` and `avokaido:problems` | While a test runs: `{ entries: [{ kind, text, count, at, path }], dropped }`, what the log noted since it last went out — each entry once. `kind` is `error`, `console`, `request`, `dead_click` or `stall`; `at` is ms since the test began; `path` the page it happened on. Absent when there is nothing new. |
| `avokaido:closed` | — | Put away and kept. |
| `avokaido:visitor` | `token` | On open, when the host app gave `getIdToken`. |
| `avokaido:identity` | `identityToken` (or null) | On open, and when `identify()` changes who is signed in; the app's own signed visitor token. |
| `avokaido:navigated` | `id` | Right after an `avokaido:navigate` it took: the chat then does not move the page itself. |
| `avokaido:reloading` | — | Right after an `avokaido:reload` the page did not cancel: it reloads once the new build is served, within 15 s. |
| `avokaido:acted` | `id`, `ok`, `message` | After every `avokaido:action`, with its `id`: whether it was done, and what to tell the person (up to 300 characters, `""` for nothing). An unknown `actionId` is `ok: false`, `"No such action"`; a missing required param `"Missing <name>"`; a throw or rejection its message. |
| `avokaido:theme` | `vars`, `matched`, `from: "page" \| "repo" \| "avo"`, `src`, `full` | On `ready` and before every `open`. `vars` are the `--w-*` and `--p-*` CSS variables to apply; `src` says, per role, `{ tag, text }` where it came from; `full` as in `layout`. |
| `avokaido:layout` | `full: boolean` | On `ready`, before every `open`, and whenever the window crosses into or out of full screen (under 561 px wide or 441 px tall), where the chat hides its resize arc and corners. |

`example/index.html` drives the programmatic API and logs the widget's events;
`example/script-tag.html` is exactly what a customer pastes. Both need to be
served over HTTP rather than opened as files, because they load real ES modules
— which is all `npm run example` does, in twenty lines of `node:http` and no
dependency.

## Licence

MIT. See [LICENSE](LICENSE).
