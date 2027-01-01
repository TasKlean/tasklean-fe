# TasKlean Frontend Bible

Why this app is built the way it is, and what we know about the API we consume. Operational rules
live in [CLAUDE.md](CLAUDE.md); what changed when lives in git.

A section appears when we decide something and says *why*, so the reasoning survives a reversal.
Undecided things stay under _Open questions_ rather than being guessed at.

**Companion documents**, not restated here:

| Question                         | Authority                          |
| -------------------------------- | ---------------------------------- |
| What shape does the API return?  | `../tasklean-be/docs/openapi.json` |
| How does the API _behave_?       | `../tasklean-be/PROJECT_BIBLE.md`  |
| Backend conventions and commands | `../tasklean-be/CLAUDE.md`         |

Where shape and behaviour disagree, behaviour wins: the spec deliberately cannot express semantics
("rejoining does not restore an admin role") or authorization ("this endpoint needs GROUP_ADMIN").

---

## What we're building

A household task management app for families, roommates and couples. Tagline **"Clean tasks, clear
minds"**, domain **tasklean.app**.

A web app, **also installable as a PWA**: a normal site that works in any browser, which frequent
users can install for offline tolerance and push notifications. PWA is a capability we add, not a
different product.

**The frontend is the whole product surface.** The backend is a stateless REST API with no UI, so
every part a person touches gets built here.

**Mobile-first, genuinely.** The core interaction is someone standing in a kitchen marking a task
done: two taps from a cold start, one hand, 375px.

A native app is a possible future sibling. It would talk to Spring **directly** with Bearer tokens
in OS secure storage, not through this app. That is why the API stays Bearer-only and why nothing
browser-specific was pushed into the backend.

### MVP scope

The feature set the API was built for:

- Register (email/password and Google) with email verification, and log in
- Create a group, share an invite code, join by code, be in **multiple groups** at once
- Two group roles: `GROUP_ADMIN` (manage group, invite/remove members, change roles, rotate the
  code, manage categories and tags) and `GROUP_MEMBER`
- Tasks with name, description, photo, priority, time estimate, recurrence, tags, category
- Recurring and one-off tasks, assigned to group members
- Complete tasks, with optional photo proof
- Notifications, and pinging members about a task
- Filter and search tasks by assignee, priority, status, tag, category
- List view and calendar view

Not MVP: task rotation and fairness dashboard, rewards, templates, dependencies, analytics. Don't
design around them, but note that the group is the scoping boundary for all of them, so that part
is already right.

---

## Architecture and patterns

Decisions with no section of their own. Everything below gets one.

| Decision | Reasoning |
| --- | --- |
| **Next.js, App Router** | Server Components keep tokens and API calls off the client; Route Handlers give us the session layer in the same deployment. |
| **TypeScript, strict** | The whole job is consuming someone else's contract. Types are the cheapest correctness available. |
| **TailwindCSS** | Settled with the backend. Utility-first suits a mobile-first component set we write ourselves. |
| **Hand-written types, per feature** | Generating a client from `openapi.json` is instant and teaches nothing; writing an endpoint's types when you build against it means reading the contract. Cost: drift, caught when a feature touches the spec. |
| **No global state library** | React Query holds server data, the URL holds filters and sort, a cookie holds the theme. Adding Zustand later is cheap; unwinding a store full of server data is not. |
| **Design tokens before components** | Both tokens and the dark-mode mechanism are miserable to retrofit: every hard-coded value has to be hunted down, and dark mode changes how every colour is declared. |
| **Env validated by hand, not Zod** | Fifteen lines for three variables, reporting every missing one at once where a schema would report the first. Still true now that Zod validates every form. Revisit if the set needs coercion or defaults. |
| **Node 26** | Active LTS from 2026-10-28, supported to 2029-04, so the project sits on one line for its whole life instead of migrating a month in. Next declares `node >=20.9.0` with no upper bound. |
| **No Node version manager** | Installed from the signed MSI via winget. With one JS project there is nothing to switch between, so a manager is added attack surface: nvm-windows' `src/web/web.go` verifies **no checksum or signature** on downloaded Node binaries, inverts `InsecureSkipVerify` on its proxy path, and falls back to `http://` for scheme-less mirrors. |
| **npm is whatever Node bundles** | Node's `npm` shim prefers a global npm over the bundled one, so a stale `install -g npm` silently pins it while Node moves on, which is what we found here (10.9.1 shadowing 11.19.0). |
| **Containerized on the standalone output** | The only way to exercise the real API was to run beside the backend and the database. `output: "standalone"` bundles a minimal server plus only the `node_modules` actually used, so the runtime stage copies two directories rather than installing anything. Build and runtime are separate stages because `NEXT_PUBLIC_*` has to exist at build time while the secrets must not. The compose file lives in the parent directory, outside both repos: it describes three services, so it belongs to neither. |
| **A module with companions is a directory** | A sub-component extracted only to shorten a function is findable only by scrolling, so each is its own file, and anything about one module, its test included, lives in `<module>/` with it. No `index` files: a bare directory import hides which file serves it. Splitting a file's *contents* stops at `src/lib`, where a module's several exports are its API (`loginSchema` with `parseLogin` and `validateLogin`) rather than one unit split into parts; the directories still apply. Helpers for one owner collect into `<module>.helpers.ts`, which beats a drawer of one-function modules. |
| **`components/app` is grouped by screen, not by component** | Thirty-nine directories in one folder said nothing about which page a component belonged to, so the folder mirrors the route tree. The test is whether a reader would look for a component where they are already editing. Four had callers on two screens or no feature knowledge at all, so they went to `components/common/`: `group-avatar`, `invite-code`, `switch-track`, `recovery-codes`. Cost: a component a second screen picks up later has to move, which is a rename and nothing more. |
| **LF line endings pinned in the repo** | `.gitattributes`, so the rule travels to every machine. A CRLF checkout fails `format:check` on every file and reads as a formatting problem. |

### Data fetching

**Server Components fetch on first load; React Query owns everything after.** They hand off rather
than compete: the Server Component fetches, seeds React Query, and React Query holds it from then
on.

Why the server for first load, given SEO is irrelevant behind a login: **the BFF makes a
browser-initiated fetch cost two hops** (browser -> Next -> Spring), and that hop cannot be removed
without putting a JWT in the browser. A Server Component pays one hop, server-to-server, before the
page is even sent. For "two taps from a cold start on a phone", client-first fetching buys a
guaranteed spinner. Tokens do *not* decide this, since they stay server-side either way: the
argument is latency, not security.

**React Query is not installed yet, deliberately.** It adds nothing to a first render that already
happened on the server. It starts paying when a view is interactive against the server: filters
re-querying, optimistic completion with rollback, invalidation after a mutation, a polled unread
badge. Adding it when we meet that problem means its concepts land on something real.

**One hard rule**: never put per-user data in a shared server cache. Per-session caching on the
client is fine; a group's task list in a shared cache leaks between households.

**A layout starts its reads and never awaits them.** React renders a layout before its children, so
a layout that awaits a call has to finish before any page below it reads anything of its own.
Measured on staging, that cost a board three waves instead of one: the signed-in shell read
`/groups/mine`, a group's shell then read the group, and only then did the board's own seven reads
begin, roughly 150 + 150 + 500ms where one wave is 500. Both layouts now start the read, hand the
promise to a component inside a `Suspense`, and keep `{children}` outside every boundary, which is
what lets the page render at the same moment. The reads themselves did not change and neither did
their count; only when they start.

**The price is that a layout can no longer put an error in place of its children.** Deciding that
means awaiting, which is the thing being removed, so a group that will not load is now reported
beside the section rather than instead of it: `ShellFailure` draws the message and the way back in
the section's own column, and the rail and the bottom bar draw nothing. It works because every one
of the ten group sections already rendered nothing without a group, trusting the layout to have
spoken, so the two can never both appear. A reader sees what they saw before; the mechanism behind
it is different, and the ten `if (!group) return null` branches are now load-bearing rather than
merely defensive.

**A page that reads nothing paints at once, so the board streams behind a boundary.** Removing the
layouts' awaits left the board's own seven reads as the last thing holding the screen blank, around
250 to 1000ms on staging. The page now awaits only the route's parameters and the two cookies, none
of which costs a request, and hands back the column with `BoardContent` inside a `Suspense`. The
reads did not change and nor did their number; what changed is that the reader sees the shell, the
column and a board-shaped placeholder while they run.

**The placeholders wear the real geometry rather than a copy of it.** `RowSkeleton` imports `ROW`
and its five column constants and `CardSkeleton` the card's own two picture heights, so a real row
lands where its placeholder stood and nothing on the board moves as the rows arrive. A guessed
height is how the first rail skeleton came out 128px too tall on a phone, which no jsdom test could
have caught. The skeleton follows the view cookie for the same reason the column does: what stands
in should be the shape that is coming.

**There is no `loading.tsx`, and the boundary is unkeyed.** A `loading.tsx` at `[uid]/` wraps every
nested group route, so a board placeholder would have stood in for Stats, Labels and the overview
too; a boundary inside the page buys the same first paint and keeps the geometry where it belongs.
The cost is that the page segment is no longer prefetched on hover, which on 0.1 CPU is as likely a
saving as a loss. Leaving the boundary unkeyed is what keeps a board on screen through a filter
press, a page turn and opening a task, all of which are transitions: React shows a fallback on mount
or on a key change, so keying it on the query would swap a board the reader is reading for a
placeholder.

**One boundary, not three.** Splitting the bar, the list and the panel would mean breaking
`loadBoard` into seven promises handed out one subset per boundary, and would buy about 100ms, the
gap between the roster landing and the board landing. It also makes an unawaited rejecting promise
possible, where one `Promise.all` cannot leave one behind. Worth revisiting only if that gap is
measured and matters.

**The unawaited rejecting promise arrived anyway, and `cache()` is what closed it.** Deleting a
character from a uid in the address bar logged `unhandledRejection: Error: NEXT_REDIRECT` out of
`loadGroup`. Nothing was broken on screen, the bounce still happened, and Node did not fall over
because Next installs its own handler, but the cause is worth having written down: `loadGroup` is a
plain async function, so the layout and the section under it each made a promise of their own, and a
403 rejects both. The board is where the window was widest, holding its promise across `loadBoard`,
which awaits it only for `?who=me`, and awaiting it itself after the board lands, so for the whole of
that read a rejected promise had no handler. Wrapping `loadGroup` in `cache()` makes it one promise
per request, which the shell awaits at once, so there is no second one to leave behind. Memoising the
request was never the point here; memoising the promise is. **No test pins it**: React's `cache` does
not memoise outside a render scope, so a Vitest assertion on it would pass against the bug.

**A memoised read still costs a wave if you await it.** Every group screen called `loadGroup(uid)`
before starting its own reads, and the comment above two of them said this was free because
`getGroup` is `cache()`d and the shell had already read it. That is true about requests and false
about time: the shell starts the read and does not finish it, so awaiting it first put each screen's
own reads a full round trip behind, around 150ms on staging for nothing. Labels, Stats and Members
now run `Promise.all([loadGroup(uid), ...])`; the trail hands the promise to `loadTrail`, which
awaits it only for `?actor=`, since that is the one axis needing the reader's role.

**The ten `if (!group) return null` branches are load-bearing, and two were missing.** The claim that
let the shell draw its failure beside the children rather than in place of them was that every
section renders nothing without a group. `overview/activity` and `overview/members` did not: both
read `group?.myRole` and carried on, so a group failing with anything other than a 403 or a dead
session would have drawn the shell's notice and the screen's own, two messages where there was one.
Both guard now. Two static settings screens read no group at all and so cannot guard; they draw
their sections beside the notice, which is wrong-looking rather than wrong, and making them await a
read they do not need was judged the worse trade.

**Only `?who=me` makes the board wait for the group.** `taskApiQuery` reads the reader's own
membership uid for that one filter and for nothing else, so `loadBoard` takes the group as a promise
and `readBoard` awaits it only in that case. The roster, both label lists, the open task, its
history and the round never touch it. A test resolves that promise only once the board has been
asked for, so a read that went back to waiting would deadlock rather than quietly cost a wave again.

### API client

`src/lib/api/client/client.ts` exposes a single `request<T>()`. The choices worth the reasoning:

**Auth is a parameter, not a session lookup.** `request()` takes an `accessToken` and knows nothing
about cookies, sessions or refresh; the session layer and single-flight refresh _wrap_ it. Folding
refresh in would mean the module that unwraps envelopes also owns token rotation, and refresh is the
one piece of phase 1 that cannot be tested locally. Keeping it outside leaves the client trivially
testable.

**One `ApiError` carrying a status, not a class per status code.** The status _is_ the
discriminator, and the set is not knowable in advance: `openapi.json` documents only
200/400/401/403/429/500, while `404` and `409` demonstrably occur. A subclass hierarchy over an open
set would be wrong the first time the backend returns something new.

**A second type, `ApiResponseFormatError`, for "this isn't the envelope".** The backend renders
_every_ failure as envelope JSON, including a 404 on an unknown route and a 429 from the rate
limiter. So a non-envelope body does not mean the API failed, it means something else answered: a
proxy, or `API_BASE_URL` pointing somewhere wrong. A different bug with a different fix.

**A third type, `ApiUnreachableError`, for "nothing answered".** A refused `fetch` used to surface as
whatever `TypeError` the runtime threw, which every caller flattened into the generic line, so a
backend that was simply not running read as a bug in the app and told the reader to try again, the
one thing that cannot help. It is a type rather than a status because there is no status: the request
never completed. An `AbortError` is let through as itself, since the caller asked for it.

**The status never appears in a message a reader sees.** `client.ts` used to fall back to "Request
failed with status 429.", and since the backend always sends a message, that only happens when
something else answered. The number tells a reader nothing they can act on, and it leaked into a
rate-limit notice as "Request failed with status 429. Please try again shortly." The status stays on
the error for branching and the message falls back to `GENERIC_FAILURE`. That constant and
`UNREACHABLE` live in `api/errors` rather than beside the actions, because `client.ts` needs them
and importing `action-failure` there would close a cycle through `api/server`.

**A 429's reason is ours, and the backend's own words are dropped.** Its message is one constant,
`"Too many requests, please try again later"`, with no full stop, so composing it with the window
produced "Too many requests, please try again later Please try again shortly.": a run-on saying the
same thing twice. The window is the only part that varies, and the rate-limit filter is the one place
a 429 is produced. The tests hid this for as long as they existed, because every fixture ended in a
full stop where the real constant does not.

**A code read by more than one module is a constant, not a literal.** Only some failures carry the
envelope's `code`, so most checks stay where they are read. `PASSWORD_INVALID` and
`TWO_FACTOR_CODE_INVALID` are the exceptions, branched on by the password section, deactivation and
both two-factor confirmations, and three copies of one backend string is three chances to misspell
it. Reading the pair is one job too, so `api/credential-field` turns a 401 into the field it belongs
against. **The code is also what routes a 401, not the status**, which matters precisely where
`credentialCheck` is on: those endpoints answer 401 for a refused password *and* for a dead session,
so blaming the field for every 401 would hide the session dying behind "current password is
incorrect".

**An empty 2xx body resolves to `undefined`** rather than throwing, so a `204` on a delete is
ordinary. A 2xx that _does_ carry a body must be the envelope. The leniency is deliberately
one-sided: absence is plausible, malformed presence is not.

### Time

`src/lib/time/api-date/api-date.ts` is the only crossing point between API timestamps and `Date`.

**Reading** is the known problem: unmarked UTC strings parse as local, so `parseApiDate` appends `Z`
unless a zone marker is already there.

**Writing takes no `Z`**, verified rather than assumed. The backend's DTOs are `LocalDateTime`
(the share's own window, now that a due date is a civil day and time rather than an instant) with
no Jackson
configuration anywhere, so Spring parses with `ISO_LOCAL_DATE_TIME`, which accepts no zone marker. A
trailing `Z` would be a parse failure, not a harmless extra. `toApiDate` emits UTC wall time at
second precision with nothing appended.

**Sub-second precision is dropped on write** and tolerated on read: Postgres returns microseconds,
which `Date` truncates to milliseconds anyway.

**Tests run in a pinned non-UTC zone** (`Europe/Ljubljana`, which also observes DST). On a UTC
machine a naive parse is accidentally correct, so without the pin the suite would pass against the
exact bug it exists to catch. Confirmed by temporarily flipping it to `America/New_York` and
watching the local-to-UTC case fail as predicted.

### Testing

**Vitest + Testing Library for units, MSW at the network boundary.** It arrived in phase 1, not
phase 0: an empty harness rots, and phase 0's job was a running app. **The end-to-end tool is a
separate decision, still open.**

**Unit tests cannot reach the pages, and that is structural.** The Next docs state that async Server
Components cannot be unit tested and recommend e2e; the reason given is that they are new to
*React*, so this is not a Vitest-vs-Jest gap. Our convention is Server Components by default and
they will be async because they fetch, so units cover the logic layer and client components only.
The httpOnly cookie session is the other thing jsdom cannot reach, which puts login -> cookie ->
protected route on the same side of the line.

**Vitest over Jest** for setup cost: five dev dependencies and a short config against Jest's
`next/jest` transform wrapper and ESM wrangling. Vitest is ESM/TypeScript-native through Vite, so
there is no Babel/SWC layer to debug when an import fails for no visible reason. Its API is
Jest-compatible. Jest's one advantage, being the React Native default, matters only if a native
sibling happens, in its own repo.

**MSW returns the envelope**, including the `401`/`403`/`409`/`429` shapes, so the client is
exercised against realistic payloads rather than stubbed functions. That is the point of mocking at
the network boundary rather than mocking our own modules.

**Tests are cut as readily as they are written.** The suite is for defects that would hurt, not for
coverage: class-name assertions, geometry and animation maths, and a second test of a rule another
layer already owns were removed rather than maintained. CLAUDE.md carries the rule.

**An async Server Component is testable where the await is a prop.** The blanket reading of the
rule above cost us four files at nothing per cent. `ShellRail`, `ShellBar`, `ShellFailure` and
`HeaderGroups` are async only because they await a promise their parent started: they touch no
cookie, no header and no `fetch`, so `render(await ShellRail(props))` hands back the element and
the guard inside it can be asserted. What stays out of reach is a component that does the reading,
which is `BoardContent`: standing it up means a session, seven endpoints and the whole fan-out, and
what such a test would prove is that props are threaded, which the types already say.

**The coverage line is drawn around files that read, not around files that are new.** `page.tsx`
and `layout.tsx` have always been excluded as wiring, and the pass that let both stream their reads
moved their bodies into `components/`, where the line did not follow: twelve files landed at
nothing per cent and Sonar's new-code gate read 25%. The answer was to put the branching somewhere
a test can reach rather than to move the line. `boardRequest` and `boardHrefs` went to
`tasks/filter`, the panel's choice of mode to `BoardPanels`, and the four shells, the board's
placeholder and the theme probe earned tests of their own, which took the branch to 74% and the
repo to 91%. Three files are named in both exclusion lists after that: `board-content.tsx`, which
does the page's reads, and `rail-skeleton.tsx` and `header-groups.tsx`, which hold no branch at
all. The cost is 22 unmeasured lines, and two lists kept in step by hand.

**The suite's cost is jsdom, and isolation is what we are buying.** Measured: 155 node files run in
13.6s and 104 jsdom files in 46.2s, so three quarters of the clock goes on constructing a DOM per
file. Vitest prints a hint every run offering a third of the runtime for `isolate: false`. It was
tried and refused. Whole-suite, it fails 49 tests in 13 files, because files then share a module
registry and one file's `vi.mock` answers another's import. Narrowed to the jsdom half alone it is
15.3s against 46.2s and fails only eight, but those eight are the argument rather than the
exception: `SidePanel`'s Escape and press-outside and `SignedOutBroadcast`'s channel fail on leaked
`document` listeners and a surviving module singleton, which means other DOM tests could equally
be passing on state a previous file left behind. A fresh environment per file is what keeps them
honest, and that is the bill.

**What was tried instead, and what it bought.** Loading jest-dom and Testing Library only in a
jsdom file took 96s to 84s, since 155 files were paying for react-dom they never call. `pool:
"threads"` took it to roughly 64s: a file still gets its own worker, but spawning a thread is
cheaper than forking a process. Four other levers measured nothing and were dropped: more workers
than cores gains nothing and flakes a timing test at 24, dependency prebundling is slightly worse,
and keeping MSW out of the files that never fetch saves 19ms each, which is under half a second of
wall time across twelve workers. **happy-dom is the only lever left and is deliberately not taken**:
it might halve the jsdom half, but the suite leans on jsdom specifics we have written down, no
`ResizeObserver`, no CSS, no navigation, plus `BroadcastChannel` and `requestSubmit()`, so swapping
the DOM under 104 component files to save twenty seconds would quietly change what some tests
verify.

**A hole to be honest about**: refresh and rotation cannot be exercised end to end locally, because
the local backend issues year-long access tokens. It is unit-tested with a controlled clock and
mocked responses; a staging-targeted e2e run is the only real check.

### Continuous integration and deployment

**Two workflows by environment, matching the backend.** `main` is staging, `production` is
production, and a PR between them is the release gesture. The same shape in both repos means one
mental model.

**One `verify` job instead of the backend's compile, test and sonar split.** Maven is slow enough
that passing `target/` between jobs pays for itself; our gates are seconds each, so three extra
runner starts and three `npm ci` runs would cost more wall-clock than running them in sequence.
Sonar stays separate for a different reason: it holds `SONAR_TOKEN`, and a job that installs
dependencies is the wrong place to keep a token, since a malicious postinstall reads the whole
environment.

**Production promotes a digest, it never rebuilds.** The image is environment-agnostic, so
rebuilding on the production branch would ship a binary nobody has run. Staging pushes an immutable
`sha-<short>` tag; production resolves that tag for the released commit, falling back to `HEAD^2`
because merging `main` into `production` creates a commit whose second parent is the tip that was
actually built. A missing image fails the job loudly rather than rebuilding quietly.

**Nothing is baked into the image.** Proven rather than assumed: a build with a sentinel client id
leaves that string nowhere in `.next`, not even in the server output, because the only reader is
`getEnv()` in a Server Component that passes the value down as a prop. Our own "a client component
never reads the environment" rule is what makes the image portable, so breaking that rule would also
break build-once-promote.

**Security choices that differ from the backend's workflows.** `permissions: contents: read` at the
top, with `contents: write` only on the two jobs that tag and release, because a workflow with write
access by default is one compromised action away from rewriting the repo.
`persist-credentials: false` on every checkout that does not push. The Render deploy hook travels
through `env:` rather than being interpolated into the command, and uses `curl -fsS`: the backend's
`curl -s "${{ secrets... }}"` puts a secret URL on the command line and, without `-f`, treats a dead
hook as success and then polls the previous deploy. Runners are pinned to `ubuntu-24.04` so a runner
image change cannot break a release on a day nobody touched the code.

**Actions are pinned to commit SHAs, and Dependabot watches `github-actions` too.** A pinned SHA
with nothing updating it is just a stale dependency, so the two halves only work together.

**No `npm audit` gate.** The five known devDependency findings have no non-destructive fix, so an
audit step would fail every run and teach everyone to ignore red. Dependabot covers the same ground
with a PR we can judge.

**The image repository has to be private.** The standalone bundle is our compiled source, so a
public image publishes the app. Render then needs registry credentials rather than pulling
anonymously.

### The design system

**[DESIGN.md](DESIGN.md) is the design authority; `src/app/globals.css` is its implementation.** The
file is Stitch output: a Material 3 theme plus a written description of the brand, components and
layout. A change starts there, not in the CSS.

**The token names are Tailwind's, not DESIGN.md's.** Stitch emits Material roles (`on-surface`,
`surface-container-low`); the codebase uses the conventional `x` / `x-foreground` pairs instead, so a
component reads like ordinary Tailwind. The cost is real: every screen pasted from Stitch has to be
translated by hand. That is why each value in `globals.css` carries a comment naming its Material
origin, since the mapping has to be walkable backwards or the translation becomes guesswork.

**DESIGN.md contradicts itself, and the written description wins.** Its YAML block and its prose
give different hex codes for the same roles: `primary` is `#1c415a` in the block and `#355872` in
the prose, with `secondary` and `tertiary` disagreeing the same way. The prose is self-consistent,
since every elevation shadow is `rgb(53 88 114 / x)`, which is exactly `#355872`, so that is the
brand colour. `secondary` and `accent` take the block's lighter *container* values. Whether they
should be the prose's exact tones is still open: a "does this look right" question.

**Dark mode is derived, not designed.** DESIGN.md is a light-only scheme, so the derivation reuses
what the Material block already implied rather than inventing: `primary` becomes its
`inverse-primary`, `foreground` its `inverse-on-surface`, and the light `primary` demotes to
`accent`. The canvas ramp and the sage/coral tones are genuinely new and marked as such. One
deliberate departure: **dark shadows are re-tinted near-black**, because a slate-tinted ambient glow
is invisible on a dark canvas and the light values would silently flatten every card.

**The spacing scale gained two steps above DESIGN.md's.** Its scale stops at `space-xl` (2.25rem),
which its own prose describes as the gap *between category sections inside a screen*, meaning a task
list and not a landing page. Marketing bands at 36px read as cramped, so `space-2xl` (3.5rem) and
`space-3xl` (5rem) continue the roughly 1.5x ratio. Marked derived; nothing inside the app uses them.

**Sonar reports the dark token block as having no scoping root, and that is a parser gap.** The root
is `@variant dark`, which resolves through the `@custom-variant dark` declared once at the top of the
file, and a CSS parser that stops at Tailwind 4's at-rules cannot follow it. The build settles it:
the production stylesheet carries the dark palette twice, once inside
`@media (prefers-color-scheme:dark)` scoped to `:root:not([data-theme=light])` and once under
`:root[data-theme=dark]`, which is exactly the override the layout writes.

It was left alone until it started **failing the quality gate**, which a note in a document does not
fix. There is no way to write the variant without `&`, since the whole point is to position the
utility's own selector, so the resolution is a one-rule ignore in `sonar-project.properties`. The
underlying rule is stylelint's `nesting-selector-no-missing-scoping-root`, which Sonar ships as
**S8776** and already exempts inside SCSS `@mixin` for exactly this reason: a selector that gets its
root later. `@custom-variant` is the Tailwind analogue and wants the same exemption.

### Validation

**Every form is a `zod/mini` schema, the three auth validators included.** The first decision was
the opposite, Zod for new forms only, because retrofitting a working validator saves few lines. It
was reversed for uniformity: two validation styles in one directory means every new form opens with
a choice that has no right answer, and the second style wins by accident of what was built first.

**It costs 8 KB gzipped**: 198,670 bytes against a 190,411 baseline. An isolated probe predicted 15
KB and full `zod` measured +30 KB, so the figure quoted online is the mini one and even that
over-states real usage. The weight lands on the first *client* import, because `validation/` is
deliberately client-importable.

**A field shows only its first unmet rule.** Zod emits one issue per failed check, so `"tasksaaa"`
yields three messages where the hand-written validator returned one sentence. Keeping that sentence
needs custom aggregation, which cancels the saving; showing the first needs none and asks for one
fix at a time. The order of the checks in `rules.ts` is therefore the order a user is asked to fix
things.

**The schema parses `FormData`, so no reading helper survives.** An action hands
`Object.fromEntries(formData)` to its schema, which trims field by field. The password is the one
field never trimmed, because it must reach the backend exactly as typed. `readTrimmed`/`readRaw`
existed to make that distinction by hand and are gone.

**Modules are grouped by the question they answer**, not by symmetry: `rules.ts` holds the field
pieces, `parse.ts` runs a schema and keeps one message per field, `forms/<form>.schema.ts` is one
per screen, `password/` is the policy and its meter. Echoing back a rejected submission is a second,
lenient schema per form with every field optional, never the password.

**A rule bounds its input before a pattern sees it.** An action parses whatever was posted, not what
the field allowed, so every regex in `rules.ts` can be handed megabytes. `emailRule` checks
`maxLength` first, at RFC 5321's 254 characters, and `isGuessable` slices to one over the password
maximum, which is enough because a password that long has already failed the length rule. The
password stem also stopped being a regex: an anchored repeat like `/[\d\W_]+$/` backtracks
quadratically over a long run that does not reach the end, where a scan backwards from the last
character is linear. Measured: the old stem took 53.6 seconds on 100k characters and the scan takes
milliseconds. The email pattern was never actually slow, so its bound is there for the shape of the
rule rather than for a fix.

**What stays custom**: `isGuessable`, the leet and stem checks, and `passwordRequirements`, since
the strength meter needs per-rule booleans a schema does not expose.

**Where it pays next**: nested objects, arrays and coercion, and `z.infer` so a field cannot drift
between the type, the validator and the action. Task recurrence is the expected first case:
`recurrencePattern` is free-form JSON and `priority`/`status`/`recurrenceType` are plain strings
with no enum in the spec, which is what `z.enum` is for.

### The password policy

**The policy is pinned by a file neither repo owns alone.** Two implementations of the same rules
drift silently: the backend can tighten a threshold, or either side can reorder its checks, and
nothing fails until a user is told to fix the wrong thing. So the rules are expressed once as
vectors mapping a password to its first failing message, canonical in
`tasklean-be/src/test/resources/password-policy-vectors.json` and mirrored verbatim at
`src/test/password-policy-vectors.json`. Both suites run it. A copy rather than a shared package
because the alternative is publishing and versioning a package for one JSON file.

**The vectors pin the order, not just the messages.** A password failing several rules has one right
answer, the first unmet rule in `rules.ts`. Verified by loosening the minimum length and by swapping
two checks: each breaks a vector.

**The frontend is the spec here, not the mirror.** `validation/password/policy/policy.ts` holds it
and the backend is being changed to match, so any disagreement is a backend bug.

**8 to 64 characters**, one each of uppercase, lowercase, digit and non-alphanumeric, and **a
password rated weak is rejected**, since the form's minimum is "good". Three decisions worth the
reasoning:

- **Special characters are "anything that is not a letter or a digit"**, not a list. The original
  policy listed about twenty symbols and omitted `+ % & ( ) < > "` and backslash, so a
  password-manager string could be refused while the person stared at the symbol they had typed. A
  list is how gaps appear. (It also showed a curly `’`, which no keyboard types.)
- **The maximum is 64, not 20.** A 20-character cap forbids `Correct-Horse-Battery-Staple-2026`
  while permitting `Password1!`. BCrypt takes 72 bytes, so nothing technical required the lower cap.
- **Character rules alone are not enough.** `Password1!` satisfies every one and sits near the top
  of every breach list, so `isGuessable` also rejects a common-password list, leet substitutions and
  a stripped trailing tail (`Password123!` -> `password`). **That list is 24 entries**: see _Open
  questions_.

**Strength is advisory and reads as progress**: under four rules met is weak, four is good, all five
is good below twelve characters and strong at or above. Nothing short of the full policy can read
strong, because a meter praising a password the form rejects contradicts itself.

**Enforced at register, never at login.** A rule at sign-in locks people out of their own accounts
with no way to fix it, and publishes the policy to anyone probing.

### The public home page

**Nothing on it is invented.** The Stitch design shipped with "trusted by over 12,000 peaceful
households", a named testimonial and a "100% free" badge. There are no users, no testimonial and no
pricing decision, so all three are gone. A launch page that lies is a liability.

**It only claims what the MVP scope covers.** The design's "automatic fair distribution" is the
rotation work explicitly out of MVP scope, so that card became clear ownership instead. The nine
cards are all MVP features: invite code, assignment, recurrence, the nudge, photo proof, priority
and categories and tags, time estimates, multiple groups, list and calendar.

**Two of those nine run ahead of the API, and the page must not ship before they land.** There is no
endpoint that sends a nudge, since `/api/notifications` is read-only, so notifications exist as
records but nobody can create one. And tags exist as group-scoped entities with their own CRUD, yet
no task field references them. Both are in the backend's MVP list, so the copy is a promise with a
date rather than an invention, but it is still a promise.

**The copy uses the product's nouns: group and task, not household and task.** The warmer words
read better on a landing page and worse everywhere after it, because the app says "group" and the
API says `Group`. "Household" and "home" survive only as human description.

**The product mock is built from tokens, not a screenshot.** A screenshot of a UI that does not
exist yet is a promise, and it goes stale the day the real screen changes. The mock is `aria-hidden`
decoration, since a screen reader reading a fake task list would be nonsense. The photo it floats
over is the opposite case: it shows a home rather than the product, so it claims nothing and carries
real `alt` text. No text sits on the photo, so it needs no scrim.

**Images go through `next/image` from `src/assets/`, not `public/`.** A static import gives the
optimizer the intrinsic size, so no hand-written `width`/`height` can drift from the file, and it is
the only way to get a build-time `placeholder="blur"`. The hero is `priority` because it is the
largest paint on every screen; at 1376x768 it serves at 37 KB on a phone, 55 KB on a laptop.

**The logo ships as two files, not one recoloured by CSS.** The mark is slate `#38576c`, which reads
as near-black on the dark canvas, so dark mode swaps in a variant drawn in `--primary`'s dark value
(`#a7cbe9`). Both are generated from the 1024px source by trimming its padding and lifting the white
background to alpha; the source was opaque white, which would have shown as a white box in dark
mode. The favicon at `app/icon.png` keeps a light tile, since browser chrome can be any colour.

**The header carries no JavaScript.** Section links are hidden on phones rather than folded into a
drawer, because a drawer makes the header a client component for two anchors that scrolling already
reaches. Revisit when the public site has more than two sections.

**The greeting comes from the cookie, not from the API.** Every auth response already carries the
user's name, refresh included, so sealing it into the session costs nothing and spares a request on
every page just to render "Hello, Bob". Display only and may be stale after a profile edit, which is
the right trade for chrome. The field is optional and tolerated as absent, so a session sealed
before it existed keeps working.

**Session-aware chrome is what made `/` dynamic.** The marketing page was statically prerendered
until the header had to know whether to say "Log in" or "Go to app". A deliberate trade: the page is
small, and showing a signed-in visitor a "Log in" button reads as broken. If the static render is
ever wanted back, the answer is PPR with the chrome in a dynamic hole, not a client-side session
check.

**The signed-in app lives at `/app`, not at a `/` that changes with the session.** One URL serving
two experiences costs the marketing page its static render, moves protection out of Proxy's
default-deny and into the page, and can be restored from the back/forward cache showing the previous
person's view on a shared device. `/` is deliberately not redirected either: signed in or not, the
marketing page stays readable, and only the auth screens bounce, because only they have nothing to
offer a session.

**Proxy bounces a signed-in visitor off the auth screens only, not off every public path.** The two
lists are separate for a reason: `PUBLIC_PATHS` is "reachable without a session" and `AUTH_PATHS` is
"pointless with one". Folding them together sent a signed-in visitor at `/` to `/`, which the
browser reports as `ERR_TOO_MANY_REDIRECTS`. Found only by logging in against a real backend,
because the test covered `/login` and never `/`.

**The page answers "what is it" before "how do I start".** Hero, then the three steps, then the
feature cards, then the comparison. The steps sit that high because "how do I get my flatmates in"
is the first real question after the promise, and all three map to endpoints that exist.

**The hero watches the cursor, by five degrees.** The photo and the task card rotate together as one
3D stage, with the card drifting ten pixels against the rotation so it reads as floating rather than
printed on. Five degrees is the whole budget: more turns a calm page into a toy. The transforms are
written straight to refs inside one `requestAnimationFrame`, never through state, because a pointer
move that re-rendered React sixty times a second would be the most expensive thing on the page. Off
for touch and off under `prefers-reduced-motion`.

**Cards lift four pixels and gain one elevation step on hover.** The lift is `motion-safe:`, the
shadow is not: someone who asked for less motion still benefits from the surface responding, and a
shadow change is not motion. Both are inside Tailwind's `@media (hover: hover)`, so a phone tap
leaves nothing stuck.

**No Privacy or Terms links.** Neither page exists, and a dead legal link reads worse than a missing
one.

### Page metadata and SEO

**`metadata` sits directly after the imports**, so a file found by its route rather than its
filename announces which page it is. Next reads it wherever it is.

**Titles never contain the brand.** The root layout owns `template: "%s - TasKlean"` and a `default`
of `TasKlean`, so changing the separator or the brand is a one-line edit. The homepage is the
deliberate exception, setting none, because the template would make it `Home - TasKlean`.

**Real SEO applies to one page today: `/`**, the only indexable route left. The throwaway `/about`
is deleted rather than kept as a stub: an empty page in the sitemap is worse than no page.

**Public and indexable are different things.** `/login`, `/register` and `/verify-email` are in
`PUBLIC_PATHS` because they must be reachable, but have no business in search results, so the
`(auth)` layout sets `robots: { index: false }`. Protected routes get a title and description for
the tab and nothing more. When more public routes land, "SEO proper" means `metadataBase` and a
canonical URL, Open Graph and Twitter cards, and a `sitemap.ts` listing only the indexable set.

### Route boundaries and the ways out

**A failure lands on our own page.** `app/error.tsx` and `app/not-found.tsx` sit at the app root, so
the boundary is below the root layout and catches a group layout's session read as well as a page's
own throw. Next replaces an error's message in production, so the page offers a retry, a link home
and `error.digest` as a reference rather than pretending to explain. It also logs the error: a
render that fails in the browser reaches no server log, so the screen would otherwise be the only
record of it.

**No `global-error.tsx`.** It catches only a throw in the root layout itself, which is a font and a
metadata object with no data access. A file for a case that cannot happen is a file that rots.

**Default deny means the 404 is mostly for signed-in visitors.** Every path outside `PUBLIC_PATHS`
is protected, so an anonymous visitor on a mistyped URL is redirected to `/login` before the 404 can
render. Only a session, or an unmatched path under a public prefix like `/login/x`, renders it
directly, which is why its primary action points at `/app`.

**Every auth screen carries a back arrow except `/verify-email`.** Login and register point at the
marketing page, the two password-reset screens at login, since that is where a reset both starts and
ends. Verification is mid-flow with a code already emailed, and an arrow out of it reads as "cancel"
without saying so. It offers a link to log in instead, because without one a visitor who is already
verified has only "start again" and is pushed toward a second account.

---

## Session and auth architecture

The backend decided this and it is not ours to relitigate: **Spring stays a pure stateless Bearer
API for every client. It never issues cookies and never handles CSRF.** The browser-only cookie
concern was deliberately pushed into this app.

### The shape

```
Browser  --(httpOnly cookie)-->  Next.js server  --(Authorization: Bearer)-->  Spring API
```

The Next.js **server** is the only thing that can ever _read_ a JWT. It is not the only thing that
holds one: **there is no server-side session store.** The tokens are sealed into the cookie, which
lives in the browser's cookie jar and rides along on every request; the server decrypts it, uses the
access token and discards it. Three consequences follow, easy to miss if you picture the tokens
sitting on the server:

- **No per-session revocation of our own.** Killing one session would mean rotating
  `SESSION_SECRET`, which kills every session at once. A server-side store is the design that buys
  targeted revocation; we skipped it as infrastructure we do not have. The requirement then arrived
  and did not need it: the backend revokes refresh tokens per device and per user, so per-device
  sign-out, sign-out-everywhere and removing every device all work by revoking there and clearing
  our cookie when the row is this browser.
- **Everything must fit a cookie**: two tokens plus our own fields, inside the ~4KB limit.
- **The tokens do transit the browser**, on every request. Encrypted and unreadable, but present,
  not "never leaves the server".

The pieces:

- An **httpOnly, SameSite=Lax** cookie (`Secure` in production, off locally so `http://localhost`
  works) holding the encrypted access token, refresh token and user identity.
- **`httpOnly` stops exfiltration, not abuse.** Browser JavaScript cannot read the token, so an XSS
  cannot steal it, but the browser attaches the cookie automatically, so an XSS can still call our
  Route Handlers as the user. It protects the credential, not the session.
- Browser-to-server calls go to our own Route Handlers or Server Actions. Client code has no
  knowledge of the Spring origin and could not reach it if it tried.
- **CSRF is covered by Server Actions**, which Next guards by checking `Origin` against `Host`. A
  Route Handler taking a mutation would need a token of its own, which is why mutations are actions.
- The cookie is persistent and tracks the refresh-token TTL (14 days), **rolling only where refresh
  actually fires**: each refresh rewrites it and restarts the 14 days. Locally that never happens,
  because the dev profile issues 1-year access tokens. `sealSession` also sets its own `exp` inside
  the encrypted payload, so expiry does not depend on the browser honouring `maxAge`.

### Flows worth knowing before writing them

**Register** returns **no tokens**, since the account is unverified: `POST /api/auth/register`, then
a verification screen.

**Verify** (`POST /api/auth/verify-email`, `{ email, code }`) returns the token pair. _This is the
login._ The session cookie is written here, not at register.

**Resend verification** always returns `200` with a generic message, whatever the email's state.
Deliberate anti-enumeration: never infer account existence from it, and never word the UI as if we
knew. "We sent a code" is right; "that email isn't registered" is a leak we are not allowed to
produce.

**Login** failures are all `401`, but **not all one message**. Unknown email and wrong password
share `"Invalid email or password"`, also anti-enumeration. Deactivated, Google-only and unverified
each have their own wording. We act on one: an unverified login carries
**`code: "EMAIL_NOT_VERIFIED"`**, which sends a fresh code and redirects to `/verify-email`. The
message match is kept only as a fallback for a backend build without the code, and a code that *is*
present wins over the text.

**A resend invalidates the earlier code.** The backend deletes a user's existing code before issuing
one, so the redirect from an unverified login carries `?resent=1` and the screen says so. Otherwise
someone holding the first email would type a code that silently no longer works.

**Verification links must not verify on a GET.** The code may arrive as `?code=`, and mail scanners
prefetch links to check them, so a page that auto-submitted would spend the single-use code before
the recipient clicked. The link prefills and still requires a click; our verification is a POST from
a Server Action, so a prefetch changes nothing. `?code=` is stripped from the URL once read, and no
countdown is shown for a prefilled code, since the backend never says when it was sent.

**Google**: the _browser_ runs Google Identity Services and gets an **ID token**, posts it to our
server, which forwards it to `POST /api/auth/google`. Three config preconditions, all easy to get
wrong: our `NEXT_PUBLIC_GOOGLE_CLIENT_ID` must exactly equal the backend's `GOOGLE_CLIENT_ID`; our
deployed origin must be an Authorized JavaScript origin on that OAuth client; the consent screen
must be published or the tester whitelisted.

**One endpoint covers sign-up.** It matches the stable Google subject id, falls back to the email,
and provisions when neither hits. A password account with the same address is **linked** and marked
verified, because Google has verified that mailbox. So "log in with Google" and "sign up with
Google" are the same call, and both screens share one Server Action, differing only in the label
Google renders.

**Google renders the button, we do not.** The ID-token flow has no supported custom-button path, so
it arrives as an iframe that cannot take our tokens. Width is a constructor option rather than CSS,
which is why the widget is re-rendered when the container resizes, measured through a
`ResizeObserver` and capped at the 400px Google rejects above. The theme is fixed to `outline`
rather than following the OS: `filled_black` disappears into our dark card, `filled_blue` competes
with our own primary button, and the bordered white pill stays legible on both schemes. The old node
is cleared first, since `renderButton` appends and would otherwise stack a second button. The `text`
option is honoured, but the translation need not be distinct: Slovenian renders `signin_with` and
`signup_with` identically, while `continue_with` differs.

**The nonce is two values, and mixing them up is the whole vulnerability.** OIDC makes a nonce
required for the implicit flow, binding an ID token to the one login attempt it was minted for. We
mint a raw 32-byte secret, keep it in an httpOnly cookie, and give Google only its lowercase hex
SHA-256, which Google copies into the token's `nonce` claim. The backend receives the **raw** value
and rehashes it. Sending the hash instead would be pointless: the claim is already the hash, so an
attacker replaying a stolen token could just echo it back. Sending the raw value forces a SHA-256
preimage.

**Proxy mints it, because a render cannot.** Cookies are writable in Proxy, a Route Handler or a
Server Action only, and the page needs the hash at render time, so Proxy sets the cookie and
forwards the hash as `x-tasklean-google-nonce`. The alternative, a route the client fetches on
mount, costs a round trip and a public endpoint for no gain. The nonce is **reused across requests
rather than rotated**, because a link prefetch is a request too: rotating there would leave the
visible page holding a hash the cookie no longer matches. Single use is enforced on the attempt
instead, and **only a success spends it**. A refused attempt deliberately keeps its nonce, because
the widget cannot be handed a different one without a new document (gotcha 25). The one exception is
an attempt that finds no nonce at all, which mints a replacement and costs the widget a reload. Only
the Google action spends a nonce, so a password login would otherwise leave one behind until it
expired: Proxy drops it on the first signed-in request, keeping the lifecycle in the file that mints
it.

**Script readiness is read from the global, never from `onLoad`.** next/script does not fire it
again for a script it already loaded, so after a client-side navigation between `/login` and
`/register` the widget waited for an event that never came and never appeared.
`useSyncExternalStore` over `window.google` reports the already-loaded case on mount, and the
script's `onLoad` only wakes the subscribers on the first load.

**Two consequences of the widget being Google's, not ours.** `initialize()` is page-level: a second
call replaces the first and Google logs a warning, so the module owns that call and each mounted
button only swaps the handler behind it. And the credential arrives through Google's own
`postMessage`, not a React event, so the dispatch has to open its own `startTransition`: without it
the action still runs, but `pending` never flips and the button shows no progress.

**The wait after Google's popup closes covers the card.** The action takes as long as the backend's
synchronous email, which is seconds on a first sign-in for a device, and the screen used to show
only a dimmed widget and a muted caption: the popup had gone, so the page read as idle and people
pressed again. `BusyOverlay` is a scrim over the whole card. The card, not the viewport: a
full-screen scrim hides the brand panel and would have to be owned by a layout rather than by the
button. The cost is that `absolute inset-0` resolves against the nearest positioned ancestor, so the
card's `relative` is load-bearing in two files, both of which say so in a comment.

**The code flow is not an option.** The backend verifies ID tokens only; an authorization code would
need a token exchange with our own client secret and an endpoint that does not exist. The dev
profile's `google.redirect-uri` is leftover config that nothing reads.

**Refresh**: access tokens live **15 minutes** in staging and prod and a year in local dev, which is
why rotation is tested by overriding `JWT_EXPIRATION` in the compose environment rather than by
waiting. It is **single-use with rotation**, so each refresh revokes the old token and returns a new
pair, which **must** be written back to the cookie or the session is dead. Two consequences:

- **Serialize refreshes.** Two concurrent `401`s must not both refresh, since the second would
  present an already-revoked token and kill the session.
- Refresh is where a **deactivation or role change takes effect**, because the backend re-reads
  `is_active` and `role` there. A deactivated user keeps working for up to 15 minutes, by design.

**Password reset is two screens and never a session.** `POST /api/auth/forgot-password` emails a
single-use token that lives 15 minutes, and `POST /api/auth/reset-password` spends it, verifies the
email as a side effect (holding the token proves control of the mailbox) and returns **no tokens**.
The flow ends at `/login?reset=1` with a notice.

**The forgot screen must stay silent about who has an account.** The endpoint answers `200` for an
address it has never seen, and a Google-only account is emailed a "there is nothing to reset" notice
instead of a link, so the response is identical in all three cases. That is why the screen keeps its
notice on the page rather than redirecting: a redirect to "check your inbox" would read as
confirmation. The copy is "if that address has an account", and the Google case is covered by a
static line pointing at the Google button.

**The reset link is the frontend's URL, and the route name is not ours to choose.** The backend
builds `${APP_BASE_URL}/reset-password?token=<raw>`, so the path and that parameter name are fixed
by the email. A link an email client wraps arrives truncated or bare, indistinguishable from a spent
one, so the page renders an "ask for a new link" state instead of a form when the token is missing.

**Finishing a reset clears our own cookie.** The backend revokes every refresh token the user holds,
so a session sealed before the reset is already dead, and clearing it in the action saves a
pointless bounce through Proxy. For the same reason `/reset-password` is public but **not** in
`AUTH_PATHS`: bouncing a signed-in visitor off it would make an emailed link unusable on the one
browser they are most likely to open it in.

**`/forgot-password` left `AUTH_PATHS` too, once the password page linked to it.** A session does not
mean the password is known, and the emailed reset is the way out for someone who cannot produce it.
The two jobs that list was doing are now separate: `AUTH_PATHS` is "a session makes this pointless",
and `DEVICE_PATHS` says which paths mint a device id for a visitor who has none. Without the split,
removing the bounce would have silently stopped attributing an anonymous reset to a device.

**Two-factor**: `login` and `google` stop returning tokens for an account with a second factor,
answering `{ twoFactorRequired: true, challengeToken }` with `token`, `refreshToken`, `uid`, `email`
and `name` all null. The client posts that challenge with a code to `POST /api/auth/2fa/verify`,
which answers the ordinary `AuthResponse`. The challenge lives five minutes, allows five wrong
codes, dies on the first success, and is replaced whenever the user signs in again. Refresh is
**not** gated, so the prompt appears on a real sign-in rather than on every visit.

**A 400 from reset means the two policies have drifted.** The frontend is the spec and the backend
matches it, so a rejected password should never reach the endpoint. If one does, the message is
shown against the password field rather than swallowed.

### The second factor is a cookie between two requests

A gated login hands back a challenge token, and the screen that answers it is a separate request, so
the token has to live somewhere in between. Component state is the single-page-app answer; here the
login Server Action runs on the server and can write a cookie, which is strictly better:
`tasklean_2fa_challenge` is httpOnly with a five-minute `maxAge` mirroring the backend's window, so
the credential never enters the DOM, never rides a hidden field, never reaches page scripts, and a
reload leaves the screen usable instead of dumping the visitor back at sign-in. The verify action
reads the cookie and ignores a `challengeToken` posted with the form, so a crafted field cannot
substitute one. It is the Google nonce pattern a second time, and Proxy cleans up a leftover
challenge the same way.

**`signInOutcome` is the only reader of a login response.** `AuthResponse` carries both shapes, and
reading `token` before checking `twoFactorRequired` silently yields `null`: a user who looks signed
in with no session. One narrowing function returns a session-or-challenge union, which makes the
compiler refuse any caller that forgets to branch. It throws on a gated response with no challenge
token, and still throws on a 2xx with no pair, so neither can pass as success.

**The verify call carries the device headers.** The backend creates the device row and sends the
new-sign-in email at that step now, not at login, so a verify without `X-Device-Id` costs this
browser its identity in the devices list and the account its alert. `/two-factor` is therefore in
`DEVICE_PATHS`.

**A 401 here is not the session.** Two error codes end the attempt and nothing else does:
`TWO_FACTOR_CHALLENGE_INVALID` means expired, spent or out of attempts, so the cookie is cleared and
the visitor restarts at `/login?expired=2fa`, with one line covering both causes because the backend
deliberately says only whether the tries ran out. `ACCOUNT_DEACTIVATED` reuses the notice login
already renders. Everything else a 401 says is shown against the code field, which keeps a mistyped
digit from looking like a dead end.

**`enabled` and `pendingSetup` are different states, and the card says so.** A setup nobody
confirmed leaves a stored secret behind but does **not** gate a sign-in, so showing it as on would
tell the reader their account is protected when it is not. The card reads it as a third state,
Unfinished. It also treats an unreadable `recoveryCodesRemaining` as none left rather than as a
number, warns at three or fewer, and gives zero its own sentence: with no codes and no phone there
is no way back into the account, and the backend has no admin reset.

**One field, both kinds of code.** The endpoint takes either in the same field, so the client keeps
no mode of its own: `twoFactorCodeRule` accepts six digits or eight recovery characters and
normalises the way the backend matches. The screen still offers a toggle, because six boxes and a
hyphenated word are nothing alike to type, and it says a recovery code works here, since someone who
lost their phone will otherwise assume they are locked out. **Confirming a setup is the exception**:
`/2fa/enable` has no recovery codes to fall back on yet.

**The QR code is encoded on the server, and travels as a path.** Doing it in the browser puts an
encoder in the client bundle for a screen most people visit once; doing it in a Server Component is
impossible, because the secret only exists after a Server Action has run. So the action encodes it
and hands the client `{ size, path }`: one SVG path with horizontal runs merged, rather than a few
thousand booleans over the wire. `fill-qr-ink` on `bg-qr-paper` are deliberately not redeclared
under `dark`, for the same reason the picker's swatches are not: a scanner expects dark modules on a
light field. A test rasterises the path back into a grid and compares it against the encoder's own
matrix, so a run merged one module short fails rather than producing a code that merely looks right.

**Nothing that is shown once may depend on a render surviving.** `enable` returns the recovery codes
and the backend keeps only their hashes, so they exist in exactly one place: the action's answer. It
would be natural to `revalidatePath` after turning the factor on, and that is precisely what must
not happen, because the page would re-render with the factor enabled, the conditional around the
enrollment component would evaluate false, React would unmount it, and the codes would be gone
before they were read. Not caught by reasoning but by testing: sealing the new session writes a
cookie, and **writing a cookie in a Server Action re-renders the route just as `revalidatePath`
does**. The component therefore stays mounted whatever the status says, as long as it is holding
codes. Dismissing them is separate state, and "I have saved them" calls `router.refresh()` rather
than linking to the page it is already on, which the App Router treats as a no-op. The `href` stays
on the anchor as the no-script path.

**A pending setup can be resumed, and a resume is not a restart.** The status says `pendingSetup`
but no endpoint hands the secret back, so the obvious reading is that the only way on is to start
again. It is not: the pending secret still verifies, so if the entry is still in the app a code from
it finishes the job with no new QR code. The screen offers that first and keeps "start again" as the
escape, saying what it costs, since re-running `setup` replaces the stored secret and kills the
entry already in the app.

**Weakening the factor costs both credentials.** Turning it off and replacing the recovery codes are
the two operations that make the account easier to get into, so the backend takes one
`TwoFactorConfirmRequest` for both: the account password, where there is one, and a current second
factor code. Neither a stolen session nor a stolen password is enough on its own. The frontend
mirrors that with one schema and one form, because two forms asking the same two things would drift.
Only `disable` reissues the pair, since it is the one that changes what signing in needs. The code
may be a recovery code, and it is **spent** either way, so reissuing with one costs a code from the
set being replaced.

**Turning it off destroys its own confirmation, for the same reason the codes vanished.** `disable`
answers with a fresh pair, sealing it writes a cookie, and the re-render reads the factor as gone,
which unmounts the component that asked the question and takes its success notice with it. The fix
is the rule enrollment already follows: the component renders while it still has something to say,
not while the server says it is relevant. Nothing irreplaceable is lost here, but a mutation with no
visible outcome is still a bug.

**A complete code submits itself, which a second field turns into a trap.** `CodeInput` presses the
form as soon as six digits are in, and on a form that also wants the password that would send a
request about a field the person had not reached yet, coming back with "Password is required" for no
reason. The confirm form therefore blocks its own submit until both fields are filled.

**One code field, two screens.** The sign-in prompt and the confirm form have to take a recovery
code identically, and six digit boxes cannot hold one, so the field pair and the toggle live in
`common/two-factor-code-field/`. What acts on the code is a children slot, which keeps the switch
the last thing offered on both screens rather than a step on the way to the button.

**The methods are a list, and only one of them exists.** `TwoFactorProviderType` has a single value,
`LOCAL`, so Email and Text message are listed with a dead "Coming soon" button rather than built or
hidden. Listing them answers "what else can I use" without anyone having to ask, and the shared
`TwoFactorMethod` shell makes adding a real one a matter of listing it. The shell refuses to render
children for a method marked unavailable, so a form cannot appear behind one by accident. The
authenticator entry owns its own enrollment, collapsed behind a button, which keeps the page a set
of choices rather than one open form between two headings.

### Session cookie implementation

**`jose` with `EncryptJWT` (JWE, `dir` + `A256GCM`)**, not `iron-session`, not hand-rolled.

Next provides the cookie layer (`cookies()`), so no library is needed for *that*. What Next does not
provide is encrypting the value, and its auth guide says so outright. Of the three ways:

- **`jose`** has **zero transitive dependencies**; it genuinely encrypts; it enforces `exp`, the
  piece most easily botched by hand; and it leaves the cookie to Next, so every step stays visible.
- **`iron-session`** needs the least code but owns the cookie too, hiding the mechanics.
- **`node:crypto` AES-256-GCM** was the zero-dependency option and is defensible, being a vetted
  primitive rather than our own crypto. Rejected only because we would then own IV generation, key
  derivation *and* expiry enforcement.

**It encrypts rather than signs, and that distinction is the point.** Next's own auth example names
its helpers `encrypt`/`decrypt` but uses `SignJWT`, whose payload is plain base64url and readable by
anyone holding the cookie. Fine for its `{ userId }` payload; it would publish our refresh token. A
test asserts the sealed cookie contains neither token in any decodable form.

The key is derived with **WebCrypto** SHA-256 rather than `node:crypto`, so the module also works in
the Edge runtime where Proxy runs. A length guard rejects a short secret, which SHA-256 would
otherwise silently expand to 32 bytes.

Rotating `SESSION_SECRET` invalidates every session at once. That is the emergency revoke-all lever,
and the reason it must differ per environment.

### Signing out is already browser wide, so the tabs only need telling

The session is one httpOnly cookie, so `clearSession()` ends it for every tab at once and there was
never a per-tab session to sign out. The boundary was already tight before any of this: a stale tab
that navigates is bounced by Proxy, one that posts an action gets `SessionExpiredError` from
`serverApi`'s own `if (!session)`, and one that loads an avatar gets a 401 from `/api/image/{uid}`.
Nothing it tries succeeds.

**What was left is cosmetic, and that is the whole of what `signed-out-channel` buys.** The pixels
already painted stay painted until someone touches that tab, which on a shared machine means a
roster and an email address sitting on screen after the person left. Worth fixing, not a leak.

**A `BroadcastChannel` post, not a readable marker cookie.** Keying on the state rather than the
event would have covered strictly more causes, since a session also ends when Proxy's refresh is
refused, which runs on the server with no browser to post from. That was the better design and it
was rejected deliberately: it needs a second cookie, and we would rather carry the gap. **So the
limits are real and known**: same browser profile only, and the press only. A session that expired
on its own leaves every other tab stale until it is looked at.

**Every sign-out posts on arrival, and nothing posts on a press.** Logout was built the other way
first, on the button, since it cannot fail. That was wrong for a second reason that matters more:
`logoutAction` calls `revokeSession` before `clearSession`, so a post on the press races a backend
round trip, and the other tabs would reload into a session that was still alive and go right back to
being stale. On arrival is the first moment the cookie is certainly gone. It also keeps a refused
"sign out everywhere" or "remove every device" from signing anybody out, those two being the ones
that can come back a failure. Logout therefore redirects to **`/?signedOut=1`** rather than `/`, and
the home page reads the marker the way `/login` already reads its own.

**The listener reloads the document; `router.refresh()` does not work here.** This was the bug the
first build shipped with, and it is worth never rediscovering. A refresh is modelled inside Next as
a navigation to the route it is already on: `refreshReducer` calls `navigateToKnownRoute`, and when
the response carries no matching route tree the segment cache calls `rejectRouteCacheEntry` and
returns null. The comments there say an MPA navigation is only triggered "during an actual
navigation". So the refresh fetched Proxy's redirect, found a payload for a different route,
discarded it silently, and left the tab painted exactly as it was: signed in until the reader
clicked something. `window.location.reload()` is a document request, so the browser follows the 307
itself, Proxy stays the authority on where they land and the `next` path survives. The listener test
pins the reload for that reason, since a regression to a soft refresh would otherwise be silent.

Refreshing on every tab focus instead would have needed no channel at all, and was rejected because
it discards `ActivityFeed`'s in-memory pages.

**The message is checked, not trusted.** Any script on the origin can open the same channel, and an
unchecked message would bounce every tab to login. The test posting a wrong message then a right one
on a hand-made channel is what keeps that honest: asserting only the wrong one would pass just as
well if the channel name had drifted.

**The API is feature-detected even though it is baseline**, Safari having had it since 15.4. Both
ends are in the signed-in shell, so without the guard a browser that lacks it would throw inside an
effect on every page behind the session, and the whole app would break for a feature that is only
cosmetic. The test for the unsupported path pins exactly that, the teardown included: an
`onSignedOut` returning nothing instead of a function breaks the effect cleanup rather than the
effect.

**Node ships a real `BroadcastChannel`, so the tests use it.** A jsdom stub was written first and
turned out to be dead code, since `globalThis.BroadcastChannel ??=` never fires. Its delivery is a
macrotask rather than a microtask, so every positive assertion polls with `vi.waitFor` and budgets
**5 seconds**, not the default one: a fixed `setTimeout(0)` flaked one run in eight, and the default
second then failed the suite once more while it was spawning a worker per file. A negative
assertion keeps a flat 50ms wait, where a longer one only makes it stricter.

### `uqr` for the QR code, not `qrcode`

QR encoding is Reed-Solomon plus mask selection, so it is the rare case where a dependency beats
writing it. `qrcode` is the obvious pick by downloads, but it brings `pngjs`, `dijkstrajs` and
**`yargs`** as runtime dependencies for a web app that needs none of them, and its types live in a
separate `@types` package. `uqr` has **zero dependencies**, ships its own types, and exposes exactly
the one function we want: text in, module matrix out, drawing left to us. Same reasoning as `jose`:
in a seven-dependency project, transitive cost decides. The one call is wrapped in
`lib/qr/qr-code/qr-code.ts`, so replacing it touches a single file.

Error correction is left at **L**, the lowest. Measured on a real `otpauth://` URI, L needs a 49
module grid where M needs 57: the same picture on screen means smaller modules for a camera to
resolve. Redundancy is for a printed code that gets creased, and this one is read off a screen.

### Refresh lives in Proxy, not in the API client

**Cookies cannot be written during a Server Component render.** Next is explicit that `.set` and
`.delete` require a Server Function or Route Handler. Combined with refresh tokens being single-use
with rotation, the obvious design, refreshing on a 401 inside the API client, is actively
destructive: the backend revokes the token presented, the replacement cannot be persisted, and the
session dies on the next request.

So refresh happens in `src/proxy.ts` before anything renders, and `serverApi()` deliberately does
**not** refresh. A 401 that reaches it means the session is genuinely over.

Next also advises keeping Proxy cheap and free of network calls, since it runs on every route
including prefetches. **We deviate knowingly**: the refresh fires only when the access token is
inside the skew window, roughly once per 15 minutes per session rather than once per request. The
alternative caps every session at the access-token lifetime.

Single-flight de-duplication is **per-process and best-effort**. Two instances can still refresh
concurrently; solving that properly needs a shared lock, which is not worth it at this scale.

### Device identity lives in a cookie, not in browser storage

The backend binds each refresh token to a device, resolved from an `X-Device-Id` header it expects
us to keep stable per browser. The obvious implementation is a UUID in `localStorage`, which the
backend's own notes suggest. **It cannot work here.** Refresh happens in Proxy, on the server, which
has no access to `localStorage`, so a rotation would arrive with no device and the session would
lose the identity the feature exists to give it.

So Proxy mints the id into `tasklean_device`, an httpOnly cookie, exactly as it mints the Google
nonce and for the same reason: a cookie is the only client state the server can read on every
request, and Proxy is one of the three places allowed to write one. `localStorage` also loses on
browser policy: Safari wipes script-writable storage after 7 days of inactivity, so an id kept there
would churn weekly on that browser.

**The id is rolled, not just minted.** Its life is 400 days, the ceiling Chrome has enforced since
104, and Proxy re-writes it whenever it rotates the session, which is already a cookie write. A
browser in regular use keeps its identity indefinitely; only a dormant one ages out.

Losing the cookie means a new device, with no way around it: `resolveLoginDevice` matches on the
client id alone, with no fallback on user agent, so an unseen id always takes the `isNew` branch.
That costs a fresh device row, a new-sign-in email, and an old row left listed with no live session.
Clearing site data, a private window and a second browser profile all do the same thing. A
user-agent fallback would hide the duplicates at the price of merging two profiles on one machine
into one device, which is the worse error.

Two consequences worth stating. The **user agent must be forwarded explicitly** as
`X-Device-User-Agent`, because on the BFF-to-backend hop the ordinary `User-Agent` is Node's, so a
device would be named after our server rather than the browser. And the id is minted **only on the
auth screens and for signed-in requests**: stamping a stable identifier on an anonymous reader of
the marketing page would be a tracking cookie that no sign-in ever needs.

The headers are built in one place, `auth/device/device.ts`, and passed as a parameter rather than
looked up inside each call, mirroring `client.ts`'s rule that auth is a parameter. Proxy reads them
off the `NextRequest`; a Server Action reads them through `next/headers`.

### The client IP needs a header of its own, and a secret to vouch for it

The devices screen listed addresses like `172.70.240.123` for every device on the account, which is
CLOUDFLARENET's `172.64.0.0/13`, not anybody's browser. Two hops explain it: a browser never reaches
the API, so the backend's socket sees us, and Render fronts every service with Cloudflare, so what
it actually sees is Cloudflare's edge. Tomcat's `RemoteIpValve` then walks `X-Forwarded-For` right to
left and stops at the first hop outside its `internalProxies` list, which covers the private ranges
and nothing else, so it stops at the edge.

**Widening that list is the wrong fix.** Trusting Cloudflare's published ranges means trusting
whatever the frontmost hop claims, and the frontmost claim in `X-Forwarded-For` is the client's own,
because Cloudflare *appends* to that header rather than replacing it. So the backend grew
`X-Device-Ip`, honoured only when `X-Internal-Hop` matches a configured `BFF_HOP_SECRETS` entry, and
we send both.

**The source of that address is the load-bearing decision.** The secret authenticates the messenger,
not the message: once we attach it, the backend faithfully trusts whatever we forwarded, so reading
the wrong header would launder a forged address into a trusted one and hand an attacker a free
rate-limit reset. `CF-Connecting-IP` is the one safe source, because Cloudflare sets it at the edge
from the TCP peer and recommends it over `X-Forwarded-For` for exactly this reason. We no longer
send `X-Forwarded-For` at all, and the backend no longer reads it.

`device.ts` validates before forwarding rather than trusting its own input: a value is sent only if
it is a single bare literal within 45 characters, the width of the backend's `ip_address` column,
and the secret never rides without an address to vouch for. The backend validates again.

The backend half was proved against a running backend, by rate limit rather than by reading a row:
thirteen calls to `/api/auth/login` each claiming a different address all shared one bucket and
`429`d at the tier's tenth, while the same thirteen carrying `X-Internal-Hop` passed through that
already drained bucket, which only happens if each forwarded address became its own throttle key.
`DeviceService` reads the same resolver, so that covers the devices screen too.

**What could not be verified locally**: whether `CF-Connecting-IP` reaches a Next app on Render at
all. Render documents no client-IP header, only that Cloudflare sits in front for DDoS protection.
The evidence that incoming headers do arrive on both code paths is `X-Device-User-Agent`, which
already works in production. The post-deploy check needs no probe: a real address on the devices
screen means it arrived, and `172.7x` alongside the backend's own
`Trusted hop sent no valid X-Device-Ip header` warning means it did not, in which case the fallback
is exactly today's behaviour.

**Every call that reaches the backend carries them.** They began on thirteen hand-picked sites,
which left every other endpoint resolving to our own egress address. Two things made that worth
fixing before the domain features land. `audit_log` is append-only, so a mutation audited against an
infrastructure address stays wrong forever. And the backend's `apiPerIp` tier, 300 a minute, keys on
the resolved address, so one address for all of our traffic means every signed-in user shares a
single bucket: invisible at this size, and a ceiling unrelated people would start hitting as the app
grows.

`serverApi()` is the seam for everything behind a session, and `request()` cannot be it. Proxy calls
`request()` for the refresh and the theme read, and `next/headers` does not work there at all, since
Next scopes `cookies()` to Server Components, Server Functions and Route Handlers, so a lookup
inside `request()` would throw on the two paths we can least afford to lose. `client.ts` also states
its own contract: auth is a parameter and not a session lookup, and device identity is the same
category. `serverApi()` already reads cookies for the session, so it adds no constraint, and reading
the session and the headers in parallel makes the addition free.

The rest take the headers as a parameter: register, both password-reset steps and
resend-verification, none of which has a session yet. Two exceptions read them directly.
`startSession` does, because threading them from its eight callers would buy nothing in a module
that already writes cookies. Proxy cannot, so `deviceHeadersFor` reads the same values off the
`NextRequest` for both calls it makes. **That theme read is the highest-volume authenticated call we
make**, one per document render, so it was also the largest single contributor to the shared bucket.

**The headers are spread last, after the caller's.** The handoff proposed the opposite, so that an
explicit header could win, but these two decide whether the backend trusts a forwarded address: the
precedence that lets a caller override them is a laundering path inside our own code. No caller
needs it, and a test asserts an attempted override loses.

The hop secret now rides on every authenticated request rather than thirteen. Same channel and same
recipient, so the exposure is unchanged, but anything that logged request headers would capture it
far more often, which is worth knowing before adding request logging. Rotation already works through
the backend's comma-separated `BFF_HOP_SECRETS`.

### The avatar costs one call at sign-in, not one per page

The chrome shows a profile photo, and `AuthResponse` does not carry one. Only `GET /api/users/me`
knows the `photoUrl`, which the backend fills from Google's `picture` claim.

Three ways to get it to the chrome, and the cheap one wins. Fetching the profile in both layouts
would put a backend call on every signed-in page render. Asking the backend to add the field is the
cleanest answer and the one to take if it ever becomes easy, since `name` is already there for
exactly this reason. Until then `startSession` reads the profile once, right after a credential
exchange, and seals the photo into the cookie beside the name.

It inherits the same contract as the name: **display only, and allowed to be stale.** The call is
best effort and its failure swallowed, because an avatar is never worth failing a login over.

The consequence worth remembering: **every sign-in path must go through `startSession`**. Calling
`setSession` directly still signs the user in, which is exactly why a path that skipped it would
lose the avatar quietly rather than loudly.

Remote photos also break the project's image rule, which assumes a static import with a build-time
size. `next.config.ts` allowlists the hosts the optimizer may fetch, currently only Google's, and
`Avatar` checks the host before drawing: an unlisted one falls back to initials. Without that check
`next/image` throws on an unconfigured host and takes the whole page down, and allowlisting every
host would turn our optimizer into an open image proxy.

### A device and a round are addressed by their uid, and a device has two identifiers

The backend's V39 migration gave `device` and `task_completion` a `uid` and took the numeric `id`
out of every response, so the two resources this app still addressed by a database key moved onto
the same string every other one uses. Only notifications are left.

**A device's `uid` and its `X-Device-Id` are not the same thing and never were.** The uid is the
server's own name for the row and goes in the path of the three single-device routes. `X-Device-Id`
is the value Proxy mints into `tasklean_device`, rides in a header on every call, survives a
rotation and is what the backend resolves `currentDevice` and the forwarded client IP from. Sending
one where the other belongs does not fail loudly: the backend would take the header value as an
unknown device and open a second row at the next sign-in, splitting the session in two. The posted
field is therefore `deviceUid`, and `deviceId` is left to mean the header value alone, so the two
cannot be confused at a call site.

**A 404 on rename, sign out or remove means the device is already gone, and the screen says
nothing.** The lookup behind all three is scoped to the caller's own active rows, so an unknown uid,
somebody else's and one already removed are one answer rather than three; before the migration those
presses quietly succeeded. There is no notice to show, because the row the press sat on leaves with
the list the action refreshes, which is the honest report. `devices/refusals` is the one place that
reads the status, as `tasks/refusals` is for a task.

**A uid is opaque, and the 64-character cap stays.** The columns hold 500 characters and the
backend promises no format, so nothing of ours parses one, sorts by one or measures one against a
UUID, and every uid becoming a path segment is encoded. `uidRule`'s `UID_MAX_LENGTH` of 64 is kept
all the same: it bounds a hidden field before it reaches the API, it already governs every group,
task, member and label uid in the app, and one rule for every uid is worth more than an unbounded
exception for two resources. If the backend ever issues something longer, that constant is the one
line to change.

**The history cursor costs us nothing when it changes.** `cursorRule` trims and length-caps it and
nothing of ours reads inside it, so the keyset moving from the numeric id to the uid and the created
date is a backend change with no frontend counterpart.

**That prediction held, and the one place it did not was wording.** The backend moved the keyset to
`(timestamp, uid)` and marked the new shape `v2`, which retires every cursor outstanding. No type,
parameter or response field moved, nothing needed migrating, and the cap held: a `v2` cursor of a
microsecond timestamp and a UUID is 88 characters, and the worst case `UID_MAX_LENGTH` permits is
126 against a cap of 128. What the change did expose is that only the two trails worded a refusal,
where the task history fell through to the generic failure line, so `pageFailureMessage` moved to
`api/page-failure` and takes the noun of whatever was being paged. **The margin on the cap is two
characters**, which is thin enough to be worth knowing and was left alone: it is a bound on a hidden
field rather than a claim about the format, and a longer uid or a timestamp carrying nanoseconds
would cross it.

**The newest round is read from the page, and the backend does not pick it the same way.** The
history orders `(dateCompleted, uid)` and the FE calls its first row the newest, where the undo
endpoint's own latest breaks that tie on insertion order, deliberately, so that a sweep writing off
several rounds at once takes back the last one written rather than an arbitrary one. We cannot agree
with it: the row id is exactly what this change stopped publishing. So two rounds of one task
sharing a `dateCompleted` to the microsecond can put the undo press on the wrong row, which answers
`TASK_COMPLETION_NOT_LATEST` and is already phrased. Left as it is rather than asking the backend
for the verdict: only `TaskMissSweeper` writes rounds in a batch, it calls the clock afresh for each
one with a row insert and an audit write in between, and the press fails safely rather than undoing
the wrong round.

### What the devices screen offers, and what it refuses to

Five operations exist on the backend and all five are worth exposing: rename a device, end one
device's session, remove a device, end every session, remove every device. The bulk delete was not
always there, and the screen deliberately did **not** fake one by looping `DELETE /{id}`: a
half-failed loop leaves a mess nobody can see, and removing the current device partway through would
end the session before the rest of the loop ran. `DELETE /api/devices` now exists and revokes by
user in one statement.

**Removing every device ends this session, and the action says so by leaving.** The backend revokes
every refresh token on the account, this browser's included, so the cookie is already worthless: the
action clears it and redirects to `/login?signedOut=devices`, its own notice rather than the
sign-out-everywhere one, because "every device is removed" is a different sentence from "you are
signed out". It reads no session first, unlike sign-out-everywhere, whose request body needs the
refresh token.

**One component owns both account-wide buttons.** Each confirmation replaces the footer row it was
pressed from, so two independent components would let one render its question behind the other's.
`AllDeviceActions` holds a single `asked` state, which makes "only one question at a time" a
property of the type.

A dead session dims its row but **keeps its Remove button at full strength**, since that is exactly
when removal is useful. Its sign-out button disappears, because ending a session that has already
ended does nothing.

**Ending this browser's own session has to clear the cookie.** The backend revokes refresh tokens
and nothing else, so the access token sealed in our cookie keeps working until it expires, which in
dev is a **year**, and the screen would cheerfully report you were still signed in. The action asks
the backend which row is the current device and, if it is the one being ended, clears the session and
redirects. Asking the backend rather than trusting a hidden form field means a tampered field cannot
sign anyone out, and an unreadable answer is treated as "not ours", because wrongly logging someone
out is worse than wrongly leaving them in. The same check covers removal, which also answers "what
if the list empties": the only device you can remove last is your own.

The one slot below the heading renders **one of three exclusive states**: the load failure, the
empty list, or the rows, as an `if`/`else if`/`else` assigning one `ReactNode`, which is what
`DeviceRow` already does for its own controls.

Unlike ordinary logout, which swallows a failed revoke, **sign-out-everywhere reports failure**.
Someone pressing it believes every other session is gone, and a silent failure would leave them
believing it wrongly.

### Renaming a device edits in place, and the page stays the source of truth

A device's detected name is whatever the user-agent parser made of it, so renaming is the one way to
tell two identical browsers apart. The name and its pencil are a single button, because two targets
for one intent is two chances to miss on a phone, and the button carries the 44px the row's text
line does not.

**The editor's open state is derived, not stored.** Lint forbids `setState` inside an effect, so
there is nothing watching for the save to answer. Instead the component remembers which action state
it opened with, and is open only while that is still the current one: an answer arrives as a fresh
object, which closes the editor by itself. The same trick the appearance picker uses for a refused
theme.

**The draft is never the truth.** The row renders the label the page read, so a successful save shows
the new name through `revalidatePath` and a refused one still shows the old, with no second copy to
reconcile. That is why the action hands back only whether it worked.

**A press outside aborts, through one `onBlur` rather than a document listener.** Focus leaving the
form is exactly the signal wanted, and a click on something unfocusable reports `relatedTarget` as
null, which counts as outside. The catch is Safari, which does not focus a button on press: without
cancelling `mousedown` on Save, the field would blur and abort the edit before the click reached the
button, so the save would silently do nothing on that one browser.

### Settings is grouped, and each section is a route

The sections split along a real line: **Preferences** holds appearance, language and notifications,
**Security** holds the password, the connected accounts and the devices, and **Account** holds what
ends the account. One list in `sections.ts` feeds both the desktop rail and the mobile index, so the
two cannot drift, and each section stays a real route that deep links.

Preferences sits **first**: it is the harmless group, the one people come back to, and settings
should not open on a lock. Account sits **after** Security while deactivation is the only thing in
it, because a group with one destructive link has no business being the first thing settings offers.
Nothing is called "Security" at page level, since that word names the group: the pages are
**Password**, **Connected accounts**, **Devices and sessions** and **Deactivate account**.

### Changing a password without losing the session

`POST /api/account/change-password` verifies the current password, and the backend answers a wrong
one with **401**, the same status an expired token gets. Our rule is that a 401 ends the session, so
as written it would have signed someone out for a typo. `serverApi` therefore takes
`credentialCheck: true`, which keeps the 401 an `ApiError` for the handful of endpoints that verify
something from the request body. Opt-in rather than a general relaxation: everywhere else, a 401
really is the session.

**Which of the two it was is in the envelope's code, and the action has to read it.** These
endpoints answer 401 for a refused password *and* for a session that has died, so
`credentialCheck: true` buys the chance to tell them apart but does not do the telling.
`PASSWORD_INVALID` is the password; a 401 carrying no code is not, and must not reach the field.
Branching on the status alone, which is how this started, showed "current password is incorrect" to
someone whose session had merely expired.

**The backend gates all three credential changes on the second factor, and the wire field stays
optional.** `requireSecondFactorIfEnabled` runs on change-password, set-password and deactivate: an
account with a factor on has its call refused with `TWO_FACTOR_CODE_INVALID` when no code rides
along, and an account without one has the field ignored. Whether a code is required is therefore not
a property of the form data but account state, and the page is what reads it. So the three schemas
accept an empty code and the strict check lives in the component, which is handed `twoFactorEnabled`
beside `passwordSet`. Reading the state inside the action instead would cost a second round trip and
still race the person turning the factor off in another tab.

**Two traps came with it.** `setPassword` had no `credentialCheck: true`, because until then it
verified nothing from the body; a mistyped code would have been read as a dead session and signed
the person out. And `CodeInput` submits its own form once six digits are in, which walks straight
past a disabled button, so the deactivate confirm had to refuse the submit itself.

Changing or setting a password **revokes every refresh token the account holds**, this browser's
included, and the backend then issues a fresh pair for the device the `X-Device-Id` header names.
Two consequences the UI cannot skip. The pair has to be sealed into our cookie, or the session we
are standing in is already dead. And the device headers have to ride along, or the backend resolves
a device it has never seen, writes a new row, and emails a new-sign-in notice for the browser the
person is sitting at.

**Which of the two happened has to come from the action, because the flag the form renders from
moves.** Both calls revoke every other session, so both notices say so, but only one is a change.
The notice read `passwordSet`, and `revalidatePath` turns that flag on as the action returns, so
setting a first password announced "your password is changed" for a password that had never existed.
The action now reports `done: "changed" | "set"`. The general shape: a success message must not be
composed from state the same action just moved.

**Linking Google needs a nonce on a page you reach while signed in.** Proxy minted one only on
`/login` and `/register` and deleted any leftover on every signed-in request, so the connected
accounts page is now the one signed-in response that keeps its nonce. Nothing else changes: the page
gets only the hash, and the action sends the raw value.

The backend verifies the Google token, the nonce and that Google says the mailbox is verified. It
does **not** check that the Google address matches the account's, so the copy does not claim it
does. Unlinking is refused when no password is set, because Google would be the only way back in.
The UI does not offer the attempt and then relay the refusal: it says to set a password first, which
is the thing that would make unlinking possible.

**Deactivation asks for the password in place**, in the same confirm-in-place pattern as removing a
device, because that password is also what the backend re-authenticates with. A Google-only account
has none to give and is confirmed by the session alone. Afterwards every session is gone, so the
action clears our cookie and lands on `/login?deactivated=1`.

**Editing the profile reposts the whole record, because `PUT /api/users/{uid}` is a full replace.**
It requires `email`, which is not editable anywhere, so the form carries the stored address and the
`photoUid` the account already holds and sends the record as it will then be. The subject comes off
the session rather than the form: only the subject may write a picture, so an admin editing another
account must omit the field.

### The account's document grew a zone, and omitting a field clears it

`PUT /api/user-settings` sets every field from what arrives, so the two the backend added,
`timeZone` and `tzDeviceFixed`, are cleared by a save that leaves them out. Both are optional on
the wire, so there is no 400 to notice: changing the theme or the language simply wiped a zone
somebody had set. Every caller now sends all four, which costs nothing, both screens already
spreading the read they made.

**The stored zone is not a preference on its own.** With `tzDeviceFixed` false it is only the last
zone this account was seen on, kept current so the notification sender always has a real one to
render in. Reading `timeZone` without the flag beside it would therefore treat a drive-by value as
a choice, which is why the two are documented as a pair and never used apart.

**Keeping it current rides on the read the probe already makes.** The alternative was recording it
at sign-in, which would have touched all four token endpoints, three of them public, for a value
that goes stale the moment somebody travels. So `SettingsProbe` compares the stored zone against
the browser's **live** one and PUTs only where the flag is false and the two differ. Live rather
than the cookie's, because on a first document `tasklean_tz` has not been written yet and reads as
the UTC fallback, which would store UTC for everybody whose first page load this is.

### One probe owns the zone cookie, because two of them fought

`ZoneProbe` wrote the browser's live zone into `tasklean_tz` whenever the two differed, then
refreshed. That was right while the cookie was only ever the browser's own. It stopped being right
the moment an account could pin a zone: for a pinned reader the two **always** differ, so the two
probes overwrote each other document after document, each refreshing, and the page never settled.

The fix is not a guard, it is that the question has one answer. `SettingsProbe` already read
`/api/user-settings` on every document, which is where the pin lives, so it now answers with the
zone to draw in as well as the theme: the stored one where `tzDeviceFixed` is true, the browser's
otherwise. No new call, no second refresh, and `ZoneProbe` is deleted rather than taught about the
flag it could not see.

**The refresh is still gated on the cookie having landed**, which was `ZoneProbe`'s own rule and
survives for its own reason: a browser blocking cookies would otherwise reload for ever.

### What a settings screen says about its own draft

Six forms hold a draft, and each used to answer differently: a success notice here, nothing there,
a line inside the card on the notification screens that shoved 25 rows down the moment a switch
moved. `SaveStatus` is the one line, on the screen's own title row.

**It reserves no height.** A line of its own under the heading cost 44px of empty space on every
visit, which is a permanent price for an occasional message; on a title row the `h2` sets the
height and the pill fits inside it. It takes the right-hand end, beside the save where one shares
that row. **Two auto margins in one flex row split the free space between them**, so the pill and
the save are one right-aligned box rather than two independently pushed children.

**The form owns the heading.** The status is client state and the heading was a Server Component's,
so a page that wrapped the form could put nothing between the title and the card. Passing the
heading down was already how the notification screen did it; now all six do.

### A dirty flag cannot be cleared by an answer it did not cover

Gating the save on there being something to save turned up a real defect in the two picture forms.
A boolean cleared on any successful answer: edit, press save, type one more character before it
lands, and the answer reported **Saved** over that keystroke and disabled the press that would have
saved it. The edit was stranded with nothing on screen admitting it.

Counting is what fixes it. Each change bumps a counter, the submit records the counter it sent, and
a success marks only that one saved; anything typed since leaves the form dirty. The other four
screens need none of this, comparing their pick against the value the action answered with, which
is a derived flag that cannot go stale.

**`edited` could not serve either**, though it already tracked every change: it clears on *every*
answer, refusals included, because its job is the separate rule that a backend complaint stands
until the field is edited. A refused save would have read as clean.

**The first fix was a ref, and lint was right to refuse it.** The block that reads the answer runs
during render, where React forbids reading a ref. State is the better answer anyway, since it puts
these two forms on the same footing as the four that derive theirs.

### A group's clock is required on every write, and only one caller may choose it

`GroupRequest.timeZone` is `@NotBlank` on create and update alike, the body being the whole group.
That makes it a hard break rather than a feature: without it, creating a group and editing a name,
a description or a picture are all 400s.

**Creating reads the cookie, not `Intl`.** The create form works with no JavaScript, so a hidden
field the browser fills would post empty and be refused. `readTimeZone()` is already server-side
and already validates through `Intl`, and its UTC fallback is only reachable on the very first
document, before `SettingsProbe` has written anything.

**Editing echoes, and must never resolve.** An admin renaming a group from abroad would otherwise
move the whole household's clock, which is the one thing a rename must not do. It is a hidden field
beside `photoUid`, which is there for the same whole-replace reason.

**A group whose read carried no zone draws `LoadError`.** The column is `NOT NULL`, so this should
not happen, but the two alternatives are both worse: guessing moves the household, and posting an
empty string fails at the backend with no field on screen to attach the message to. The precedent
is the group's own notification settings, which refuses to guess a missing `myMemberUid`.

**The echoed field is not a field a reader types, so the schema is split.** `validateEditGroup`
runs on the component's live state, and a required `timeZone` would have reported an error against
a control that does not exist. The typed fields validate live; the full schema parses the post.

### Concentric radii, and the step nothing was using

A rounded child inside a rounded parent reads wrong unless `inner = outer - padding`. The reason is
geometric: the two corner arcs only stay parallel where they share a centre, so any other inner
radius makes the gap between them vary exactly at the corners, which is where the eye checks a
border for evenness. Walked numerically on a 12px panel with 4px padding, the gap runs 2.34-4.00px
for a 4px child, 4.00-5.66 for a 12px one, and a flat 4.00 for 8px.

**The scale is 4 / 8 / 12 / 16 / 24, so the sum often lands between two steps.** 24 less 4 is 20 and
12 less 2 is 10, and neither exists. Rather than grow the scale for one rule, a child takes the
nearest step **below** the ideal, which is always the smaller error, and the residual is recorded
rather than hidden: a menu row in a `rounded-xl` panel is 1.66px out and cannot be better without a
20px token DESIGN.md does not have.

**`rounded-base`, the 8px step, had never been used anywhere**, with the app jumping 4 to 12. That
is most of why nested panels drifted: the correct answer for the commonest case, a 12px panel with
4px of padding, was a token nobody reached for.

Two exemptions are worth stating, because they cover most of the app. **A pill is exempt**: its
radius is capped at half its height, so a `rounded-full` child of a `rounded-full` parent is
concentric for free, which is what the segmented tracks rely on. **A child that never approaches a
corner is exempt too**: at 24px of padding inside a 24px radius nothing reads as concentric, so the
rule is moot rather than broken.

### 418 zones, and why the list is not shorter

The backend publishes no list at all: it stores a `VARCHAR(64)` and checks membership in
`ZoneId.getAvailableZoneIds()`, so producing the options is entirely ours. It also refuses an
offset outright, and says why in `TimeZoneValidator`: an offset cannot say when the clocks change,
which is the defect a stored zone exists to fix.

**A shorter list was measured and rejected, twice.** The obvious shortcut is to offer offsets
rather than cities, since so many read alike. **They only read alike today.** 46 zones report
UTC+01:00 in January; by July 13 of them are still +1 and the other 33 have gone to +2. So a
Ljubljana household that picked a `(UTC+01:00)` row naming some other city has a one-hour error for
half the year, and nothing on the screen would ever say why.

Grouping by the winter and summer pair instead collapses 418 to 57, which survives a year and not a
decade: Mexico dropped DST in 2022, Chile moves its dates, Morocco shifts for Ramadan. It also
means electing one city per bucket, so the stored value visibly disagrees with where the household
lives. A zone is a set of rules reaching backwards and forwards; an offset is a reading taken on
one day.

**So the list stays whole and the common path never opens it.** The browser already knows the
answer, so `Use my zone` is one press under the picker and the 418 are an escape hatch. The whole
grouped, labelled list is 25.5KB raw and 4.6KB gzipped on one admin-only page, which is less than
an icon.

**A native `<select>` was built first, and replaced.** It was chosen for three reasons, and only
one of them survived contact. Free type-ahead over 418 rows was the real argument, and a search box
simply beats it: native type-ahead matches from the start of a label, so Ljubljana needs `l-j-u`
typed quickly, where a box finds it from any fragment and shows what matched. Correct screen-reader
handling of a long list is real, but it is work rather than risk, `LocaleSelect` already running the
listbox contract. Saving with no JavaScript is the weakest: the picture field on this same form is
already JavaScript-only, and a hidden input keeps the group's own zone posted, so a no-JS save still
works and only changing the zone does not.

The cost was flagged when it was chosen, that it would not look like our other dropdowns, and that
cost is the open list: the panel is the OS's and no stylesheet of ours reaches it. **Restyling the
closed field was tried and was not enough**, because what stands out is the part we cannot touch.

So `ZoneSelect` is ours at both ends: the trigger wears the text fields' paint, and the panel holds
a search field over a `role="listbox"` grouped by region. The search reads the IANA name as well as
the label, so Kiev finds Kyiv, which the native list could not do either. It opens on the zone
already held and scrolls that row into view, since arrowing through 418 rows is useless otherwise.

**The labels correct ICU, the values do not.** `Intl.supportedValuesOf` returns canonical names,
and ICU's canon still says `Europe/Kiev` and `America/Godthab`, so a Ukrainian admin searching for
Kyiv would find nothing. `zone-renames` fixes eleven of those as display text only; the value
posted stays the name the browser gave, which Java accepts either way, so nothing depends on our
map being complete.

### A zone change keeps the times, and the backend's default is the other way

`keepTaskTimes` asks what should happen to tasks already due, and the two outcomes are the same as
they always were: `true` keeps the times they read at, absent keeps the moments and shifts every
displayed time. **Only the mechanism inverted** when due dates became civil values: keeping the
times used to need a rewrite and now needs nothing, so the work moved to the other branch. The flag
itself did not flip, which is worth stating because a handoff said it had.

**We never rely on the absent default.** V46 left every group on UTC, so the overwhelmingly common
change is an admin correcting that, and for them a task typed as 20:00 means 20:00 on the clock
they are setting. Shifting all of them by the offset is the opposite of the correction. So the form
sends `true` unless the admin says otherwise, through a hidden field while the zone has not moved
and a radio pair once it has.

`flagRule` could not serve: it reads any non-empty string as true, so the radio posting `"false"`
would have come through as yes. `keepTimesRule` reads an explicit no and treats everything else,
absence included, as yes.

**The question is asked as a track, and answered by arithmetic.** A stacked pair of radios with a
sentence each was tried first and read as a form nothing else in the app looks like, and its wording
had to carry the whole consequence: "every task's time shifts by the difference" is true and tells
a reader nothing they can picture. So the choice is a track, the shape `PriorityPills` and the view
picker already use, and the consequence is **computed** beside it from the two zones actually
picked: `20:00` becomes `08:00`, and where the move crosses midnight it says so. That is the one
thing prose could not do, because the answer depends on the pair.

**The two words read backwards from the only seat that matters, and the fix was the example rather
than the words.** A board draws a timed task on the reader's own clock, and keeping the household's
clock time is exactly what moves the moment, so an admin whose own zone is not the one moving
watches their board do the reverse of what they just chose. Measured on the real stack: a Ljubljana
household moved to London with `Keep times` took a 22:00 task to 23:00 on the admin's own screen,
and `Shift times` left it at 22:00. Both answers are correct, and a flatmate standing in London sees
precisely what the words promised; the admin correcting a zone from home does not. `The clock time`
and `The exact moment` were tried and dropped: they name the mechanism exactly and nobody speaks
that way, where `Keep times` is what a person would say. So the words stayed and **the example says
both frames**: what the household's clock will read, then `On your own clock it moves to 21:00`
where the reader's zone differs from the new one. The other alternative was to draw timed tasks on
the household's clock, which would have made one sentence enough, and it was rejected: a flatmate
away from home is the case the conversion exists for.

**Both lines come out of one instant.** `example()` works out the moment the task will be due at,
once, and reads it in each zone, so the two sentences cannot contradict each other; naming the
times also retired the gap in words, `1 hour earlier` saying less than `20:00` beside `21:00` does.

**It is about due times, not about tasks already overdue**, which an earlier label got wrong. The
shift reads `findDatedOpenInGroup(..., OPEN)` and drops anything without a `dueTime`, so it touches
every open task carrying a time and nothing else: a task due on a day with no time never moves, and
a completed or archived one never moves. **No task it moves records the move.** Only the group's
own entry carries `keepTaskTimes`, which is the right trade at 200 tasks, but it means a wrong
answer here leaves no evidence on the task itself.

### The theme is the account's, and the cookie is this browser's copy of it

`GET`/`PUT /api/user-settings` store a theme and a language per user, so the choice follows the
person to any browser they sign in from. That creates the one problem worth solving carefully: a
render cannot wait for an API call before the first paint, and a theme applied after the paint is a
flash of the wrong one.

So the theme is **cached in a cookie**, `tasklean_theme`, and the root layout reads it and writes
`data-theme` on `<html>`. No client JavaScript is involved, so the scheme is correct in the first
byte of HTML and correct with scripting off. `startSession` fills the cookie at every sign-in and
**always writes it, even when the read failed**, so a shared browser never keeps painting the
previous account's theme. The API stays the authority; the cookie is a cache.

**A cache nothing refreshes is a bug, and this one was reported as one.** Saving the theme on one
device left the other painting the old scheme while its own settings form showed the new value: the
form reads the API, the paint reads the cookie, and nothing reconciled them. Three fixes were on the
table. The root layout could read the API whenever there is a session, which is exact and puts a
blocking call in front of the first paint of every page, the thing the cookie exists to avoid. Proxy
could re-read, being the one place on the navigation path that can both call the backend and write a
cookie. Or the browser could spot the mismatch after the paint and correct it.

**Proxy re-read it for a time, and the cost turned out to be the whole page.** That version had no
trust window, deliberately: a marker cookie held for five minutes was tried first and `writeTheme`
set it at sign-in, so the blind window covered exactly the five minutes after signing in on a second
device, which is the only moment anyone compares two devices. It shipped and the reported symptom did
not move. What replaced it read on every request ending in a document and was correct, but the read
is `await`ed before `NextResponse.next()`, so **every hard page load paid one serial API call before
Next began rendering at all.** Measured on staging, that is around 150ms in front of everything, plus
one more request against a 0.1 CPU backend, and it sat above all the work done to stop layouts
blocking their own children. The scheme was right on arrival and the page was late.

**So the check moved after the paint, and the browser corrects it.** `SettingsProbe` sits in the
signed-in shell and calls `syncSettingsAction`, which reads `/api/user-settings`, compares it against
the cookie and answers with the theme only where the two disagree. The probe then writes
`data-theme` on `<html>` directly. The frequency is unchanged, since the probe mounts once per
document exactly as Proxy read once per document, and a soft navigation does not remount the shell.
What changed is that none of it is in front of the render.

**The price is a flash, and it is paid only when the theme actually changed elsewhere.** On the
common path the action answers null and nothing moves. On the rare path the reader sees the old
scheme for one round trip and then the right one. The old arrangement paid 150ms on **every** load to
prevent a flash that can only happen after a change on another device, which is the trade that was
got backwards. A failed read still keeps the cached colour, so an outage costs a stale scheme and
never a navigation.

**The attribute is written from the browser because nothing else can reach it.** `data-theme` sits on
`<html>`, above every route, and neither a Server Action's re-render nor an RSC payload touches a
document's own attributes. `paintTheme` is therefore shared rather than duplicated: the appearance
form already repainted this way while waiting for its own save, and the probe does the same thing for
a change made somewhere else. `router.refresh()` would not do, for the same reason Proxy had to write
onto the request rather than only the response.

**The dark palette is still written once.** `globals.css` declares the condition as a
`@custom-variant dark` with two branches, the OS preference unless `data-theme="light"` overrides
it, and the explicit `data-theme="dark"`. The token block sits inside `:root` under `@variant dark`,
and Tailwind emits both branches from that one source, so every `dark:` utility resolves through the
same variant and the logo swap follows a chosen theme too. Duplicating fifty token values to support
an override would have broken the rule that each colour is defined once.

Four `swatch-*` tokens are deliberately **not** redeclared in the dark branch: the picker's squares
have to show what light and dark look like while wearing whichever one is active. The four
`google-*` tokens are fixed for a different reason, being Google's brand colours rather than ours. A
logo our scheme recoloured would stop being the logo. They are tokens rather than hex in the SVG
path only so the rule that colours live in `globals.css` survives having a vendor's palette in the
tree.

**The picker is three submit buttons, not a radio group with a save.** A `name`/`value` pair on a
submit button is ordinary HTML, so one click saves with or without JavaScript and there is no second
control to explain. The repaint happens in the click handler rather than waiting for the answer,
because `data-theme` lives on `<html>`, above this route, where a Server Action's re-render cannot
reach it; a refused save puts the saved theme back. `generateViewport` reads the same cookie, or an
explicit choice would leave the browser chrome painted by the OS while the page disagreed.

**The PUT replaces both fields.** Appearance and language are separate pages editing one field each,
so each action reads the current pair and sends the other value back unchanged. Reading before
writing costs one call and is always right; a hidden field carrying the other value would silently
overwrite a change made elsewhere.

**Language is stored, and nothing is translated yet.** The backend offers `EN`, `DE` and `SL`, the
page saves the choice, and `<html lang>` stays `en` on purpose: a `lang` the copy does not match
tells a screen reader to pronounce English in German. Translating the interface is its own phase,
and the saved preference is what it will read.

### The notification settings screen writes every row, on purpose

`GET` and `PUT /api/notification-settings` hold, per account, which of the 25 configurable events
reach somebody by email and by push. The backend resolves a switch narrowest-first: the event's own
override, then its entity's, then the channel's, then the catalog's default. Each of the first
three is a nullable pair, so three levels can each say yes, no, or nothing at all.

**The screen does not use that shape, and that is a decision rather than an oversight.** Its
switches are two-state, so there is no way to express "nothing at all" at a parent, and a reader who
cannot see the difference between off and unset should not be given a control that stores one. What
the screen edits instead is the **resolved grid**: 25 rows by two columns, seeded from the `events`
the response already worked out, and a save writes all 25 as event overrides. That resolves to
exactly what was on screen, with no precedence logic written here at all.

**The cost is a document that is never sparse.** A default the backend changes later reaches nobody
who has saved. The alternative was to send only the cells that differ from the default, which keeps
it sparse but means encoding "email off, push on" on this side: backend knowledge, restated, able
to drift silently and with nothing to catch it. Checked rather than assumed: all 25 configurable
events ship that same pair, and all 25 are eligible for both channels, so no column is ever dead.
Trading a stale default for a fact we cannot keep honest was the worse bargain.

**A switch standing for several is a bulk press, not a parent override.** Writing a real entity
override would have been faithful to the contract and wrong on screen, because an event override
beats it: turning off "Tasks" would visibly leave a row that had been touched still on. Setting
every row under it instead is what the control appears to do, and it is what it does.

**A parent whose children disagree is mixed, which is a checkbox's own `indeterminate`.** Not a look
of ours: set on the input, it announces as mixed without a `role` or an `aria-checked` of our own,
which is the same reason a tickbox here is a real checkbox rather than a button wearing the part.
`SwitchTrack` grew a third position, centred, for it. Pressing from mixed turns the group on, which
is the predictable direction: the mirror rule would make the most destructive press the one whose
starting state is least clear.

**Every row the screen drew is carried as its own hidden field, and that is load-bearing.** A
checkbox that is off submits nothing, so a row off in both columns appears in neither list. Without
the field the save would leave it out, the backend would fall back to the catalog, and its push
would quietly come back on: the one bug in this design that would look like the backend's.

**The quiet hours are a card above the grid, sharing its one save.** The PUT rebuilds the document
from what arrives, so the window has to ride on every save whether or not anybody touched it, and
switching the card off posts two blanks rather than nothing: that is how a window is cleared.
A card of its own rather than a row of the table, because it is the one control on the screen that
is not per event and not per channel, and a reader needs to see where it ends and the 25 rows
begin.

**The two refusals are headed off in the schema as well as at the backend.** One end without the
other and the two reading the same both come back with a code, and both are reachable by hand, so
the schema refuses them where a field can be blamed. Order is not among them: the window may cross
midnight, which is what 22:00 to 07:00 is for, so nothing of ours compares the pair.

**The rule that carries a time still does not check its format**, and the picker is why it now
matters more rather than less. No test on either side pins what Jackson serialises a `LocalTime`
as, and the picker matches on the string, so the day it grows seconds a stored window would draw
as nothing picked. The read normalises to `HH:mm` on the way in; the rule stays bounded, not
parsed, since a check of ours refusing a legitimate shape would wipe stored hours.

**Cadence is on the response and on no request field at all**, and its enum has one value, so there
is nothing to build. It is typed on the wire and left alone.

**Reset is the only way back to the defaults once somebody has saved**, which is a direct
consequence of writing every row. It sends an empty `events`, which the backend stores as nothing:
"never configured" and "set back to the defaults" are one state there, so this screen cannot tell
them apart either and does not try. It is neutral rather than red, like Archive, since nothing is
lost that cannot be chosen again.

**The switches are sized by whether they stand for others**, not by where they sit: 44px for the
pair over everything and for a section's own, 36 for a row's. Two sizes rather than one is what
makes a glance down the card say which level a switch belongs to, where a column of identical ones
made the section rows read as more events. Three were tried first and dropped: at the third step
down, a row's switch read as disabled rather than as smaller. The press around each stays 44px, so
the hierarchy costs no target.

**What the save is up to is drawn inside the card, in the space the headings leave.** As a notice
above it, the unsaved reminder appeared the moment a switch moved and pushed the whole grid down
with it, which is the one thing on this screen a reader is looking at. The space beside the two
columns is empty by design and is exactly where a reader's eye already is, so it goes there. It is
still a `FormNotice` rather than words of its own: the tone is what a reader reads first, orange
while something is unsaved and green for what the last save did, and one component is what keeps a
success and a failure from drifting apart. The error keeps its notice above the card, being the one
answer that should interrupt.

**The pair over everything carries a tally per column.** A switch standing for 25 others can say on,
off, or that they disagree, and `20/25` is the part it cannot. It is `aria-hidden`: the switch's own
name already says what it is over, so the digits are for the eye alone. It sits beside the heading
where there is room for it and under the switch where there is not, which is a phone: the column is
3.5rem there against 6rem from `sm`, and 3.5 is a 44px switch with nothing to spare.

**The top of the card is one grid, not two rows, because the notice must not change its height.**
The notice is taller than the switch beside it, so as a row of its own it grew the band by its own
height the moment a switch moved, which is precisely the shifting it was moved here to stop. It
spans both rows of one grid instead, so the band measures the same whether anything is being
reported or not: 73px from `sm`, 88 below it. Measured both ways at five widths.

**The save is drawn twice on a wide screen, and that is why the heading is a prop.** The list is
25 rows and the pane scrolls, so a reader who flips a switch at the top had to travel to the
bottom to keep it. From `lg` a compact save shares the heading's own row, which means the form has
to lay that row out, which means the page hands it the heading rather than drawing it above. The
page still draws it itself where the read failed, since there is no form to hand it to. Both
presses are submits of the same form, so Enter still saves and the two cannot disagree about
whether there is anything to save.

**It is two presses dispatching the action, not a form, which is what keeps Enter on a save.**
It belongs under the card and above the save, and a form cannot nest inside the grid's, so it was
either a form of its own somewhere else on the screen or no form at all. A submit button there
would be the first in the document, which implicit submission picks, so Enter on a switch would
have reset the screen. Two `type="button"` presses calling `formAction` with a payload they build
answer all of it: never a submit, free to sit where they belong, and one `useActionState` with one
notice. The cost is that the reset stops working without JavaScript, which is nothing it had:
revealing its question was already client state. **It covers the grid alone**: it carries whatever
window the card is holding, since the PUT clears what it is not sent whichever branch ran, so
putting every switch back does not silently throw away the hours somebody set.

**Nothing on this screen quiets the bell.** In-app is not a channel, and the row is written before
any channel is consulted, so a reader who turns everything off still sees the badge. Said once,
behind the heading's own (i), because the alternative is somebody concluding the switches are
broken. The push column carries its own (i) for the same kind of reason: it is on by default for
all 25 and undeliverable until a device allows it, which is not a state any switch can show.

**The page edits a draft and saves it in one press.** Every switch is a real checkbox holding its
own state, Save posts one list of event names per channel, and the action sends the lot. The first
design of the screen this replaced saved on each press, which was one call per switch: cheap to
write, expensive to use, and impossible to change your mind in. A reminder appears the moment the
draft differs from what is saved, and a refused save keeps the draft.

**This save reads nothing, before or after, and revalidates nothing.** The form carries every row,
so there is no missing value a read could supply, and the PUT answers with the backend's own
resolution. `revalidatePath` would add a fetch and nothing else: the route is dynamic because it
reads the session cookie, `request()` sends `cache: "no-store"`, and a dynamic segment is stale in
the client router cache the moment it lands. The price is that the grid is written whole, so a
change made on another device since this page loaded is replaced by what the person in front of it
chose, which is the behaviour a Save button promises anyway.

**The column switches are the same control as the rows.** Each sits at the head of its channel, is
on while anything in that column is on, and turning it off empties the column in the draft. They are
the one control that needs JavaScript: everything else works with scripting off, because checkboxes
and a submit button are what the form actually is.

**Sections are collapsed until they are opened.** Each group is a `<details>` card, so hiding and
showing costs no state and works without scripting, and a closed one still reports how many of its
types are on per channel. Every type names its section in a `Record`, so a type added later fails to
compile until it has one rather than quietly falling off the page.

**The matrix is keyed by our own list of types, not by the response.** The backend promises all four
entries, but no field in the spec is `required`, so the rows are built from our enum and each takes
the entry that matches or the backend's own default. A missing row is then impossible rather than
handled, and a type we do not offer is ignored instead of rendered blank.

**Per-group notifications landed as the cheap version this section predicted.** The guess here was
that the worthwhile eighty percent is one mute-this-group flag on the membership rather than a
nullable `group_id` on every settings row with a three-level resolution to explain, and that is
what the backend built: `GET`/`PUT /api/group-members/{memberUid}/settings` carries a list of muted
event names and nothing else. A mute is checked **before** the account document and carries no
channel, so it silences both at once and cannot be argued with by an account-level switch.

**That asymmetry is what the group's own screen has to show.** It can draw the same frame as the
account's, but only one axis of it is writable: the email and push columns there report what the
account resolved and the single control per row is the mute. The screen is phase 4; until it is
built the group's card is a disabled control pointing at the account's page.

### A group's own settings are the same frame with one axis

A group stores silences and nothing else. The document is a list of event names with no value that
could switch anything back on, so "a mute can only narrow" is a property of the shape rather than
a rule either side has to enforce. One axis means one switch per row, and it reads **Notify**
rather than Mute so that on means the same thing on both screens: a reader who has just set their
account up does not have to invert everything to silence one group.

**The two channel columns are read-only, and that is the cost of one read.** The response resolves
`account AND NOT muted`, which is what lets the screen show what will really arrive without
reading the account's settings as well. The price is that for a row which arrived silenced, the
account's own value is not in the response, so lifting that silence in the browser cannot predict
what the columns become. They therefore report what arrives **now** and correct themselves on
save, the PUT answering with the new resolution, and the unsaved notice is what says the switches
have moved on. The alternative was two reads and combining them here, which is precisely the
precedence the backend keeps so it cannot drift.

**There is no reset press, because the switch over everything is one.** On the account screen a
reset means storing an empty document, which is a different state from every row written out. Here
unmuting everything *is* the empty document, so a second control saying the same thing from the
other end would be the only press on a screen of switches.

**The endpoint is the membership's, so the group read pays for it.** `isSelfMember` guards both
calls and takes a membership uid, which `GET /api/groups/{uid}` already carries as `myMemberUid`:
a roster read would be a second call for one field. It is optional on our type, as every field is,
so a response without one draws the failure rather than calling with a guess. A 404 is then that
membership having ended rather than a group that is gone, the lookup being scoped to the caller's
own active rows.

**The form posts every row it drew, for the same reason the account's does.** A switch that is off
submits nothing, so the silences are the rows the form named less the boxes that came back.
Without the hidden fields, a row silenced in the browser would simply be absent from the body and
the backend would read that as unsilenced.

**A phone carries all four columns, and the headings pay for it rather than the names.** Reading
the pair out under every name was tried first and the words came out 25 times, which read as noise
rather than as a label. The words are said once instead, in the band, with the two heading cells
spanning it and sitting at its foot beside the tally: that is the only line with room for them, and
it leaves the switch and the name exactly where they were. The room comes from the headings being a
step quieter than Notify and from columns sized to their contents rather than to a round number.

**The three marks are a tick, a half-filled disc and a dash**, which is the shape vocabulary a
container runtime uses for all, some and none of a set. Shape rather than strength, because a mark
that differs only in weight or opacity conveys nothing to a reader who cannot compare two of them
side by side, and a section row is often the only one on screen.

**The heading hosts the save, which is why the form renders the section.** `SettingsSection` owns
the heading on every group settings screen, and a control in that row has to be inside the form it
submits, so the form renders the section rather than the page doing it. The section is told `bare`
there: the grid is already a card, and a second one around it insets every row and reads as a box
inside a box.

### The bell reads what the settings screens cannot reach

In-app is not a channel. `NotificationChannel` is `{EMAIL, PUSH}`, and `NotificationDispatcher`
writes the in-app row **before** any channel is considered, with a comment saying so. So every
notification lands in the bell whatever a reader turns off, and the only thing that quiets anything
is a group mute, which is checked before the account document and carries no channel, so it
silences both at once and still writes the row.

That has a consequence worth stating plainly: **a reader can turn everything off on both screens and
the badge will still count.** It is the right behaviour, the bell being the record rather than a
delivery, but it is the first thing somebody will call a bug.

**All 16 account notices appear there too**, which is the dispatcher's own choice: "Written for an
account notice too: somebody who deleted the email still finds it here."

#### Sorting the list is a mark, not more words

A reader in three households gets one list carrying all of them plus their account's own notices,
and the obvious fix is to name the source on each row. It was the wrong fix: every one of the 25
group templates already ends "in {group}" and every account one already says "your account", so a
line under the sentence would have repeated what the sentence says, on every row.

What was missing was not information but a way to **sort the list without reading it**. Twenty rows
of grey prose look identical and the group's name is buried at the end of each one, where the eye
has to read to find it. So the answer is a channel the eye catches rather than more copy: a 16px
house for a household and a person for the account, in the column the unread dot used to hold, with
the words in an `sr-only` beside it. Which household it is stays in the sentence, which names it.

**An event the catalog has grown draws no mark.** `notificationScope` answers `null` rather than
guessing, so the column stays empty, which is the pattern the settings screen already set for an
event it has no words for. Guessing would have put a house on an account notice.

**A scope filter was considered and is not ours to build.** `NotificationQueryRequest` carries
`cursor`, `unreadOnly` and `limit` and nothing else, so a third segment beside All and Unread could
only narrow the rows already loaded: "Account" over a page of 20 with 200 upstream would show
whichever account notices happened to fall in that page, which reads as a filter and is not one.

#### Unread is the row, and the hover had to be rewritten for it

A dot beside a sentence is a small thing to find in a list of twenty. Making the row itself carry
the state is the stronger signal, and it comes with a second channel for free: the sentence moves to
`text-foreground` while a read one stays muted, so read rows recede rather than merely losing a dot.
The dot then has nothing left to say and its column goes to the scope mark.

**The hover was the real work.** `ROW_PRESSABLE` carried `hover:bg-muted/60`, so a tinted unread row
would have had its tint swapped for grey under the pointer: two utilities setting one background,
resolved by Tailwind's output order with the class list having no say. The fill now answers for both
states at once in `rowFill`, and `ROW_PRESSABLE` sets no background at all.

Measured over the card in both schemes, which is the only way to know a 10% tint is visible at all:
20 off the card in light and 21 in dark, the hover a further 10 either way. **A hovered read row
lands 9 off an unread one in light**, which is close enough to be worth writing down; the sentence's
own weight is what still separates them, and it is why the weight change is not decoration.

#### A row's own menu is fixed, because the list it sits in scrolls

The three dots offer Open the group, Mark as read and that group's notification settings. That is
not a shortlist drawn from a longer one: it is every action the backend has. `NotificationController`
exposes `GET /summary`, `GET`, `PATCH /{uid}/read` and `POST /read-all` and nothing else, so
mark-as-unread and dismiss could not be built however useful they would be.

Mark as read is the one that earns the menu on its own. A row that leads nowhere, which is
`GROUP_DELETED`, `MEMBER_REMOVED` and the notices about an account that had no session yet, could
previously only be cleared by marking the whole list read, which is an odd price for tidying one
row away.

The panel is `fixed`, which is the part worth recording. `SCROLLER` is `overflow-y-auto`, and an
absolutely positioned descendant of a scrolling box is clipped at that box's own edge: the board's
filter fields met this and answered it by putting their list **in flow**, extending the scroll
content rather than floating over it. That answer does not transfer. A filter field's list is one
line per answer and pushing the fields below it down costs nothing, where a menu of three rows
opened inside a list of twenty would shove the rows under it down by 150px, which is the list a
reader is looking at. So the menu leaves the box instead.

The costs are both real and both paid deliberately. The coordinates are measured off the trigger's
own rect in the press handler, not an effect, so the panel is placed before it paints. And a fixed
box cannot follow the list, so it **closes on a scroll** rather than drifting away from the row it
belongs to, through a captured listener since the scroll is the list's rather than the document's.
It flips above the press where the viewport has under 160px below it, which short screens do reach:
measured at 390x500, 320x568 and 768x600, the last visible row's menu flips and stays wholly on
screen in each.

Nothing in jsdom can see any of that. What the suite pins is the rows the menu offers and the gates
on them; the geometry was measured in a browser at eight screens.

#### Two links to a settings screen cannot share one name

The heading's icon goes to the account's own notification settings and a row's menu goes to that
row's group's. Both read "Notification settings", which is two links with one accessible name
leading to different places, and the test that caught it was failing on an ambiguous query rather
than on behaviour, which is exactly the kind of failure worth reading rather than working around.

So the row's link spells out the group it means and the icon says whose settings it is. And a row
whose group is unreachable draws no settings row at all: the only destination left for it is the
account's screen, which the icon one line above already is, so the menu would have offered the same
place under a second name.

#### The panel is 26rem, and the caret did not have to move

Widening it is one class, because the two halves are anchored to different things on purpose: the
caret hangs off the bell's own 44px wrapper and the panel off the page's gutter, so the panel's
width is not in either calculation. Measured after the change, the caret still lands 70px in from
the panel's right-hand edge at every width from 320 to 1280, which is what makes the panel read the
same on a phone and on a desktop.

#### The press is what reads, not the render

The header reads the badge and nothing else, which is two aggregates, and the first page of twenty
rows is read by the press that opens the panel. The alternative was reading a page per document, so
that every signed-in render paid for rows nobody had asked to see. The measured finding about
staging performance was an eight-call fan-out in the render path, and this would have made it nine.

It also fell out of React's own rules. The compiler refuses `setState` in an effect body, so a panel
that fetched on mount could not be written the obvious way; `ActivityFeed` already takes its first
page as a prop for the same reason, and this follows it. The panel now has **no effects at all**.

**Re-read on every open and nothing on the way out.** A panel reopened ten minutes later showing
what was true when it was shut is worse than a moment's wait, and a press that closes it hitting the
endpoint spends a shared limit for nothing.

#### Polling, not pushing, and only where somebody is looking

Nothing pushes the count. `GET /summary` is capped at 30 a minute and the cap is the account's, not
the tab's, so a reader with six tabs open shares it. One read a minute per **visible** tab is well
inside that, and a badge at most a minute stale is not something anybody notices. A hidden tab does
nothing and one catch-up read fires on the way back, since every tick that fired while it was hidden
returned early.

Thirty seconds was considered and dropped: it doubles the traffic for a delay nobody can feel, and
it is exactly the kind of thing that looks free locally and shows up on free-tier CPU.

**The backend dropped server-side presence**, so the poll is now about the badge alone. It still
stamps `last_used` on a two-minute throttle, which the devices screen reads and nothing else. When
push arrives, the suppression is the service worker's: show unless a visible client is positively
confirmed, failing **open**, because a redundant buzz is an annoyance and a swallowed one is
invisible to everybody including us.

#### The count is the bell's, and the rows are a page of a list

This was a bug before it was a rule. The panel reported the unread count by counting the unread rows
it had loaded, so a reader with fifty unread and twenty on screen watched the badge drop to nineteen
when they read one. The rows are a window on the list and can never answer for the whole of it:
marking one read takes **one off whatever the badge holds**, which is why `onUnread` is a setter
rather than a plain callback, and a refused write gives the one back.

What is authoritative is the page itself. Every page carries the caller's whole `unread`, computed
fresh and ignoring the filter, so a page read is what corrects the badge and no second call is ever
needed for it.

#### A row goes to the thing, not to the switch that silences it

`settingsUrl` rides on every notification and is an absolute URL built from the backend's own
`app.base-url`. We ignore it. Somebody reading "Dan assigned you Bins" wants Bins; the settings
screen is where you go when you are tired of hearing about it, which is a different intent and
already one press away inside the panel.

So `links/` derives the destination: a task opens in the board's own panel as `?task=`, anything
else with a group opens that group, and an account notice goes to the screen it is about, which is
four destinations for nine of the sixteen.

**Some rows lead nowhere, and those are not links.** `GROUP_DELETED` and `MEMBER_REMOVED` carry a
group whose name is still on the row and whose path is now a 403 bounce, which the backend marks
with `leavesGroupUnreachable` and we read. The notices about an account that had no session yet
(welcome, verification, a reset link) have no screen behind them either. Those rows render as prose
and Mark all read is how they are cleared, which is a small gap accepted rather than solved: a
per-row dismiss would have meant a second control in a 320px panel.

#### The sentences are ours, and they mirror the push templates

The Go service renders push titles and bodies from `en.toml`, `de.toml` and `sl.toml`. In-app
arrives as `event` plus a snapshot `context` instead, so the sentence is built here, and it is built
from the same wording and the same structure: a buzz on a phone and a row in the bell should not
read like two different products.

**English only this round.** The service has three locales and we store the reader's, but the app
itself is hardcoded English everywhere else, and translating the notification rows alone would have
put a German sentence inside an English panel on an English settings screen. i18n is its own piece
of work covering the whole app.

**No pills.** The trail paints a value as a pill and a name in bold, and a pill mid-sentence in a
320px panel reads as chrome. A name is bold, full stop, and nothing in the sentence is a link: the
whole row is already one press, so an inner control would be a link nested in a link.

**A missing name stands in, and the stand-in is not bold.** `declaredContextIsPresent` drops a
notification whose declared context is missing, but `ContextField` checks the uid side only, so
`taskName`, `actorName` and `groupName` can each be absent with their uid present. The slots read
"somebody", "a task" and "a group" as our own copy rather than as data, and `compose` capitalises
the first letter so a sentence opening on a stand-in still reads as one. **The group is the
exception where it is the subject**: an unnamed one drops out of the sentence instead, "the group a
group" being what substitution produced.

#### Whether it is about you is the backend's answer

This was the one thing the frontend could not work out. The bell spans every group, `aboutMe`'s
underlying `targetMemberUid` is a **membership** uid, and the session holds a user uid, so telling
"Dan assigned you Bins" from "Dan assigned Bins to Alice" would have meant a roster read per group
per panel. The backend now resolves it when the row is written, which is the only moment both uids
are to hand, and stores it as `about_recipient`.

One boolean is enough, and that is not luck. A sentence has three person slots: the stake holders
are never named, the target is what `aboutMe` answers, and **the actor can never be the reader**.
`RecipientResolver` ends by dropping the actor from their own event unless it declares
`includeActor`, which is true for `TASK_RELEASED` alone, and that event's wording names no actor. So
no sentence ever needs "you" in the actor slot.

That also makes three of the service's own `_you` templates unreachable: `member_joined_you` and
`member_left_you` both put the same person in the actor and target slots, and `task_released_you`
goes to the active admins, which the person whose tasks came loose has just stopped being. They are
written here anyway, because `aboutMe` is the backend's answer and a recipient rule it changed would
otherwise misname the reader.

#### The panel is a disclosure, and its presses are quiet

`role="dialog"` was the first draft and was wrong: with no focus trap it announces a dialog the
reader's focus never enters. The panel holds links, so Tab already moves correctly, and it now
follows `AccountMenu` exactly, down to `aria-haspopup` and `aria-controls`.

Its four presses are 32px, under the app's 44px floor as the board's pager and the claim chip are.
Mark all read, Load more and the two filter segments are chrome beside the list rather than the
point of it, and at full height they read as a second bar over a list that may hold three rows. The
bell itself is the usual 44.

**A dropdown anchored to the bell cannot fit a phone, because the bell is not at the edge.** The
avatar sits to its right, so `right-0` resolves 64px in from the screen: the header's own 1rem of
padding, the avatar's 44 and the 4 between them. A panel as wide as the screen less a gutter then
hangs past the left edge by exactly that much, measured in Chrome at -32px on a 320 and a 360, -26
on a 390 and -2 on a 414. Every phone, in other words, and the first reasoning written here blamed
the gutter when the anchor was the problem.

**Keeping `right-0` above `sm` was the same mistake read from the other end.** It fits there, so
the first fix left it, and it put the caret 22px from an edge whose corner is rounded by 12: the
notch came out of the curve rather than off the straight top, and read as a tab hanging outside the
box. Seen in a screenshot, not worked out, which is the only way that one was ever going to be
found.

**So the panel is aligned to the page's gutter at every width, and the bell is only ever what the
caret points at.** Below `sm`, `fixed inset-x-margin` leaves 1rem at each side and needs no width at
all, so there is nothing to clamp. From `sm`, `sm:-right-12` pulls it 3rem past the bell, which is
the avatar's 44px and the 4px beside it, landing its right edge on the header's own content edge
and following that edge when the padding grows at `md` and `lg`. Both arrangements put the caret
70px in from the panel's right edge, measured at 360, 390, 414, 640, 768, 834, 1024 and 1280, so
the panel is the same shape to a reader whatever they are holding. The header carries
`backdrop-blur-xl`, so it is itself the containing block for a fixed descendant, but it spans the
full width at `top-0` and the two readings agree.

**The caret is in the bell's wrapper rather than in the panel, and that is the whole trick.** A
notch belongs to the thing it points at: anchored in the 44px wrapper its horizontal centre is the
bell's by construction, at every width and with no measurement, where the same notch inside a
centred panel would have to be told where the bell had got to. It is a square turned 45 degrees,
whose top and left borders become the two edges a reader sees, drawn after the panel so its own fill
covers the border it is sitting on and the two read as one shape.

**What that costs is one measurement: the panel and the caret must agree on an edge.** The panel is
positioned against the viewport and the caret against the wrapper, so the wrapper's own bottom is
read when the press opens it and handed over as `--panel-top`, a custom property because an inline
value cannot be scoped to a breakpoint and `sm:top-full` has to win above it. It is read in the
press handler, not an effect, so nothing is set during a render. Measured in Chrome at eight widths:
the caret's centre lands on the panel's top edge, and on the bell's centre, at every one of them.

#### A read marked read came back unread, and the page was held across the close

`NotificationPanel` seeds its rows with `useState(first.items)`, which reads that prop **on mount
and never again**, and the bell kept its page after the panel closed. So reopening mounted the panel
on the last open's page: a row marked read came back unread, and only read on the open after that,
which is the shape the bug was reported in.

**The page is dropped on the way in, not the way out.** Clearing it when `open` turns false would be
a `setState` in an effect, which React's own rules refuse, and there is no `onClose` to hang it on:
Escape and a press outside both close inside `useDisclosure`. The press is the one path every close
route comes back through, so the drop sits at the top of it, before the read it then makes.

**That left the same bug by another route.** A close and a reopen inside one round trip leaves the
earlier read still in flight, and it lands first, mounting the panel on a page nobody asked for. So
a counter rides with each press and an answer whose own open is over is dropped. It took two
attempts to pin: with the fresh answer settled first the panel mounts on it and the race is hidden,
and with both settled in one `act` React batches the pair so the last simply wins. Each settle now
gets its own render, and removing either guard fails exactly one test.

#### The panel's place is its own shape, and `Suspense` has nothing to do here

The panel said `Loading` in grey prose while its first page was read, which on a list of sentences
is a blank box that then fills. It wears the panel's own heading row, filter track and `ROW` now, so
the real list lands where the placeholder stood rather than arriving into a different box.

**There is no boundary to hang this on.** The first page is read by a Server Action the press calls,
not by a server render, so nothing suspends: it is a conditional placeholder, as the board's is.
What `common/skeleton` buys is that the fill and the two shapes are written once, the board's own
copy having been the only one until there were two.

**Eight rows is arithmetic.** A real row is 61px, 24 and 16 of block either side of a 4px gap making
the 44 a sentence and its meta line measure, plus the row's 8 of padding twice and its rule. The
scroller's ceiling is 28rem, so eight rows is 488 and the box is already scrolling; seven is 427 and
stops 21px short, which means no scrollbar during the placeholder and one the instant the page lands,
shifting every row sideways by the slim gutter. The first attempt summed to 53px a row and claimed
the ceiling it did not reach, which is why the number is stated with its working.

### A form action resets the DOM, and a controlled value does not come back

React resets a form once its action answers. For an uncontrolled field that is the point. For a
controlled one it is a trap: the reset puts the DOM back to what the page loaded with, and React
never rewrites a value its own render did not change, so the control keeps showing the old choice
while state holds the new one. It looked like a stale read from the API, and it was not.

Remounting the field does not fix it, because the reset lands after the commit. The fix is to cancel
the reset, `onReset={(event) => event.preventDefault()}`, on any form whose values live in React
state. The notification switches carry it. A form that wants its fields emptied on success, like the
password form, still does that from state, where it can be read.

**It is not every controlled field, and the two-factor form proved it.** A reset restores each
control's default, and React writes a text input's value into the `value` attribute, which is that
default, so a text field comes back unchanged. A `select` has no `selected` option written and falls
back to the first one; a checkbox has no `checked` attribute written and falls back to unchecked.
That is the whole difference, and it is why the code prompt keeps a refused code on screen with
nothing added, while the language picker could not while it was a `select`. A hidden input is a text
input for this purpose, so the language field dropped the guard when the native control went.

### Two errors compete for one line under a field, and the order matters

A field can be refused twice over: by the schema in the browser, and by the backend. They need
different precedence at different moments, and getting it backwards is silent.

The rule is `(visible ? clientError : undefined) ?? (edited ? undefined : serverError)`. The client
error shows only once the field is worth complaining about, after a submit or after a blur with
content in it. The backend's verdict shows whenever the client has nothing to say, and stops the
moment that field is edited, because only the backend can tell a wrong current password from a right
one and the answer stops applying as soon as the value changes.

Written the obvious way instead, as `visible ? clientError : serverError`, it breaks the case it
exists for. `submitted` never goes back to false, so from the first press onwards the field shows
only what the schema thinks, and the schema is happy: **the values the backend refuses are the
well-formed ones**. An unknown invite code is the clearest example, since it has the right shape by
definition, and a wrong current password is the same shape of problem. The join form was written the
wrong way round first and its own test caught it.

Each form holding this resets `edited` when a new action state arrives, in render rather than in an
effect, which is what React prescribes for state derived from a prop change.

The order now lives in `validation/shown`, as `shownError(visible, live, refused)`. Five forms held
the same expression character for character, and a rule that is silent when written backwards is
one worth having in a single place with a test of its own: a copy drifting is a bug nobody sees
until a backend refusal stops appearing. The visibility itself stays with each form, which counts
it differently depending on whether it tracks one field or a map of them.

### What an action answered is reported once, and that rule has one home

A Server Action's state outlives every render after it. A component that reads `state.done` and
reports it directly says the same thing again on the next keystroke anywhere near it, and a view
that has already been taken away says it on the way out. The guard is a ref holding whichever
answer has been told, compared by identity.

Three places on the board had written that out by hand: the Complete press, the round's own view
and the skip. `hooks/use-answer-once` is the one copy now. The report is recreated on every render
by every caller, which costs nothing: the state's identity is what the guard reads, not the
function's.

### Cognitive complexity is a gate, and a page is allowed to be wiring

Sonar's cognitive complexity counts JSX ternaries with nesting increments, so a component with
four gated branches scores past the threshold without being hard to read. The pass that cleared
those findings took them one at a time and asked whether the extraction improved the file, rather
than moving code to move a number.

What came out of it was duplication rather than complexity: both task menus had kept the same
presses byte for byte, both label rows the same confirm step, three panels the same report-once
ref, five forms the same complaint order. Each of those is now one module with one test.

One was left deliberately. The Complete press went the other way and was worth splitting,
because each branch is a real control: a dead press, a press that only leads to a photo, and the
form that records a round, which now owns its own action state.

**The board's panel assembly was left too, and then taken back.** It was kept on the reasoning
that pushing it under the threshold means a component taking some twenty props, which is a worse
file than the page it sat in. What changed is that it no longer sits in a page: streaming the
layout's reads moved the body of `page.tsx` into `BoardContent`, and the shelter a page gets from
the coverage and complexity lines does not reach a component. Split, `BoardPanels` takes
seventeen props, three of them groups of what belongs together, and it buys what the page's
version could not: the panel's choice of mode is a sync component, so which panel a URL opens is
a test rather than an argument. The derivations went the same way they had already started: the
URL's own parameters to `boardRequest` and the panel's three links to `boardHrefs`, beside the
hrefs in `tasks/filter` rather than in a component, where `openTaskFacts` and `categoryChoices`
were already waiting in `page.helpers`.

### A dropdown is ours, not the platform's

The language picker started as a native `select`, on the reasoning that it is the control a phone
already knows how to present. That held until the screen was looked at: the OS menu cannot be
themed, so the one control on a settings page wore the platform's surfaces while everything around
it wore ours. `LocaleSelect` replaced it with a button and a `role="listbox"`, following the ARIA
select-only combobox pattern: focus never leaves the button and `aria-activedescendant` names the
active row, so there is no focus to move between options and no focus trap to build.

`SwatchSelect` is the second control built this way and lays the same contract out as a grid, for a
choice with nothing to read. The two details below are what both of them turn on.

Two details are the whole implementation, and both look like noise until they are missing. The popup
cancels `mousedown`, because a press on a row otherwise blurs the button first, which closes the
list before the click lands and makes the control look broken on every second attempt. And Enter and
Space cancel their default, because a `<button>` turns both into a click, which would toggle the
list a second time in the same keystroke.

**The rows are buttons, and that is not cosmetic.** They began as `<li>` elements with a click
handler, which is what the pattern's markup suggests when focus lives elsewhere, and static analysis
reads a clickable row with no key handler as a keyboard dead end. Adding a `keydown` to an element
that never holds focus would have been a handler written to satisfy a tool, so the row became a
`<button role="option">` with `tabIndex={-1}` inside a `role="listbox"` div: clicking a real button,
Enter and Space handled by the browser, and the combobox still the only tab stop. `role="option"` on
a `<button>` is allowed by ARIA in HTML, and a `listbox` does not have to be a `ul`.

What it costs is progressive enhancement. A native `select` posts its value with JavaScript off; a
listbox cannot be opened at all. The value rides in a hidden input so the Server Action is unchanged
and still the authority, but a reader without JavaScript can no longer change language on that
screen. Accepted rather than solved: a `<noscript>` native select is the fallback if it ever matters.

### A finished code submits itself

Six digits and then a press is a press nobody means to withhold, so `CodeInput` submits its own form
once the last box is filled, on every screen that uses it. Two details decide whether it works.

**It submits from an effect, not from the keystroke.** The value that travels is the hidden input's,
and at keystroke time React has not written the last digit into it yet, so submitting there posts
five digits. The effect runs after that commit. It goes through `requestSubmit()` rather than
`submit()`, which keeps each form's own `onSubmit` validation and its action in play, and a ref
guards against submitting twice for one completion while still re-arming when a digit is corrected.

**A code that arrived with the component does not count as typed.** The verify-email link carries
the code in the URL and prefills it, and a test has always asserted that nothing fires on mount: the
address may be wrong and a page that posts the moment it loads gives nobody a chance to look. So the
guard starts spent whenever the initial value is already complete. The press remains for the
no-script path and for a retry.

The boxes are **centred rather than spread**. `justify-between` is fine on the narrow auth column it
was written for, but a settings card is wide, and six boxes a hand apart stop reading as one field.

**The first box takes focus on `/two-factor`, through a ref rather than the attribute.** Moving
focus on load is a real trap when a field sits below content a screen reader has not reached yet.
That screen is a heading, the code field and nothing else, so there is nothing to skip past. The
`autoFocus` attribute is what the a11y rule bans, and a ref focused in a mount effect is the escape
hatch the rule's own guidance names for a field that should genuinely take focus. It is an opt-in
prop with one caller: `/verify-email` leaves it off, because its code arrives prefilled and is a
value to look over. The test asserts real focus, not the attribute, so it would have caught the
behaviour being dropped instead of moved.

### A group is addressed by its uid, and the URL is what holds one

Every screen in the group phase lives at `/app/groups/[uid]/...` and reads `params.uid`. There is no
client context provider and no store, because `GET /api/groups/{uid}` answers with `myRole` and
`memberCount`, so a Server Component gates its own admin controls from the one response it already
had to make. A provider would duplicate state the URL already holds, break deep links, and still
leave the 403 to be handled per render.

**`activeGroupId` left the session rather than becoming a uid.** The backend handoff asked for the
field to hold the group's uid, since no endpoint accepts the numeric id any more. Removing it is the
better version of that fix. The session is a JWE that Proxy reseals whenever it rotates the token
pair, and a Server Action reseals from the cookie the *request* carried: a group switch racing a
rotation would write the already-revoked refresh token back and end the session. A UI preference has
no business in the cookie that holds credentials. Nothing is lost, because `/app` is the group list,
so "which group was I in" is a question the URL answers. Old cookies keep working: `toSession`
rebuilds field by field, so the stale field is dropped and no one is signed out.

**The two reads are memoised with `cache()`.** `getMyGroups` serves the signed-in layout's switcher
and `/app`'s own list; `getGroup` serves the group shell and the screen inside it. `request()` sends
`cache: "no-store"`, so fetch does not dedupe, and React's per-request memo is what makes one call
serve both callers. A rejection memoises too, which is what lets the chrome degrade quietly while
the page still reports the failure properly.

**Types are hand-written, against the handoff's advice.** It suggested generating them from
`docs/openapi.json`. We do not generate a client anywhere, and the reason holds here: nothing in
that spec is marked `required`, so a generator would emit optional everything and we would narrow by
hand regardless, while losing the comments that say *why* a field is absent. `inviteCode` is the
example: its absence is a permission, not a missing value.

**The two take the same body, but no longer the same schema.** `POST /api/groups` and
`PUT /api/groups/{uid}` share one DTO, and our two schemas were once the same shape for that
reason. The zone split them: creating resolves it server-side from the cookie, so it is never a
form field there, while editing echoes the group's own through a hidden one the schema must bound.
Disable and recovery-codes still share a schema, which is the pattern this was an instance of.

### The shell carries the group, the header carries which one

A group has sections, and only one of them existed when the shell was built. `GroupSidebar`
therefore owns everything about the group rather than about one of its screens: the card at the top
of the rail carries the name as the page's `h1`, the description and the member and role line, and a
section page renders only its own content. That is the settings shell inverted, where the layout's
heading is the word "Settings" and each section names itself. The win is that the name is written
once.

**The header is as wide as the page under it.** A group's rail starts at the window's left edge, so
on those screens the header drops `max-w-app` and the brand, the pill and the account spread to the
edges. Everywhere else it keeps the column, because a header wider than the page beneath it reads as
two layouts rather than one. `HeaderBar` reads the path through the same `openGroupUid` the pill
uses, so "which group is this path about" has one answer.

**The shell is a grid, so the rail can run the full height.** `(app)/layout.tsx` is
`grid-cols-1 grid-rows-[auto_minmax(0,1fr)]` around a plain `<main>`, and the group shell asks for
`lg:min-h-full`, which carries the rail's `border-r` from the header to the bottom of the window. A
flex column was the first attempt and it was wrong twice over, both measured in gotcha 29. The
section inside the row applies its own `max-w-app` column, so prose never stretches across a 2560px
display. It applies it rather than inheriting it because the board's cards layout is the one screen
that wants the whole width.

**The pill is two controls in one border.** Its left half is a link into the group you are in, its
right half the button that opens the list, with a rule between them. Pressing the name is the move
people make most and it costs no popup at all; one button that opened a panel the group itself sat in
was the alternative, and it buried that move. The arrow is `ChevronsUpDown` rather than a chevron
down, because the panel swaps one group for another rather than dropping a menu of actions.

**At `lg` the pill becomes a trail of four, and stays one pill on a phone.** My Groups, the group,
the area and the section, each a pill of the same construction, so a reader can see where they are
and move sideways at any level. The area earns a crumb rather than being skipped: with three crumbs a
reader on the roster sees `Members` with no hint that Overview holds it, and the area crumb is also
the only cheap way to cross from Overview to Group settings. Below `lg` four crumbs plus a brand, an
add-task button and an avatar do not fit, and the group is the one level a phone needs named.

**The list crumb drops the two ways in, not the groups.** Switching group is the crumb immediately
beside it, so putting the group list under both would be the same panel twice in one row, and the
list crumb is otherwise the only control in the header that offers Create and Join at all. Built the
other way first, and a test asserting `Join a group` was absent from the group crumb caught it.

**The sections a crumb drops come from `navSections`, not a table of its own.** The rail already
decides what a section is called, in what order and which three an admin gets, so a second list
would be a second place to forget. The trail filters out the way back, which is the rail's own
affordance, and links everything else: every section a group has is built, so neither the rail nor
the trail carries a way to draw one that is not.

**A group has five areas, and the trail is why.** `openGroupArea` knew three, folding Stats and
Labels into `tasks` because the rail lists all three in one Workspace band and needed no more. The
trail does: on `/stats` the area crumb read "Tasks", naming the wrong screen, and the area dropdown
could only ever offer the three the type held, so Labels and Stats were missing from it. The type now
names all five and the dropdown offers all five, divided by a rule above Overview, which is where
what a group is for stops and the group itself starts. The one thing that could not stay a comparison
against `tasks` is the rail's own: `inArea` decided whether the group's card gives up its space, and
with five areas it would have taken the card off Stats and Labels, which bring no menu to put there.
It asks `areaHasSections` now, which is what it always meant.

**A crumb is keyed by its level.** A group's own page is both the group and its tasks, so those two
crumbs carry the same href, and React reported duplicate keys on every group landing page. The href
was never unique by construction; the level is. The suite rendered that exact path and said nothing,
because a duplicate key is a console warning, so a test now asserts the levels are distinct.

**A row in a crumb's list is keyed by its href, and a group with no uid is not offered.** The rows
were keyed on their label, which is a group's name, so two groups called the same thing, or two the
backend sent no name for at all, were two rows with one key. The switcher beside it had never had the
bug, keying on the uid. The href is the uid, which makes it unique by construction, and a group that
arrived without one was building `/app/groups/` and colliding the same way, so it is dropped: a row
that links nowhere is worse than a row that is absent.

**The crumbs are 36px where the switcher is 44.** Four pills at the switcher's height read as a wall,
and the trail is drawn at `lg` and up only, where every press is a mouse. The rows each crumb drops
keep their 44, since those are a list to aim at.

**A crumb's border is transparent rather than absent until hovered.** Four outlined pills read as a
toolbar, where a trail should read as one line of text that happens to be pressable. Adding a border
on hover is wrong: the 2px arrives with the hover and moves every crumb after it, so the row twitches
under the pointer. A transparent border of the same width reserves the space from the start. The
divider between a crumb's halves rides the same hover through `group-hover`, or it hangs in space.

**The separator is a `/` rather than a chevron.** An icon between two pressable things reads as a
third control, and at the chevron's weight the row looked like a stepper. The slash is a quieter
`muted-foreground/60`, `aria-hidden` because the `<ol>` is what says there are four levels, and
`select-none` so copying the trail gives the labels back without the punctuation.

**A phone gets the same tree, read as a page rather than a rail.** The card loses its border and
padding below `lg` and reads as the page's own header, the band headings go, and the two bands part
company: Workspace scrolls in a strip above the section and Administration moves into the bottom
bar's menu. The strip and the rail are still one tree, and the collapse control is simply not
rendered below `lg`, where there is no width to give back.

**The bottom bar holds what you do, the strip holds where you go.** A reader opens a group to do
something in it, so `GroupBar` is fixed over the end of the section with the task pill, the invite
control and the Administration button, while the sections stay above the content where reading
starts. One label at a time is the rule that makes it fit: the task pill is named while nothing is
open, opening the invite shrinks it to a `+`, and opening the menu names that. A phone fits one name,
and the thing just pressed is the one worth naming.

**The bar is edge to edge, and colour says which control is listening.** It is `inset-x-margin` with
the task pill at `flex-2` beside a `flex-1` pill holding the other two, so the thing the bar exists
for takes two thirds. "Add task" is wider than a third of a 360px bar, so the pill never gives ground
and the split measures 2.3:1 there, settling to 2.1:1 by 640px. Each control rests on `bg-muted` and
turns `bg-secondary` while its panel is open. The task pill wears `bg-primary` and is the one
control here that is not a disclosure: it is a link to the board carrying `?task=new`, the single
thing the bar exists for.

**The bar's menu renders the same entries as the rail, from the same data.** `NavEntry` is the one
place an entry becomes a link, and the band declares where it goes on a phone
(`phone: "strip" | "menu"`) rather than the nav guessing from its position. The rail's copy of that
band is `hidden lg:flex` and the bar is `lg:hidden`, so exactly one is ever in the accessibility
tree.

**The bar offers the invite code, which is not phase five arriving early.** The shell has already
read the group, so the code is in hand, and the control is gated on the role exactly as the
overview's card is: an admin sees it, everyone else is offered nothing to press rather than a
disabled button, since a member inviting is not a thing that is coming. Both panels hang off the pill
rather than the control that opened them, because the bar is centred and a panel anchored further in
ran off the left edge of a 360px screen.

**The bar is one popup surface, not two.** A disclosure closes on a press outside its root, so giving
each control its own made the shelf's other control "outside": pressing Administration while the
invite was open closed the invite on `pointerdown`, which re-expanded the task pill and slid both
controls along, and the click that followed landed on the invite button and reopened it. That read as
a flash and a refusal to switch. One `useDisclosure` rooted at the shelf fixes it at the cause: a
press anywhere inside the pill closes nothing, so the click reaches the control it was aimed at, and
which panel is open is a second piece of state beside the boolean.

**One nav, two bands, one DOM tree.** Workspace is the daily work and Administration the group
itself, so the rail is a flex column with `justify-between` and the band nobody needs every day sits
at the bottom. Below `lg` the same markup is a horizontally scrollable strip and the band headings go
`sr-only`. Rendering two trees and hiding one costs a duplicate accessible name for every entry plus
two places to edit when a section lands.

**Collapsing is a rail behaviour, so it is expressed in `lg:` classes.** `GroupSidebar` holds one
boolean and every class it drives is `lg:`-prefixed: the width, the hidden labels, the centred icons,
the heading going `lg:sr-only`. The strip below `lg` is untouched. A hidden label also leaves the
accessible name, so every entry carries its name in an `aria-label` and a collapsed rail reads like
an open one.

**The collapse choice is not persisted.** It is `useState`, so it survives moving between a group's
sections, which is the only navigation that keeps the layout mounted, and is gone after a reload.
Persisting it means a cookie read in the layout, the way the theme is painted, or a `localStorage`
read that flashes the wrong width on first paint. A rail that re-expands costs one press, where
painting the wrong colour scheme costs more.

**Every entry in the rail navigates, so the shape for one that does not is gone.** While sections
were still landing, an unbuilt one rendered as a disabled control wearing a "Soon" chip, which showed
a reader what a group would hold and kept any entry from linking into a 404. All of them are built
now, so `GroupNavItem` requires an `href`, `NavEntry` draws a link and nothing else, and the
breadcrumb's own rows lost the matching dead branch: a flag with no producer is a branch nobody
tests, and the next unbuilt section can have it back in the three lines it cost. Leaving a group is
an action rather than a screen and was the other entry with nowhere to point, until it became a link
to the roster's own band (`#leave-group`), which is the one screen that knows which membership is
yours.

**The pill is chrome rather than data.** `(app)/layout.tsx` reads `/api/groups/mine` for it and
swallows every failure, so a backend outage costs the header its pill and never the page the reader
asked for. With no groups at all it renders nothing, because `/app` is already the list and already
offers both ways in. It is a disclosure of links, so Tab already moves through it correctly and
`LocaleSelect`'s listbox machinery would only take that away: that pattern exists because the
language picker posts a value, which a pill that navigates never does.

**The header's add-task button says "Add task", not "Task"**, the same words as the bar's pill rather
than a short form in one place and a sentence in the other. It is dropped below `sm`, where the
brand, the pill and the account already fill a 360px header.

**Pressing add-task will mean the group the path is about, and the pill is the fallback.** On a
group's own screen the uid is in the URL, so the press can open the form against that group.
Anywhere else there is no group to add to, so the press opens the switcher, and choosing one
navigates into it and opens the form there. That keeps the control honest in both places without an
active-group cookie to go stale. Nothing of it is built.

**`useDisclosure` moved to `src/hooks/`.** The account menu and the switcher ran the same twenty
lines of open state, outside-press close and Escape-with-focus-return. A hook is neither a component
nor the non-UI logic `lib/` is for, so it got a directory of its own rather than being bent into
either.

---

### A description is capped shorter than the backend allows

**500 characters, against the backend's 2000.** The frontend is free to be stricter as long as
nothing it sends is refused. A group's description is a line on a card and three lines in a rail, so
`FieldLimits.DESCRIPTION` is a storage limit rather than a product one. A longer one that arrived
from somewhere else still renders, clamped like any other.

**The limit is exported rather than retyped.** `rules.ts` holds both group bounds and the form
imports them for its `maxLength`, so the schema that refuses a value and the field that stops
accepting it cannot disagree. The name's 255 moved the same way.

**A field that stops taking characters says so.** `TextArea` renders a live count beside the hint
whenever it carries a `maxLength`, because silently ignoring keystrokes reads as a broken keyboard.
It is `aria-hidden`: the attribute is already announced, and a number changing on every keystroke
inside `aria-describedby` would be read out continuously.

**A card fills its track, and reserves its description's room inside it.** Two separate things made
cards uneven. The width was the `<li className="flex">` around each card: a flex container stretches
its items on the cross axis only, so `h-full` equalised heights while the card's *width* came from
its own text, measured at 1280 as 363px against 267 and 236 inside tracks that were all 363. `w-full`
on the card is the fix, and `min-w-0` on the item keeps an unbreakable word from pushing it past the
track. The height was the two-line clamp drawing one line or none, so those lines are now always
reserved. Measuring the grid item rather than the card is what hid the first half of this.

**"Read more" is decided by character count, not by measurement.** `scrollHeight > clientHeight` is
the accurate test and it costs an effect, a second render and a resize listener to stay true. With
the cap at 500 and the clamp at three lines, a threshold of 150 characters answers the same question
before the first paint, and being wrong costs a toggle that reveals one more line.

**The text is the press, and "Read more" is the label on it.** A clamp ending mid-sentence invites a
tap on the sentence, and a separate link beside it is the easy thing to miss. So a long description
is one `<button>` holding the text and the label, which also gives the block the keyboard stop and
the `aria-expanded` it needs; a short one stays a plain paragraph. Phrasing content only inside a
button, so the text is a `<span>`.

### The roster is where a membership is changed, and where one ends

**The roster manages everyone but you.** An admin gets a role button and a removal on every other
row, and their own row carries only the chips. Removing yourself is leaving by another name, so it
belongs to the band at the bottom of the page rather than to a button that would make the controls
vanish from under the press that used them. Stepping down from admin while someone else holds the
role is the one thing this costs, and it is recoverable by any other admin, where a self-removal
dressed as a role change is not.

**Leaving lives under the roster, and the rail points at it.** `DELETE /api/group-members/{uid}` is
both "remove a member" and "leave", and the uid it needs is the caller's own membership, which only
the roster call returns. Nothing else on the group knows it, so no other screen could offer the
action without a second read. The rail's entry is a link to `#leave-group` rather than a route: the
hash means it is never the open section, so Members stays the one entry marked current.

**A membership press posts the group as well as the membership.** A Server Action never sees the
route's params, and the backend's membership routes take only the membership uid, so the group rides
along for the re-render alone. It still goes through `uidRule`, because a value that reaches
`revalidatePath` is a value a form could lie about.

**A change re-renders the whole group, not just the roster.** The rail's member count and the cards
on `/app` come from the group read rather than the roster, so promoting or removing someone
revalidates the group's layout and the list beside it.

**The last-admin 409 is phrased once, by the module that already owned it.** The role button, the
removal and the leave all run through one `failure()` that tries `lastAdminMessage` before
`actionFailureMessage`. An admin also sees the guard stated on the leave band before they press
anything, because finding out that a group keeps one admin *after* asking to leave reads as a failure
rather than as a rule.

**Leaving ends on the group list with a notice.** The group is gone from under the screen, so the
action redirects to `/app?left=1`, the same shape `?unavailable=1` already had. A silent landing on
the list would be indistinguishable from a navigation that did nothing.

### The group list's filter lives in the URL, and the backend answers it

**`/app?q=&show=&sort=` is the whole state, and `GET /api/groups/mine` is what answers it.** The page
reads the query out of the URL with `groupQuery`, hands it to `searchMyGroups`, and hands the same
object to the row of controls. Client state is the same work twice: the query would have to be lifted
into the URL anyway, because a filtered list that cannot be pasted, reloaded or reached with the back
button is a filter people lose by accident. The browser did the narrowing and the ordering first, and
the shape of the query is what made the handover a swap of one call rather than a rewrite.

**The URL kept its own vocabulary when the backend took over.** `show=admin` and `sort=members-desc`
are short, lowercase and readable in a pasted link, where `role=GROUP_ADMIN` is an enum leaking into
a page's address; adopting the enums would also have broken every link already shared.
`groupApiQuery` is the one place the two meet, and the tables are deliberately dumb: the role half is
typed `Record<GroupShow, GroupRole>` so a typo is a compile error, while a sort is a bare string the
backend owns, so each of the five has a test. A wrong value is not a degraded list, it is a `400`.

**Which is why nothing is sent that was not normalised first.** The endpoint refuses a role or a sort
it does not know rather than falling back, so `groupQuery` runs on every value before it leaves: an
unknown sort becomes name order and an unknown role becomes both sides. `QUERY_MAX_LENGTH` is pinned
to the backend's `FieldLimits.SEARCH_TEXT` for the same reason, since the two drifting apart turns a
long paste into a `400`.

**The chrome's list and the page's list are two different reads.** The header's switcher shows every
group whatever the page is filtered to, so `getMyGroups` stays unfiltered and stays `cache()`d, and
`searchMyGroups` is the filtered one. It is not memoised: one page calls it, and `cache()` keys on
argument identity, so a fresh query object would never hit. An unfiltered page is the common case, so
`searchMyGroups` hands an empty query straight to `getMyGroups` and shares the call the layout has
already made; only an active filter costs a second request.

**An empty list means two different things, and a sort is not a narrowing.** With the filtering done
server-side, a search that matches nothing answers with zero groups, which is indistinguishable from
having none. Taken as having none the page would render `NoGroups`, which carries no row of controls,
so the search box and the "Clear the filter" link would both vanish and the only way back would be
editing the URL. `narrowsList` tells them apart, and it counts a search and a role box but not an
order: `?sort=members-desc` with no groups is somebody with no groups.

**Nothing orders the list after it arrives.** `getMyGroups` used to sort by name for the switcher,
which would now fight an order the list asked for. The endpoint orders by name when no sort is named,
which is what the switcher and the trail want. Two small behaviours went with the comparators: a
group with no readable name sorted last here and sorts first there, which is unreachable while `name`
is `@NotBlank`; and the search matched `"${name} ${description}"` joined, so a needle straddling the
two fields hit, where the backend matches each field on its own, which is the better reading of a
search box anyway.

**`request()` can send a parameter repeated, because `role` is the only form the endpoint takes.**
`QueryValue` gained `readonly string[]` and `buildUrl` appends an entry at a time, since
`String(["a", "b"])` is `a,b`, one value the backend reads as a single invalid enum. Today a
restriction is always exactly one side, so a single value would have done; that is a dependency on
`GROUP_SHOWS` having two members, and the day a third role appears it would be a silent `400` rather
than a type error. `Array.isArray` is declared `arg is any[]`, which does not narrow a `readonly`
array, so the check is a named guard rather than the bare call.

**The search box is the one control that does not write the URL immediately.** A keystroke cannot be
a navigation, so the box holds what is typed and commits 300ms after typing stops, with the magnifier
replaced by a spinner. Two rules keep that honest. The URL wins when it changes underneath: a back
press, or the clear link on the no-matches card, rewrites the box, in render rather than an effect,
the same way the forms reset `edited`; without it the box would push its stale text forward and undo
the back press. And a pressed filter carries whatever is in the box, so the press and the
not-yet-committed search land in one navigation.

**Our own navigations can land out of order, and that was the search box's flicker.** Typing "flat"
with a pause in it commits "fla" and then "flat", two `router.replace` calls a few hundred
milliseconds apart, and the first payload can arrive after the second. The sync block then read a URL
that disagreed with what we last asked for, took it for an external change and rewrote the box with
the older text, which showed as the field resetting itself and then filling back in. The fix is to
resync only while no push of ours is in flight: `isPending` covers exactly that window, and the flip
back to idle is itself a render, so a genuine back press is picked up one tick later.

**A panel names the edge it hangs from, measured rather than assumed.** 240px of panel anchored to
the right edge of the left-hand pill starts at -65px on a 360px screen, so the shared `PANEL` class
sets no horizontal position and each menu adds `left-0` or `right-0`. The same measurement is why the
sort pill wears the short form of its order: at 360px each pill gets 160px, and "Recently joined"
between two icons needs 177, which was truncating the label and pushing the pills to 159 and 161.

### The two ways into a group sit at the bottom of a phone

**The create and join buttons are a fixed bar below `lg`, and the title row above it.** They are the
whole point of `/app` for anybody not already in a group, and in the page they sat above the list,
which on a phone means above the fold and then scrolled away. The bar puts them where a thumb is and
matches the bottom bar a group's own screens have; the inline pair comes back at `lg` beside the
`h1`, where a row of buttons costs nothing and a floating bar over a wide page looks stranded. Beside
the heading rather than over the list, because the two ways in belong to the page while the row under
it belongs to the list. `AddGroup` carries `hidden lg:flex` in both layouts and `AddGroupBar` is
`lg:hidden`, so exactly one is in the accessibility tree at any width.

**Two halves, equal by construction.** Each is `flex-1 min-w-0`, so the split is 50:50 rather than
content-driven, and the border is on both halves with only its colour differing: with the border on
the join half alone the two measured 159px and 161px at 360px, because a border-box flex item pays
for its own border out of its share. Measured at 320, 360, 390 and 768 after the fix: 140, 160, 175
and 364 on both sides, nothing clipped, nothing scrolling sideways, and gone at 1024. The labels are
short for the same reason, since "Join with a code" has 2px of slack at 320px and "Join with code"
has 11.

**The empty state keeps its explanation and loses its buttons.** `NoGroups` is onboarding rather than
an empty list, so the card still says what a group is, but offering the same two actions a fixed bar
is already showing reads as a mistake. One place per width.

### Tasks are what opening a group shows, and the overview earned a route

**`/app/groups/[uid]` renders Tasks.** A group exists to share tasks, so the screen a group opens on
is the tasks, not a description of the group. The overview moved to `/overview` and the rail's
Workspace band starts at the group's own path, which is also why Tasks is the entry marked current on
a bare group URL.

**The overview is the group itself, which is why the roster lives in it.** It is an area of three
sections rather than a screen: Information, Members and the audit trail that is owed. Information is
the one place that holds every field at once, the picture included, so nothing about a group is only
in the chrome; the rail's card is a summary and repeating it there is the point. The invite code went
the other way, to Settings, since only an admin is ever sent one and the overview is everybody's.

**Both pages return nothing when the shell has already reported the failure.** `loadGroup` is shared,
so a group that will not load is rendered once by the layout, with the children left out rather than
each page drawing its own copy of the same error.

### The rail stands still, and its top band is whichever area is open

**At `lg` the rail sticks at the header's height and takes the rest of the viewport.** It used to be
a stretched flex item, so it was as tall as the page and scrolled away with it, which on a long
roster meant navigating by scrolling back up. It is now `lg:sticky` with
`lg:h-[calc(100svh-var(--spacing-header))]` and its own `overflow-y-auto`, and the shell's
`lg:items-stretch` became `lg:items-start` so nothing stretches it again. `--spacing-header` is the
one place the header's height is written, so the bar and the rail cannot drift apart.

**The permanent scrollbar on every group screen was one pixel, and the pixel was the header's
border.** The height sat on the row inside the `<header>` while the border sat on the header itself,
so the chrome measured 81px where `--spacing-header` says 80: the rail's `calc(100svh - 5rem)` came
out 820px inside an 819px row, the document became 901px tall in a 900px window, and a scrollbar
appeared on a page whose content was nowhere near the bottom. The sticky `top` was a pixel short for
the same reason. The height moved onto the `<header>`, border included, since Preflight makes every
box a border box, and the row inside takes `h-full`. Measured at 1440x900: 901px before, 900 after.

A full app shell was the alternative: `h-svh` on the frame, `overflow-hidden`, and the content column
as the only scroller. Rejected because it moves the page's scroll off the document, which costs
scroll restoration between navigations, breaks every `position: sticky` inside a page and fights the
header that is already sticky. Sticky gets the same picture for four classes. On a 480px window the
rail is 400px tall and scrolls itself, which is the safety valve the overflow is for.

**The band where Workspace sits is the open area's own sections.** Inside the overview it is
Information, Members and Activity; inside settings it is the five an admin has and the two
everybody has, under the heading "Group settings", since "Settings" in a group's rail reads as the
account's. Administration stays put underneath. Each contextual band is headed by **"Back to
tasks"**, because with Workspace replaced the rail would otherwise hold no way back to the screen a
group opens on, and the one in the header pill is not somewhere anybody looks.

**The way out is divided off, differently in each layout.** Mixed in with an area's sections it reads
as one of them, so in the rail it carries a rule under it and on the strip a line down its right,
where it is the arrow alone: a label there costs the sections their room, and the entry's own
`aria-label` names it either way.

**Inside an area the group's card gives up its space at `lg`.** The area's menu is what the rail is
for on those screens, and a card plus a menu plus Administration pushed the sections down past
anything a short window could show. The heading survives as `lg:sr-only`, so the page keeps the only
`h1` it has. Below `lg` the card stays, because there it is the page's own header.

**A collapsed rail has 48px, and nothing in it was built to that.** `lg:w-20` is 80px and the rail's
own padding takes 32 of it, which three things ignored. The card kept its border and its 16px of
padding, leaving 14px of content box for a 56px picture, so the picture overflowed its own card by
42px and the rail by 8, and `lg:overflow-y-auto` makes `overflow-x` auto with it, so the rail could
be scrolled sideways. The entries kept `lg:w-full`, which made each fill 48 by 44 at a 12px radius:
read as a squashed oval rather than the circle a narrowed rail is supposed to be. Both are now 44px,
the entries as `lg:size-11 lg:rounded-full` centred with `mx-auto` and the picture as `GroupAvatar`'s
`rail` size, so the collapsed rail is one column of 44px marks with 2px either side. The card reuses
the stripping an area already had, since a 48px rail has no more room for chrome than an area has for
an empty box.

**An empty card is what "too much space at the top" turned out to be.** Hiding the card meant
`lg:p-0 lg:border-0 lg:bg-transparent` beside the `lg:p-space-md lg:border lg:bg-card` that paints
it, and two utilities for one property at one breakpoint resolve by Tailwind's output order, not by
the class list: the padding won, so an invisible 255x32 box sat above the menu. The card's paint is
now one of two sets chosen by state and written in one place. The rail then drops its own gap in an
area too, since a gap above nothing is still a gap: 74px above the first entry became 42px.

**The card is a card at every width.** It was a plain unboxed header below `lg`, on the argument that
a box around the page's own title is a box inside a box. On a phone that read as three loose rows
above the strip rather than one thing about one group, so the border, fill and padding now apply
everywhere, and only an area at `lg` takes them away.

**The card's chips sit in its corner, and they are coloured.** The picture takes the left of the row
and the member count and the role the right: the two are facts about the group and the reader rather
than part of the title, and a row of grey outlines read as disabled controls. The count wears
`secondary` with a `Users` icon, the role `primary` for an admin and `secondary` otherwise, and the
sentence they add up to is `sr-only`: reading "4 members. You are an admin." once is better than
announcing a picture, a number and a word that only mean something together. The description left
that card below `lg` as well, where it pushed the strip and the section off a phone screen, so
`GroupDescription` is told which display classes to wear rather than carrying a `flex` that would
fight them.

**A scrolling rail should not pay 15px to say so.** The platform scrollbar is wider than the gap
beside an entry, and its arrival moved every label. Measured in Chrome 156: the default is 15px,
`::-webkit-scrollbar { width: 6px }` gets 6, and `scrollbar-width: thin` gets 10 **and silently
overrides the pseudo-elements** when both are set. So `scrollbar-slim` sets the pseudo-elements and
scopes the standard properties to `@supports not selector(::-webkit-scrollbar)`, which is Firefox and
nothing else. The rail's gutter went from 16px to 7px.

**The space at the rail's end was two gaps, not one.** The rail's own `gap-space-md` sat between the
sections and the collapse press, and `lg:py-space-xl` put 36px under that press. The nav and the
press are now one block with `gap-space-xs`, and the rail's bottom padding is `lg:pb-space-md` while
the top keeps `lg:pt-space-xl`: 16px and 36px became 4px and 16px.

**Only the open sub-section is marked, never the area it sits in.** The Administration entries point
at `/overview` and `/settings`, both of which redirect to their first section, so neither is ever the
current path. Two `aria-current="page"` entries in one nav say less than one does, and the band's own
heading already names the area.

### A group's settings and its overview are sections, not stacks

**Every card became a route.** `/settings` redirects to `preferences`, and `preferences`,
`notifications`, `details`, `invite-code` and `delete` are each a page; the overview splits the same
way into `information`, `members` and the audit trail it cannot have yet. The first build was one
page of five cards, which is what made the contextual rail impossible: a menu whose entries are
anchors has to mark the open one by watching the scroll position, and every card's data is fetched
whether or not it is read. As routes, a member never loads the invite code, `aria-current` comes from
the path, and each section's read is its own.

**The three admin sections redirect a member rather than refusing them.** Their entries are not in a
member's rail at all, so arriving at one means a stale link or a typed URL, and a refusal page for
something nobody navigated to is noise. `loadAdminGroup` is the one place that decides it. The role
is still only UX: every action behind those pages is checked again by Spring.

**The roster moved wholesale into the overview, and `/members` is gone.** It was an Administration
entry beside Settings, which is the wrong place for the one screen everybody uses: the roster answers
"who is in this group", which is what an overview is for. Its Server Actions moved with it. Nothing
pointed at the old path, so it was deleted rather than redirected.

**The delete section says what it takes before it is pressed.** The lead says the group goes; the
card lists what "the group" turns out to include, which is every task with its history, every tag and
category, everybody else's membership and the invite code. A warning that only appears after the
press is a warning nobody had the chance to act on.

**Deleting asks for the group's name to be typed.** Every other destructive control confirms with a
second press, which is right for a device or a link that can be set up again. A group takes its tasks
and everybody else's membership with it, so the second press is replaced by something nobody does by
accident. The match is trimmed and case-insensitive, because the confirmation is about intent and not
typing accuracy, and the field takes focus through a ref rather than `autoFocus`. The backend
soft-deletes and still answers a direct read (gap 1), so the action leaves for `/app` rather than
letting the screen re-render around a group that is half gone.

**The invite code is a field, not a sentence.** It is a value somebody takes away, so it is painted
like every other field in the app, as wide as the code and no wider, with the copy press as an icon
inside it. The two presses that act on the code stand to its right as round icons at the field's
height: the replacement, and the share that will carry it to a messenger. Neither is worded, because
the row is three things about one short value and a sentence on a button beside it made the value the
smallest thing in it. `InviteCodeField` and `ShareInvite` are shared with the phone's bottom bar, so
the two cannot drift; **the bar offers no replacement**, because issuing a new code locks out everyone
holding the old one and that warning does not fit in a panel.

**Rotating the invite code confirms in place, and the confirmation is neutral rather than red.**
Nothing is lost when a code is replaced: the cost falls on whoever is holding the old one, which is
what the line above the press says. The new code arrives through the re-render rather than the
action's state, so the action revalidates the group's layout and `/app` the way a membership change
does.

**Preferences and Notifications ship as disabled controls with the reason beside them**, the
convention the two-factor page set. Preferences shows the three task layouts that are coming, with
List pressed because that is what a group reads as until the choice exists. Notifications is one
disabled button next to a real link to the account's own notification settings, so the section still
gets somebody to a working control.

**The forms are bounded at `max-w-2xl`.** A group's column is the window less the rail, which is
977px at 1280, and a name field and a primary pill that wide read as a page rather than as one
section's control.

### The audit trail is read per caller

**Two members of one household get different rows from the same URL.** Membership gets a 200; what
is in it is decided per row in the backend's query. An admin reads the whole trail, a member their
own actions plus the history of what they created, and `total` counts only what they reach. So the
rule cannot be mirrored on the client, a short feed is correct rather than broken, and the feed is
never cached per URL, which is why `getGroupActivity` is not `cache()`d.

**403 and 404 are one answer, as on every group route.** The handoff says they tell a former member
from a stranger; for an ordinary caller they do not, since `isMember` answers false for an unknown
uid before the service runs. `isGroupUnavailable` already covered both.

**A page is normalised, not refused.** Nothing in the envelope is required, so a page without
`items` is an empty page: absence is plausible here where a missing token pair is not.

**The cursor stays in memory, the filter goes in the URL.** A shared link would carry a cursor from a
filter the recipient is not on, and a reload would re-send one the backend may refuse. `nextCursor`
is the only thing that says more exists; `total` is a label.

**A refused cursor is reported, not retried from the first page.** The backend's decoder refuses an
unparseable cursor precisely so a client cannot loop over page one, and the cursor is base64 of a
format marker, a timestamp and the row's uid, so one we handed back unchanged normally fails only
through a bug of ours. **The exception is the marker**, which the backend bumps when it reshapes the
keyset and which retires every cursor then outstanding, so a reader part-way down a list when that
deploys is refused through nobody's fault. A silent restart would re-show rows already read and lose
the reader's place to hide it, so they are told to reload either way, by `api/page-failure`, which
is told what was being paged rather than keeping a line per list.

**A ref is read with its type or not at all.** `entityRef` without `entityType` is a 400 carrying no
code, so `auditFilter` returns both or neither and an unknown type drops the ref with it. The cursor
carries the filter too, since a cursor is a position in one narrowed feed.

**The feed component is keyed on the filter.** It holds its pages in state, and React reuses a
component in the same position across a navigation, so without the key a new first page would arrive
to a component still showing the old filter's rows.

**Filtering is by the thing and by the person, in two controls.** `entityType` with `entityRef`
answers what the rows are about and `actorRef` answers whose actions they are, so the two are
separate axes rather than one picker: "everything about Dan's membership" and "everything Dan did"
are different questions, and the endpoint takes both at once. An actor is a **user** uid, a third
namespace from the membership uid `entityRef` carries for a member, which is why `ActorChoice` is
named apart from `MemberChoice` though the two are shaped alike, and why `actorRefRule` is its own
rule: a membership uid sent as an actor reads as a user that does not exist. Filtering the loaded
rows instead was rejected, as the feed pages 20 at a time and that would give a partial answer under
a total counting everything. Building the actor list from the rows on screen was rejected too: it
collapses to one name the moment the feed is filtered.

**An actor a member may not ask for is dropped before the request, not handled after it.**
`mayFilterByActor` is `unrestricted || actorRef.equals(callerUid)` and refuses before the uid is
resolved, so a uid that does not exist and somebody else's are one answer: a 403 carrying no code.
Every other 403 on a group route means the group is not yours, which is why `isGroupUnavailable`
bounces to `/app?unavailable=1`, and an unguarded actor filter would throw a member out of a group
they are in. So it is defended twice: `allowedActor` clears an actor the reader may not name, and the
read's own bounce is gated on the filter holding none. The control is an admin's for the same reason, and
that gate is UX: Spring stays the authority and the action still reports its own refusal.

**An update names its fields, and the backend decides whether it may say what they became.** The
trail is append-only and a group's is read by every member, so a value kept there is kept forever and
shown to everybody: the backend withholds one by default and keeps both sides only for a safe value,
which is an enum, a flag, a date or a duration, never a name, a description, an invite code or an
internal id. A change therefore arrives with both values, one, or neither, and `audit/changes` reads
for all four without branching at the call site: an unchanged field writes no entry at all, so both
values absent means withheld and never means unchanged. A value is worded by its field's kind, with
anything shaped like one of the backend's constants humanised by default, so a field added to the
backend later reads properly before we have mapped it. An unmapped field name is humanised the same
way rather than dropped, because a line saying something changed and naming nothing is worse than an
awkward word.

**An entry names its own subject, and only a person is still looked up.** The trail used to hand out
a ref and no label, so a name had to come from a screen that held one: the roster for a member, a
page of the board for a task, and the household's lists for a label. Four reads ran beside the feed,
each swallowing its own failure, and the known cost was written down here: a deleted task, category
or tag was in no list, so its rows read as the kind. The backend has since filled `name` on
`AuditEntityResponse`, resolved per page through the **unfiltered** lookup it already used for the
ref, which is the answer this document asked for and better than the one it proposed: filling it at
write time would have frozen the name, where resolving it at read time reaches a soft-deleted row and
names it as it stands.

So three of the four reads are gone from the naming path, and what is left is the roster. The backend
leaves `GROUP_MEMBER` and `USER` unnamed deliberately, those lines naming nobody ("Member removed
from group"), and a membership also has to carry the `userUid` behind it, which the wire has no field
for and which decides whether a row reads "joined the group" or "added themselves". **The wire name
wins over the map**, which is a render old. **The paging press now costs one read instead of four.**

**A pinned pill is named from three places, cheapest first.** The pickers' own lists are in memory
anyway, so they name a pinned thing for nothing; the page's own entries name one beyond those caps,
every row of a pinned feed being about the very thing pinned; and past both, the pill says the kind.
Only a pinned feed that came back empty can reach that last case.

**The pickers ask for what is deleted; every other screen does not.** A trail outlives what it
describes, so a picker offering live things alone could not reach half of its own feed: the label
lists take `status=ALL` and `GET /api/groups/{uid}/task-names` reaches both by design. **That
endpoint exists because the board cannot do this job**: it answers live tasks with assignees, tags
and photos to fill a dropdown, and it will never return a deleted one. **An empty `status=` is a
400**, binding to null server side, so the parameter is left off rather than sent blank. A screen
that files a task under a label still offers the live ones only, since picking a deleted label would
be a write nobody could undo from the picker.

**What is gone is sorted last and headed once, whatever kind it is.** The roster already did this for
the people who have left, so a deleted task or label reuses the mechanism rather than inventing a
second one: the list sorts them last, `FormerDivider` heads the block, and the row carries the
wording in its `aria-label` because the divider is hidden. The words differ by kind and `goneWords`
is the one place for them, a person having left the group where a thing was deleted. **Rows read
today's name**, which is what the press beside them filters by, so the row and the filter cannot
disagree; the backend's `actionMessage` keeps the name as it was and stays what it already was, the
fallback for a pair we have no line of our own for.

**Parsing the name out of `actionMessage` stays rejected**, for the reason the line itself is ours: it
is English the backend composes and not a contract, so a reword there would quietly empty the trail's
names. **The map is keyed by the type and the ref together**, which `nameKey` is the one place for,
two refs being separate namespaces. **A task keeps the first group of its uid in brackets where
nothing could name it**, which is now only a target that is wholly gone, so two such rows are still
told apart, while a category or a tag prints nothing, a bare uid saying less than the kind does. The
roster read is `?status=ALL`, one row per person forever (rejoining revives the row, so nothing needs
de-duplicating), and it replaced resolving the misses one at a time through
`GET /api/group-members/{uid}`: that bought up to ten round trips for names one list call carries.
One read serves three consumers: the names, the memberships a feed can be pinned to, and the people
whose actions it can be narrowed to.

**A completion is a row about a task now, and the type it used to have is gone.** The backend moved a
recorded round onto `AuditEntityType.TASK` and dropped `TASK_COMPLETION` from the enum, which
`AuditEntityType.ALL` validates a filter against, so our `completion` token had become a 400 on the
whole feed rather than an empty one: the option is deleted, and with it the two phrases that keyed
off that type. **Rows written by the old build still render**, because `entity.type` is read as a
plain string and an unknown pair falls to the backend's own sentence, which is where
`ND Task "..." done.` came from: a `COMPLETE:TASK_COMPLETION` row with no copy of ours, standing
alone because a whole sentence cannot be pinned to a subject.

**A row about a round names the round, because the backend now says which one.** It carries the
round's own due date as a **shown** field, `dueDate` with no value it moved from, on `COMPLETE`,
`TASK_SKIPPED`, `TASK_MISSED` and `COMPLETION_UNDONE`: the entry is filed on the task rather than on
the round it wrote, so without it a line could only say "a round", and the time the entry was written
cannot stand in, a round being recordable early, late, or in a batch by the sweeper. It is a field
because an entry has no other slot, which is why the line **consumes** it rather than letting the
change card print "Due date set to" under a sentence that just said it. It reads as a **value in a
pill** rather than a name: a round is a fact, where a name is a thing a reader can go and filter by.
And it is drawn through `auditDate`, the one place a trail words a date, in the reader's zone like
every other, so a round recorded at a local end of day reads as that day rather than the next one.

**A name in a row is a filter control, because the row is where the reader already is.** The
dropdowns ask somebody to find a thing they are looking straight at, so a name is a link that
narrows the feed to it: the actor by `?actor=`, which is a **user** uid, and whatever the row is
about by `?type=` and `?ref=` together, which for a member is their membership uid. The two
namespaces meeting in one line is exactly why the pin is a tagged union rather than a bare uid.
Pressing one changes that axis and carries the rest over, like every other control here, so a
reader can go from one task to one person's work on it without touching a menu.

**A link that would do nothing is not drawn**, which is four cases: the feed is already pinned to
that thing, the entity is a kind the filter cannot ask for (a dropped type a past build wrote), the
row has no actor because the system acted, or the reader is a member naming somebody else as an
actor. That last one is the real trap: the endpoint refuses it with a 403 carrying no code, which
`isGroupUnavailable` cannot tell from the group being gone, and `allowedActor` therefore clears it
before it is sent, so the press would land on the whole trail and read as broken. The page passes
`onlyActor`, the one actor this reader may ask for, rather than a role, since the painter has no
business knowing what an admin is.

**A value is never a link, and a trail with no filter draws none at all.** A round's date is a fact
rather than something to go and read about, so `valueToken` is left alone wherever it appears; and
the account's own trail has no axes to narrow, so it hands the feed no scope and every name stays
bold text. That is also why the pin lives on the token rather than being worked out while painting:
the line is built once, server side, and each painter decides for itself whether a pin is drawable.

**It is underlined words with a hover colour, and deliberately nothing else.** A row is a sentence,
so a border, a pill or a fill in the middle of one reads as chrome and breaks the prose. The focus
ring is the one addition, because a link with no focus style cannot be reached from a keyboard, and
an inline link is the one control here exempt from the 44px floor: growing it would break the line
it sits in, and the accessible name stays the name itself rather than an `aria-label`, which would
make the sentence unreadable when linearised.

**`TASK_ASSIGNED` still names nobody, and that is settled rather than open.** The action covers an
assignment and a release alike and its one changed field is tracked with `AuditChanges.track`, which
keeps neither value, so the line reads "changed who holds the Bins task". Making it name the assignee
would mean keeping a membership uid in an append-only trail, which the backend's own rule forbids, and
that trade was declined.

**Each kind the filter offers drills down the way the members already did, and only the tasks are
searched.** A household's categories and tags are whole lists, so the panel offers all of them, while
the tasks come capped at 25 by their own endpoint: the picker offers that list and a box that asks a
Server Action 300ms after typing stops, which is the pause the board's own search already waits. One
`EntityList` draws all four lists rather than one component per kind, because the four differ only in
the box the props carry and in what their gone rows are called, and a row in any of them has to
measure the same. A kind the reads came back empty for keeps its own row and loses the press beside
it, which would otherwise open an empty panel.

**The people who have left are offered in both pickers, under a labelled divider, and so is anything
deleted.** Leaving them out would hide exactly the names a trail keeps mentioning. They sort last, so
one `FormerDivider` heads the block instead of a tag on every row, which reads the same whether one
person left or nine, and a deleted task or label wears the same mechanism under its own word. Colour
alone could not carry it: an unpicked row is already `text-muted-foreground`, so the only tone left
below it would be an opacity class, which this app uses for dead controls while these rows are
perfectly pressable. The divider is `aria-hidden` and each row says it in its own `aria-label`
instead, so the mark is never visual-only. A panel names the edge it hangs from and each pill takes
half the row on a phone, because a 256px panel hanging off the inner edge of the right-hand pill runs
off a 360px screen.

**The range is calendar days in the URL, instants on the wire.** `dateFrom` and `dateTo` are
`OffsetDateTime`, so an instant has to be chosen for a reader's "2 November", and the zone that
decides it is theirs. Putting the offset in the URL instead was rejected: a pasted link would then
cover different days for whoever opened it, where two bare dates mean the same days to everybody and
are read in the recipient's own zone. So `auditFilterQuery` takes the zone like every other
zone-aware call, and `dayStart` is `dayKey` backwards: it reads the offset Intl reports for the
instant it is looking for, twice, because the offset at that clock time in UTC is the wrong one on a
day the clocks move. **`dateTo` is exclusive**, so an inclusive `to` is sent as the start of the
following day; getting that wrong hides the last day's rows rather than failing, which is why it is
asserted in two zones. A backwards range is an `InvalidRequestException` worded by the backend, so it
is headed off three times: the two fields cap each other with `min` and `max` as they are typed,
`auditFilter` drops both ends if a hand-typed URL reads backwards, and Spring stays the authority.

**The presets are links, the custom range is a GET form.** A preset is two days worked out on the
server from one instant and the zone, so it is a link like every other filter and the pill can keep
the preset's own name rather than spelling its dates back. A token such as `?when=7d` was rejected:
it would need resolving to dates on every read and gives two ways to say one thing. The custom range
posts `from` and `to` to the same path with the rest of the filter as hidden fields, which means it
works with JavaScript off, costs a full document load that a link would not, and cannot drop another
axis. It sits behind the Custom row rather than under the presets, because two date fields and a
button in an open panel read as a form that the presets are decoration on.

**The day press sits on the day rule, and says what it will do.** Beside the filters it read as a
fourth filter, which is wrong: it is about how the list reads rather than what is in it. It hangs off
the end of the **first** day's rule, so there is one press however many days are on screen, and when
the days are run together that bare rule is drawn on its own so the press does not move when pressed.
It stopped being a switch: its label carries the state ("Group by date", "Ungroup by date") the way a
row's "Show changes" does, which is the pattern it now reads like. The cost is deliberate: a toggle
button's pressed state is no longer announced, and the label is what tells a reader where they are.

**A closed pill names its filter.** "All activity", "Anyone" and "Any time" are what the reset row in
each panel says, being choices to press; on the pill they read as values when there is no value, so
the closed control says "Entity type", "Actor" or "Date" instead and shows the picked one as soon as
there is one. The `aria-label` keeps the old wording, so a reader hears the state the pill has no room
for, and one test asserts both on the same element so they cannot be collapsed into one.

**An element passed to a client component as a named prop carries a `key`.** The day switch has to
sit in the filters' row while the grouping state lives in the feed, so `ActivityFeed` takes the
heading, the controls, the range and the clear press as four slots rather than one `children`. React validates
a named element prop crossing the server boundary as a list child and warns without a key, where
`children` is exempt. The alternative was giving the switch a row of its own, which is the layout
problem the slots exist to solve.

**The feed belongs to no one trail.** Two trails differ only in which endpoint answers and in what may
narrow them, so `ActivityFeed`, the timeline, the rows, the change card and the date menu sit in
`components/common/activity/` and the feed takes a `loadMore` action rather than a group uid. Each
screen binds its own, and the group's takes the uid as a bound first argument that overwrites whatever
arrives under that name: a press can then only ask for the trail of the page it sits on, where a
posted uid was the browser's to choose. What only a group has stays with the group: the entity and
actor menus and the divider for the people who have left.

**The filter says what it is on the pills, and one press takes it off.** A band above the feed naming
what it was pinned to said it a second time, and only ever for a ref: a kind, an actor or a range on
its own got nothing. So the band is gone and the pill carries the specific thing instead ("Member:
Dan Novak", "Actor: Alice Johnson"), where the kind alone ("Members") still means the whole kind, and
a ref the roster can no longer name reads "One member" rather than a guess. `ClearFilters` is the one
way back to the whole trail: a line of its own under the controls and pushed to their right-hand end,
where it tucks under the range pill and the pills above it do not move when it appears or goes. It
draws nothing at all while nothing narrows the feed. The date pill keeps its value
unprefixed, a range already reading as one.

**A row whose actor is also its subject describes a different event.** The backend writes
`MEMBER_ADDED` three times: an admin adding somebody, a join by invite code, and the creator's own
membership when a group is made. The last two have one person on both sides, where "added a member"
is wrong rather than merely blunt, so the map carries the membership's user uid and that case reads
"joined the group". It is settled before a name is used, because it changes what the row says
happened and not only how it is worded. The group's own name is deliberately not used in a row: the
rail carries it beside every line already.

**One timeline, in every state of the filter.** Rows were cards unfiltered and a line under a filter,
which made one feed two components and two ways of reading the same thing. A row's own sentence names
the kind it is about, so the entity chip repeated a word that was already there, and a connecting
line says more than a box drawn around each row. The kinds that narrow it are a dropdown rather than
a row of chips, because seven chips wrapped onto three lines on a phone and a closed list one of
which is picked is what a dropdown is for. It is a disclosure, not a listbox: the panel holds links,
so the filter stays the URL, the server knows which kind is current and `aria-current` comes from the
path. The cost is that opening the panel needs JavaScript, where the chip row needed none.

**The name above a pinned feed is read, never passed.** A ref is an identifier, not a label, and
passing a name through the URL would render caller-chosen text. It comes from the same map the rows
use, so a membership it could not name and a kind with no screen behind it both read as "one member's
history" rather than guessing.

**The press revalidates nothing, and the feed is measured against one instant.** The pages on screen
are state the server does not hold, so a `revalidatePath` would discard them. The busy flag is plain
state rather than `useTransition`, because a transition is deprioritised by design and a reader who
pressed the button is waiting on exactly those rows: under load the append arrived late enough to
fail a one-second assertion. The page passes its
`now` down, since a row drawn on the server and re-measured in the browser can straddle a minute and
report a hydration mismatch for a difference nobody can see.

**Types are hand-written, against the handoff's advice**, which is what found its three errors: the
failure field is `message` not `error`, `total` reflects the filter as well as the narrowing, and
there are 28 actions not 27.

**`ipAddress` is absent from the type, because a group entry no longer carries one.** The backend
passes no viewer to the mapper for a group feed, and on an account feed it fills the field per entry
and only for the reader's own actions. An address belongs to the person who acted, not to the
household, so there is nothing for this screen to leak and nothing for the type to hold.

**The line a row reads is ours, keyed on the action and the entity together.** `actionMessage` is
English that cannot be localized, names nobody on a membership event and prints the raw role enum, so
it is only the fallback for a pair we have no copy for, and it stands alone there: it is a whole
sentence, and pinned to a subject it would read "Alice Member left group". One action reads
differently per entity, which is why `CREATE` alone is not the key.

**A line is composed, not written.** `auditSentence` returns `AuditToken[]`, each piece saying
whether it is our own copy, a name, a field or a value, so `TokenLine` is the one place that decides
how the data stands out from the wording around it and the copy stays in one place. It was one string
while nothing was drawn differently. Each piece carries its own spacing rather than relying on the
space between two JSX elements, which is lost, and `tokenText` flattens a line back for a React key
or a test assertion.

**A trail is cut into days, so the reader's own zone had to become something the server knows.** A day
section and a bare clock time mean nothing in the container's zone, and nothing reaching the server
carries the reader's: no API field holds a zone, and no request header does either. So the browser
writes `tasklean_tz` itself and the server renders from it. That makes it the one cookie of ours
written outside Proxy, a Route Handler or an action, which is sound here and nowhere else: the value
is the browser's own observation, not a credential, and the browser is the only party that has it. A
first document is drawn in UTC and asked for again once the cookie is there, which is a cost paid once
per browser. Two guards stop that looping: the probe compares against the cookie rather than against
what was rendered, and it refreshes only once it can read back what it wrote, so a browser blocking
cookies stays on UTC instead of reloading forever. Every zone-aware function takes the zone as an
argument and none of them reads it, so the server's render and the browser's hydration cannot form
different opinions, and the cookie is validated through `Intl` before it reaches a formatter, because
it is caller-controlled input. Relative time went with the change: "2 hours ago" under a heading that
already says Today is the same fact twice, and the module had no other caller.

**Today and yesterday are compared, not calculated.** A local day is 23 or 25 hours twice a year, so
yesterday is found by taking the day key of 24 hours ago and comparing keys: the clocks never move by
more than an hour, so any instant on the previous local day still keys to it. One instant decides what
today means for the whole feed, passed down from the page, so an appended page cannot disagree with
the first about where the sections fall.

**The sections are the reader's to turn off, and nothing records that they did.** The switch is
component state. It changes nothing the server holds and nothing another device would want, so a
cookie or a settings field would buy a round trip for a view preference; the cost is that it does not
survive a reload. It sits in the heading row beside the count rather than above the first row, where
it owned a line of its own and read as a band across the page.

**The count is said twice, at both ends of the list.** `total` answers two questions in the same
words: how long the trail is, which is read at the top, and whether the last row on screen is the
last one there is, which is read at the foot beside Load more. A reader who has pressed Load more
three times is nowhere near the heading, so repeating the label is cheaper than moving it.

**What an update moved sits behind a press, with the count in the label.** A task update can move a
dozen fields, and a feed is read for what happened rather than for every value that moved, so the
detail is collapsed and the label says how many there are, which is what tells a reader whether to
open it at all. One change to a field the line already names ends the sentence instead, because
"changed Dan's role from Member to Admin" is the whole event and a card under it would repeat the
field's name to say the same thing. That fold is keyed on the action and entity pair, since only a
pair whose own copy names a field can carry its values.

**An empty feed says something different to a member.** Their rows are narrowed, so "nothing has
happened" would be a lie in a busy household; they are told what they will see instead.

**The second scope is the reader's own account, and it narrows to less than it looks.** `GET
/api/audit-logs/account` takes a group trail's parameters, but every row is already about the one
account the token names, so `entityType` and `entityRef` match what is there anyway and `actorRef` is
the reader on all but the rows somebody else caused. Only the range is worth offering, which is all
`accountFilter` reads. Two things are the account's alone: a row carries an `ipAddress` where the
reader is the one who acted, which a group's rows never do, and five actions keep the backend's own
sentence as their line (`LOGIN_FAILED`, `NEW_DEVICE_LOGIN`, `SESSION_REVOKED`, `DEVICE_REMOVED`,
`ALL_DEVICES_REMOVED`), because the device name, the count or the reason is in that sentence and
nowhere else on the entry. Phrasing those ourselves would throw the detail away, at the price of
five lines that cannot be localized. `LOGIN` is phrased, which does lose whether a sign-in was by
password, by Google or behind a second factor: the backend writes all three as one action with a
different sentence, and no field tells them apart.

### Labels are one screen, and the permissions split per control

A category and a tag are not the same kind of thing, which is why they share a screen rather than a
component. A category is the household's filing system: a task has one, it is referenced by
`categoryUid`, and it cannot be deleted while tasks are filed under it. A tag is a member's label: a
task carries up to five, they are referenced **by name**, and one can be deleted whenever, which
quietly takes it off every task carrying it. Two sections, two lists, one route.

**The gate is per press, not per screen.** Group settings redirects a member out of the sections
that are not theirs, and that is wrong here: both lists are everybody's and only some of the presses
are not. A category is wholly an admin's; a tag is added and recoloured by any member and renamed or
removed only by an admin. So a member sees both lists in full, a Colour press on a tag, and nothing
else. A control they will never have is **not drawn**, where one that is merely unbuilt stays a
disabled button saying so: "coming soon" is a promise, and a permission is not one. The reason sits
in the section's heading instead of beside a button that is not there.

**The add press is in the heading, not under the list.** It sat at the foot of the card, which is
the order the screen is read in but means a household with forty labels scrolls the whole list to
add the forty-first and then scrolls back to see it. The press moved to the top right of the
section and the form it opens to the top of the card, so neither is below the list. That puts the
two halves of one disclosure in the section's heading and in its card, which is why `LabelSection`
owns the state and builds the two forms itself: a Server Component cannot hand a client form the
`onCancel` that closes it.

**Only the reader who may not press something is told why.** Each section carried a line naming what
the reader could do, in both roles. For an admin that line restated the presses next to it, so it is
gone: a note is now a member's only, explaining an absence rather than announcing a permission. The
press itself moved onto the title's row and wears the brand colour, being the thing the section is
for.

**A label is addressed by a uid, and the frontend never saw the change coming on its own.** Both were
addressed by their primary key until the backend gave them a `uid` column and swapped `id` out of
both responses: `CategoryResponse` and `TagResponse` carry a uid, the routes are `/{uid}`, the task
read and write carry `categoryUid`, the board filter takes `?categoryUid=` and `?tagUid=`, and the
trail's own `?ref=` resolves one. What forced it was the tag rather than the category: a
`TagResponse` is embedded in **every** task on the board, so each read handed the browser a database
key. **It is a replace, not an addition**, so the two repositories had to move together: nothing in
between works, which is why the migration and this change belong in one release.

The frontend's half is mostly deletions. `labelIdRule` and `optionalLabelIdRule` are gone, a label
being an ordinary uid now, so `optionalUidRule` takes its own message and its old hard-coded one
("That picture cannot be used.") stops being said about an assignee. `labelId` in the board's filter
is gone the same way, and `roundId` now parses its own digits, which is the honest shape of it: a
completion is the one thing left that the API addresses by a number. And the trail keeps **both**
spellings of the changed field, `categoryId` and `categoryUid`, because an audit row is kept for
good and the ones written before this still carry the old name.

**One link shape changed and nothing was done about it.** A board narrowed by a label is a pasteable
URL, so `?category=12` from before this reads as a uid nothing is filed under and opens an empty
board. Nothing is published and nobody holds such a link, so no compatibility branch was written: a
"if it is all digits, ignore it" rule in the filter would have outlived the problem by years.

**One PUT is refused by its body rather than by the call.** `PUT /api/tags/{uid}` is gated on
membership, and `TagService` then compares the name: a non-admin who sent a different one gets a
403, and the comparison is exact, so changing only the case is still a rename. A rule about one
field of a body cannot be a `@PreAuthorize`, which is one boolean evaluated before the call. The
consequence here is that a member's save **reposts the stored name as a hidden field** rather than
omitting it, since the request replaces the whole tag either way.

**Creating a taken name revives; renaming onto one is refused.** A deleted label keeps its name and
its rows, so creating that name again brings the original back with its id, its colour and the tasks
still filed under it, while a rename onto the same name is a 409. That asymmetry is why the refusal
is **one sentence**, "That name is already taken", and says nothing about deleted labels: on a
create the collision can only be with a live label a reader can see, and on a rename nothing is
revived. Nothing in either response distinguishes a revival from a create, so the screen cannot call
it restored; that would need a flag from the backend.

### A label's colour is data, and only its recipe is a token

Every other colour in the app is a token named by role. A label's is a `#RRGGBB` stored on the row,
chosen by a person and sent to the backend, so it has to stay exactly what it was when it was picked
even if the design moves underneath it. `labels/palette` therefore holds ten hex codes as data, and
that is a deliberate exception to the no-hex-outside-`globals.css` rule rather than an oversight.

What is still a token is how the colour is **painted**. `label-tint` in `globals.css` reads
`--label-color` off an inline style and mixes it into the background, 16% in light and 26% in dark
where the same percentage reads as no colour at all. That keeps the recipe in the one place colours
are defined while the value stays dynamic, and it is why the chip tints rather than fills: the text
stays the normal foreground, so no swatch can come out unreadable in either scheme. The palette is
ten mid-tones for the same reason, since a 16% mix of anything near black or white is no colour.

### The pickers are listboxes, and an absolute panel needs a width

A colour and an icon are each one circle that opens a grid. A popup that **posts a value** is a
listbox by the same reasoning `LocaleSelect` settled, not a disclosure: focus stays on the button,
`aria-activedescendant` names the active cell, the panel cancels `mousedown` so a press is not
preceded by the blur that closes it, and Enter and Space cancel the default or the browser fires a
second toggle. `useDisclosure` is for a popup that navigates, and it carries none of that contract.
The grid has five **fixed** columns so the up and down arrows can move by a row, which a wrapping
row could not offer: the column count would depend on the viewport and the keyboard cannot read it.

The trap, measured in a browser rather than reasoned about: an absolutely positioned box shrinks to
fit the width its **containing block** offers, and that block is the 44px trigger, so the grid came
out one cell wide until it said `w-max`. The panel's padding is what the chosen cell's ring and its
offset need, or the ring is clipped at the edge.

**Nothing on this screen works without JavaScript**, which is a step down from the rest of the app
and taken knowingly. Revealing the add form, a row that swaps into an editor and the confirm step
are all client state. The list reads first and the fields appear on a press, because a permanently
open form at the head of each section is 250px of empty inputs above the thing a reader came to see.

### The board is read from the URL, and the backend answers all of it

`/app/groups/[uid]` is the tasks. Ten parameters carry the whole of what it shows, so a narrowed
board is a link somebody can paste and a reload lands on the same screen. Nothing is filtered,
ordered or paged in the browser, which is the opposite of what phase 5 originally planned: the
endpoint took every axis in the end, so a client-side pass would only be a second, disagreeing
implementation. **React Query never earned its place here** for the same reason, the URL being the
only state there is.

**Sending no status is what asks for the to-do list.** The endpoint reads an absent status as
`TaskStatus.OPEN`, so the default is written as nothing at all rather than as the pair it stands
for, and clearing the filters is a bare path. Two of the endpoint's refusals are headed off in
`taskApiQuery` rather than discovered at runtime: `assignedToUid` with `unassigned` is a 400, which
is why `?who=` is one field, and `CUSTOM` recurrence is refused, so it is not offered.

**The page size is a URL axis, not a cookie like the layout.** A page number means nothing without
the size it was counted at, so `?page=3` and `?size=50` are one coordinate and a link somebody sends
has to carry both or show them different rows. That is the whole difference from the layout, which
is a cookie precisely because it says nothing about which tasks are on screen. Four sizes are
offered, 10, 20, 50 and 100: the endpoint binds `@Min(1) @Max(100)`, so a typed `?size=5000` is
narrowed to the default rather than earning a 400, and the default is the endpoint's own 20, left
off the URL so an untouched board stays at the bare path. The control is a dropdown of links, the
shape the trail's menus and the stats window already run, so the server decides which size is on and
JavaScript only opens the panel. **It opens upward**, being the last thing on the page: a panel
dropping down from there opens past the end of the list, and a reader on a phone would have to
scroll to the choice they just asked for. `PANEL_UP` is that anchor, composed from the same box as
`PANEL` rather than layered over it, since two vertical anchors in one class list are settled by the
stylesheet. **Changing it returns to the first page**, since page four of ten
pages is not page four of two, which `boardHref` already did for every other axis.

**Two presses had to be taught to keep it.** The panel's submit is read back through `taskQuery`, so
an axis the form does not hold comes back as its default: the size rides along as a hidden field,
exactly as the search does, or applying a filter would quietly resize the board. Its `Clear filters`
link was the one place the board's URL was written by hand, which is now `clearFiltersHref`, keeping
the search and the size and dropping the rest. Neither is a filter: one has its own box on the bar
and the other hides nothing.

**The total is said once, on the bar's rule, and the pager counts nothing.** `Showing 41 to 60 of 83
tasks` was the pager's own line and it was three facts to read where a reader wanted one, so the
count moved above the list as `83 tasks` in the smallest label the scale has, and the pager is the
two steps and the size. It also retires the one reason the board read `size` off the response rather
than from its own query: that number existed to spell the range honestly. A board that failed to
load passes `null` rather than `0`, so an outage never reads as an empty household.

**The pager's own pills are 32px**, under the app's 44px floor as a card's own halves are. This row
is the last thing on the board and the least used thing on it, so at the bar's height it read as a
second bar competing with the controls that matter. The height came down twice, 44 to 36 to 32, and
the side padding went the other way on the second pass, 16px to 8 and back to 12: a pill shorter
than it is wide reads as a pill, where the same height with 8px of padding reads as a tab. The
chevrons are 14px. The rows the size dropdown opens stay at 44: a menu is where a choice is actually
made, and those rows are the shared ones every other filter menu draws.

**The controls are one bar, not a row of pills.** Six pills were built first and dropped: the row
never fit a phone, and setting three things cost three page loads. One `Filter and sort` panel holds
every axis and applies in a single press, as a GET form posting to the board's own path, so the
whole screen still works with no JavaScript. The panel never posts the page, which is how a new
filter starts at the first one.

**The cards layout gives up the app's column, and the list keeps it.** 1200px is the width the whole
app is framed at, which leaves a 1920px display about 336px of the content area unused. A card is
worth about 300px, so that space is another column of tasks, where a list row spanning 1536px is
only harder to read. The cap therefore moved off the shell's wrapper and onto each section as
`SECTION_COLUMN`, which the board drops in the cards layout and nothing else does. The shell still
owns the padding, so a section only chooses its own ceiling.

**The columns are a container query, not a breakpoint.** A window breakpoint cannot see the rail
standing beside the board, so four columns at 1920 would have been squeezed into the width the rail
leaves rather than dropped to three. The list's wrapper is an `@container` and the steps read the
board's own inline size, so a collapsed rail is answered without anything being threaded down.
The steps are 576, 1024 and 1280px, chosen to keep a card near 300px and wider: that is what fits
its priority mark and due chip on one line rather than stacking them.

**The board carries no heading.** It had an `h2` and a line under it saying what a board is, which
is a sentence a reader reads once. The rail's card already holds the group's name as the `h1`, and
the screen opens on the tasks instead.

**One panel does every job, and the URL says which task and whether it is a new one.** Reading a
task, editing it and creating one are the same shape of thing in the same place, so they are one
panel rather than a panel plus a route plus a modal. `?task=<uid>` reads and `?task=new` creates,
which keeps the board's rule that what is on screen is the URL: each is a link somebody can send,
each survives a reload, and the way out of either is an ordinary navigation. `new` is safe as a
reserved value for the same reason the `new` and `join` group segments are, a uid being a UUID.

**Editing is state, though, and that is a reversal.** `?edit=1` was the URL's job until it was not
worth what it cost: editing is something the reader is doing rather than a place they are, and every
press of Discard was a navigation, a server round trip and a history entry to walk back through. As
state it is instant, the facts come straight back, and the task's own link still means the task.
The two things it gives up are a link that opens the editor and an editor that survives a reload,
neither of which anybody asked for.

**Creating is not state, and the reason is the navigation it crosses.** Taking it out of the URL was
tried, for the symmetry: a flag in a provider in the signed-in shell, set by either Add task press
and read by the board, since the presses are in the chrome and cannot reach the panel. It does not
work, and not for a reason tuning would fix. The flag has to be cleared when the panel is done with
it, and clearing it on unmount is what the App Router's Strict Mode turns against you: in dev it
mounts, unmounts and remounts, so the cleanup clears the request between the two mounts and the
remount reads nothing. Not clearing it leaves an empty form springing open on the next visit to the
board, and clearing it in an effect on arrival is the cascading render React's own lint rules refuse
outright. The URL has none of these problems, which is rather the point of it: a request that has to
outlive a navigation is what a URL is for. Editing crosses no navigation, so it keeps none of the
cost.

**A created task's facts arrive with the URL that names them.** The save answers with a uid, which
the panel replaces `?task=new` with, so `creating` and the task's facts change in the same render:
the form stays up until they are there and nothing flashes in between.

**Only a panel the URL holds wears a cross.** The editor's leading press was a cross too, and it
read as a lie: it put the facts back and then navigated away from them, so a reader saw the task
they had been editing appear and vanish. It leads back into the panel rather than out of it, so it is
an arrow, and the facts behind it keep the one cross. A task being created has nothing behind it,
so there it is a cross again, and a real link, the URL being what holds it.

**The panel is an overlay, not a column.** It was in flow beside the list, which cost the board
22rem and left the cards grid reasoning about a width it could not see. As an overlay it costs
nothing, and the grid is the same whether a task is open.

**The form posts every field, because the endpoint replaces the task.** `PUT /api/tasks/{uid}` takes
the task as it will then be, so a form holding ten of its eleven fields would quietly clear the
eleventh on every save. That is the whole reason creating and editing are one component: a create
form missing a field is merely incomplete, where an edit form missing one is destructive. The two
modes differ by which action runs and whether a `taskUid` rides along, and nothing else.

**The due date is two fields for the reader and two on the wire, and only one of them is a
moment.** A task due Tuesday needs no time, and asking for one makes everybody type a number they
do not mean, so the form holds a day and an optional clock time. The endpoint now stores exactly
that pair, on the household's own clock, which ended the 23:59 sentinel: an absent `dueTime` is the
absence itself, and `TaskDue` on the backend is the one place that reads it as the end of the day.
Our wording inherits that for free by trusting `overdue` rather than recomputing it.

**A day with a time converts; a day without one does not.** "19:00 on the household's clock" names
a moment, so it is drawn on the reader's own clock like every other timestamp and typed back the
same way: a reader in Denver sees the household's 19:00 as 11:00 and saves their 11:00 as 19:00.
"Sometime Tuesday" names no moment, so there is nothing to convert. Treating it as the 23:59
deadline and converting that was tried on paper and measured: it lands on the same date for every
reader behind the household and on the **next** date for anyone ahead of it, so Tokyo would draw
the household's 20 Nov as the 21st. A date that is simply wrong is worse than a board using two
calendars, so an untimed task keeps the household's day and is named against the household's today,
which is also the calendar the endpoint judges it late on. `tasks/due/moment` is the one place both
of those decisions live, so the board, the form, the round guards and the history cannot drift.

**Both clocks are passed down, never read.** The board already awaits the group and guards on it,
so the household's zone costs it nothing. A Server Action has no route params, so it reads the
group for the zone instead, `getGroup` being `cache()`d; a read that answers with no zone falls
back to the reader's own, which is what the board drew with before the household had a clock at
all, since V46 backfills every group and an absent value is a broken response rather than an unset
household.

**A `LocalTime` may or may not carry its seconds.** Nothing pins whether Java writes `19:00` or
`19:00:00`, and a picker matches on the string, so one with seconds would silently find no row.
The quiet hours had already hit this and kept a private normaliser; `time/clock` is now the one
copy, and it checks the ranges as well as the shape, the value reaching both a formatter and
`instantOn`.

**A time of day with no day to sit on is a 400 and the column forbids it.** Clearing the day clears
the time with it, so the pair is never built rather than reported, and `taskSchema` carries a refine
as the backstop for a form posted with no JavaScript.

**A repeating task needs a date, settled in the schema.** The backend refuses that pair with a 400
carrying no code, which is indistinguishable from any other malformed request, so the rule is a
refine on the object reporting itself on `dueDate` rather than a line the reader only sees after a
round trip.

**A task no longer has to carry a priority, and a radio is what makes that awkward.** The backend
dropped it from the fields a write requires, leaving the name as the only one, so the schema takes
an empty value and the form starts a new task with nothing on the track rather than defaulting it
to Medium, which was only ever there because the write would have been refused without it. A radio
group has no way back to nothing, so the press on the one already ticked clears it, which hangs
off the click rather than the change, a value that has not moved firing none. A fourth pill for
nothing was the alternative and reads as a fourth priority.

**Neither write redirects.** An action that redirected would have to be handed a path by the request,
which is an open redirect waiting to happen, or build one itself and lose the board's filter. The
form already holds the path and the query, so it navigates to the task it saved; without JavaScript
the panel simply reports the save, and the task is saved either way.

**Two rules about optional fields came out of this.** A rule for a field nobody filled has to accept
the empty string, which `dayRule` did not: it checked the shape first, so the `|| undefined` written
after it could never run for an empty value. And a rule a component also runs has to take the shape
the component holds, not only the text a form posts, since `validateTask` runs the same schema on
live state where a tickbox is a real boolean.

**The assignee dropdown names the reader once.** It offered `Me` and then the whole roster, the
reader included, so two rows meant the same board and the second one won on nothing. The two answers
that name nobody now sit above a rule and the people below it, the reader first as `Me (their name)`.
The row keeps posting `me` rather than their membership uid: that token is what makes a filtered
board a link anybody can open as themselves. A typed URL may still name their own uid, which means
the same board, so `whoValue` folds it onto that row rather than showing Anyone for a filter that is
on. The rule is a property of the row below it rather than an option of its own, so the listbox's
keyboard arithmetic is untouched, and it is drawn as decoration rather than as a `separator`,
because a listbox may own nothing but options and a row it cannot own is a row screen readers may
report wrongly.

**One declaration for what the controls offer.** `WhoChoice` and `LabelChoice` existed four times,
once in the page helper and once in each of three components, and they had already drifted: the
page's `LabelChoice` had no `color`, so the tag strip drew every swatch in the default colour while
the component that drew it declared a field the page never filled. They live in
`tasks/filter/filter.types` now, which is the one module both the page and the controls can import.

**A label's pill wears its own colour, and picking one deepens it.** A dot beside a name made a
strip of categories read as words with punctuation, where a household picks a colour and an icon
per category precisely so it can be recognised without reading. Filling the picked pill with the
stored hex was rejected for the reason `LabelChip` was never filled either: the palette is chosen
for labels, not for text to sit on, and any hex a member picks would eventually make a word
disappear. So the same mix goes from 16% to 38%, the border goes to the colour itself, and the
text keeps the foreground token, which leaves the picked pill obvious and readable in both
schemes. It is one utility with `:has(:checked)` inside it rather than two behind a variant,
because two utilities setting the same two properties are settled by the stylesheet's order rather
than by the class list. Rendered in both schemes before it was kept.

**The dot comes back for a tag, on the picked pill alone.** A tag carries no icon, so the dot is
the only mark it could have, and on every pill at once it is the punctuation the category strip
was rid of. On the picked one it earns its place: it says which pill is on outright, rather than
asking the reader to tell two strengths of one mix apart, which is all the deepened tint says by
itself. `markOn` gates it, the input being the `peer` and the mark hidden until it is checked, so
the panel still needs no JavaScript for it. The wrapper is `flex` and not `block`, a block one
laying the sized dot out inline and drawing it at no size at all. The task's own tag chips wear
the dot unconditionally, their tint being the pale 16% one and no pick to speak of.

**A strip is scrolled by the wheel and by hand, because its scrollbar is 6px at the foot of a
panel.** A trackpad already swipes it; a mouse had nothing but that bar. The wheel listener is
ours rather than React's `onWheel`, which is registered passive and so cannot stop the panel
scrolling vertically at the same time, and it hands the wheel back at either end so the reader is
never stuck on a strip that has no further to go. The drag is a mouse only, a finger having
scrolled it natively all along, and it costs the click it ends with: a pill sits under the cursor
the whole way, so without swallowing that click a drag would also change the filter. Five pixels
of slack keeps an ordinary press a press, and the click is cancelled in the capture phase, the one
phase that runs before a label hands the press to the input inside it.

**Each field collapses, and a collapsed one is hidden rather than unmounted.** Six axes open at
once made the panel a wall that scrolled before Apply on a phone, so the legend became the press
that shows and hides its own choices. The trap is that unmounting the choices takes their inputs out
of the form, so tidying the panel would silently clear whatever was already filtered: the body is
`display: none` instead, which a form submission ignores. A field opens on arrival only where
something is picked, read from `appliedAxes`, which is also what the trigger counts, so no applied
filter is ever hidden behind a plus. The hiding itself cannot be tested here, jsdom loading no CSS,
so the tests pin `aria-expanded` and the fact that a collapsed field still posts, and the collapse
is measured in a browser: all six closed, the panel fits a 390x844 phone without scrolling.

**The panel writes the URL itself, because a native GET posts empty fields.** Every axis is a form
field, and a field nobody touched still posts: applying a filter on priority alone left
`?category=&tag=&who=` on the URL, narrowing nothing and saying it did. So the submit is taken over,
the form read back through `taskQuery` and written out through `boardHref`, which is the one place
the board's URL is composed. Stripping the empty values on the way would have worked too and was
rejected: it would be a second implementation of what is a default and what is not, and it would
drift from every link the board already builds. The native post stays for a browser with no
JavaScript, where an empty parameter is read as absent anyway.

**The panel is a sheet where the phone's bar is, and a dropdown where it is not.** `GroupBar` is
`fixed` over the end of the page below `lg`, so a panel hanging off its trigger put its own footer
under the bar on a short phone, with Apply unreachable. No cap fixes that: the panel's distance to
the bar depends on where the page is scrolled, which CSS cannot read. Pinning it above the bar
instead is correct at any scroll position, and it puts the controls where a thumb is. The band the
bar reserves is `--spacing-shelf`, written once beside `--spacing-header`. The one trap is that
`container-type` makes an element the containing block for a fixed descendant, so the cards grid's
`@container` has to stay off this panel's ancestors; it sits in the sibling below the bar.

**A dropdown inside a scrolling panel goes in flow.** `FilterSelect`'s list was absolute, which the
fields box clipped: most of it was drawn under the panel's footer with no way to scroll to it. An
in-flow list extends the box's scroll content instead, so it is always reachable, and the fields
below it being pushed down costs nothing when every answer is one line. The ARIA contract is
unchanged, the list being a listbox either way.

**The layout is a cookie, the filter is the URL.** `tasklean_view` holds `list` or `cards` because
it is the reader's own preference and should follow them into the next group, where a filter should
not. Only an action may write a cookie, so the control is a form whose submit buttons carry the
value, and it works without JavaScript in both of its shapes: pills where there is room, a dropdown
on a phone.

**The search replaces the URL and never submits its form.** `requestSubmit()` on a GET form is a
document navigation, so every settled keystroke reloaded the page and the arriving document put its
own older `q` back in the box. The group list's search avoided that by calling `router.replace` in a
transition, and the board now does the same, keeping the form only for a browser with no
JavaScript. Its debounce is 600ms against the group list's 300, a task being searched for by
phrase rather than by one word.

**Who may change a task is a third permission model.** `canEdit` on the backend is the author or a
group admin, where every member may view, complete, skip and claim. It is read per row rather than
per screen, and like every role check here it is UX: each press still handles its own 403.

**A row carries two lines, because one line could not hold the answers a reader scans for.** When
a task is wanted leads the row, what it is goes on the upper line and how it behaves on the
lower: the date, then the name, the category, the status and the priority; the repeat and the
photo proof below. One flex row had already run out of width at a desk once a category's full name
was in it, and a phone had nothing left for the assignee. A grid is what lets one tree draw both
shapes, the pills riding beside the name where there is room and dropping under it where there is
not. The date, the assignee and the menu **span both lines and are centred down them**, each
answering for the whole task rather than for its upper line.

**The date is digits in a fixed slot, kept even where there is no date.** A column this narrow
cannot also say "tomorrow", so the wording went to the title and the bubble over it. It is drawn in
the task's own name's size: a muted date beside a full-strength name read as a footnote to it
rather than as the first thing on the row.

**The digits keep one colour, and the warning is a rule under them.** Colouring the date itself
made a board read as three kinds of date rather than one column of them, and the two warning tones
are the quietest text on the card at 16px. Now the digits are the foreground colour at Semi-Bold
and a 2px rule under them carries the tone, full strength rather than subtle, since 2px of colour
has nothing to be read against. Nothing is drawn under an ordinary date, so a board of them is a
clean column and the two that matter are the only marks on it. `--text-body-lg-strong` is a new
token: the design's own task card asks for a Semi-Bold title at that size and its scale has no
entry for one, and a `font-semibold` beside `text-body-lg` would have been two utilities fighting
over one property. The width is fixed rather than the content's, or
every name down the board starts at a different left edge, and the year is left off unless it is
not the one being read in, which only a yearly task reaches. The camera that led the row before
now sits with the repeat on the lower line, where there is room for its word.

**The open menu has to outrank the rows under it, and a sheet on a phone.** Every row is
positioned, so the rows below paint later: the menu's own wrapper is raised from `z-10` to `z-30`
while it is open, or the next row's three dots sit on top of the panel hanging over them. Pinning
it to the foot of the screen was tried twice, first below `lg` and then on the phone alone, and
was wrong both times: a menu belongs under the thing that opened it, which is the dots where they
are drawn and the row itself where the hold is. What the foot of the screen was protecting against
is real, the group bar being fixed over it up to `lg`, so the panel measures the room under itself
as it opens and hangs upwards where there is not enough, which is the one part of this CSS cannot
answer.

**The marks are written once and placed twice, which is the one duplication here.** They belong at
the end of the pills on a phone and on a line of their own at a desk, and no single container can
be both: the pills are nowrap at a desk so a long name truncates beside them, where a wrapping
container pushes the pills onto a line of their own instead. One copy is `sm:hidden` and icon
only, the other `hidden sm:flex` with the words, and a hidden copy leaves the accessible tree, so
nothing is announced twice.

**The three dots are a desktop control, and a phone holds the row instead.** A 44px press on every
row is width a phone has not got, and keeping it for assistive tech alone would leave a focus ring
on something invisible. Nothing is lost by dropping it, because the open task carries Edit and
Delete of its own, which is the path for anybody who cannot hold a finger down. `useLongPress` is
touch and pen only, a mouse having the dots and a held mouse meaning to select; it gives up once
the finger moves, every scroll starting as a press, and it **swallows the click the press ends
in**, which would land on the stretched link and open the task over the menu just asked for.

**The row became a client component for that hold alone.** The handlers belong on the row's own
element and cannot be pushed further down, so `RowPress` takes the cells as `children` instead and
every one of them is still rendered on the server. It holds the menu's state too, two things
opening it.

**Every reader gets the menu, so View is in it.** Drawn for the author or an admin alone, a hold
would do nothing on most rows of most boards. View is the row's own link, so the menu is never
empty, while Edit and Delete stay gated.

**An unassigned task is drawn exactly like an assigned one.** A small "Anyone" pill beside a
column of avatars read as a different kind of thing and the eye stopped on it. `Avatar` already
falls back to a person where it is given no name and no picture, so the pool wears the same
circle.

**A row's Edit is the one thing allowed to ask for the editor from outside, and it needs the
URL.** Editing is the panel's own state precisely because it crosses no navigation, but a press on
the board does cross one: the panel is not open yet. `?edit=1` is that request, the same reasoning
`?task=new` already rests on, and it is taken back out of the URL on a discard or a save, so a
reload never reopens a form nobody is in. The panel resets that state when the task or the flag
changes, or Edit on a second row would show the first one's facts, which is what the plain
`useState` did.

**A whole-row link and a menu inside it cannot both be elements.** A button nested in an anchor is
invalid, and a menu outside the anchor leaves most of the row unclickable. The link is therefore
stretched over the row with `after:inset-0` and the menu sits above it on `z-10`, which is the one
arrangement where the row opens the task, the menu opens the menu, and there is still exactly one
link per row. The row wears the focus ring on the link's behalf with `has-[a:focus-visible]:`.

**The layout picker had to become one control, because the phone's could never have worked.** Two
shapes shared the choice: pills from `sm`, a dropdown below it. The dropdown's rows were the
submit buttons of a form inside the panel, and each one closed the panel as it was pressed. React
flushes a discrete event's state update before the browser performs the click's default action, so
the form was out of the document by then, and **a form taken out of the document during a click
never submits**. Verified against Chrome on a page of plain HTML doing the same thing: the
navigation never starts. The cookie was therefore never written, and the phone's picker did
nothing at all. One picker replaces both: a pill that moves along a track of two, the chosen
layout carrying its name and the other drawn as its icon alone, with the name still read out. It
fits a phone, it is the same control everywhere, and nothing in it closes anything.

**Seven reads at the most, run together and reported separately.** Only the board's own failure
costs the reader anything they came for; a failed roster or label read costs a filter field. The
open task is read by uid rather than found in the page, because `?task=` may name one the current
filter or page does not hold, and a uid that is gone opens the board rather than an error.

**A read of what the URL named cannot share the group's own catch.** `isGroupUnavailable` is true
for 403 and 404 together, deliberately, because a group that is not yours and one that does not
exist must read alike. The task, its history and the round are addressed by uid, so a 404 there is
that thing being gone, and routing them through the same helper sent a reader following a link to
a deleted task out of the group entirely, to "that group is not available". They have their own
catch instead: a 404 is null, a 403 still bounces.

**The panel is not modal, because nothing behind it is dimmed.** A dimmed page is what makes an
overlay modal in fact, and the panel started that way; without the dim the board behind is plainly
usable, so every piece of modality had to go with it. A focus trap behind a page that looks
interactive is worse than no trap, since nothing on screen explains why Tab will not leave. A
transparent full-screen link would swallow presses on a board the reader can see. Freezing the
page's scroll stops them reading the list the task came from, which is the point of leaving it
visible. What is left is a named `role="dialog"` that takes focus on arrival, because it arrives by
navigation, and closes on the one press in its header, on Escape, or on a press anywhere outside
it.

**The lightbox is modal, and it is the same reasoning rather than the opposite one.** What made a
trap wrong for the panel was a page that still looks usable behind it. A picture opened over a scrim
is the other case: nothing behind it can be read or pressed, and there is nothing half-typed to
throw away, so the trap is what a reader wants. It is a native `<dialog>` opened with `showModal`,
which is the only cheap way to get that trap correct, along with an inert page, Escape, and focus
handed back to the press. Hand-rolling those on a `fixed` div was rejected: `useDisclosure` gives
Escape and the focus return but no trap, so Tab walks into the board behind the scrim, and its
press-outside never fires because a full-screen overlay has no outside.

**The top layer is worth as much as the trap.** The app has a ladder already, the phone bar at
`z-40`, the header at `z-50` and the panel at `z-60`, and the task's own photo sits **inside** that
panel. A div overlay would have to be a fourth rung on a ladder a common component has no business
knowing about. `showModal` puts the dialog in the top layer, so it carries no z-index at all.

**Never set `display` on a `<dialog>`.** The overlay shipped with `flex` on the dialog itself, to
centre the picture, and an author class beats the browser's own
`dialog:not([open]) { display: none }`. So a closed dialog was a `fixed inset-0` scrim at 95%
opacity over the whole page, from the moment any task with a photo rendered. **No test could have
caught it**: jsdom loads no CSS, so a cascade conflict is invisible to the suite, and the project's
own rule already says layout is checked in a browser. The lesson is the narrow one, that a dialog's
`display` belongs to the browser, and the centring goes on a box inside it.

**The picture is mounted only while the lightbox is open, and the test for that is not a role
query.** An `<img>` left in the DOM is fetched whether anybody opens it or not, which on a panel
full of photos is the weight this whole branch exists to cut. The first version of the test asserted
the picture was absent with `queryByRole`, and it passed with the condition removed: jsdom hides a
closed `<dialog>`, so a role query cannot tell "not mounted" from "not visible". `container.querySelector("img")`
can, and three tests now fail when the condition goes. Found by mutation, not by review.

**The overlay is a bare `<img>`, which is the one place that is right.** Every other upload is a
background, because a background that 404s paints nothing where an `<img>` draws the browser's
broken glyph. Here there is no fallback to protect, since a lightbox is only reachable from a
thumbnail that already drew, and `max-h-full max-w-full` on a natural-size `<img>` is the only thing
that fits a big picture to the screen without blowing a small one up. `next/image` cannot: `fill`
upscales to the box and also covers the whole overlay, which would break the press on the surround.
The rule it breaks exists for assets the optimizer can fetch, and ours is behind the session, which
is why the picker already passes `unoptimized`.

**Three accessibility findings on this branch were the same mistake: an attribute where an element
belonged.** The lightbox's press-outside was a `<div onClick>`, which is neither focusable nor
keyboard-reachable, and the crop window was a `<div tabIndex={0}>` carrying the drag and the arrow
keys. Both are real buttons now, which is the reasoning the tickbox rule already carries: what the
browser gives beats what a role re-implements. The lightbox's is `aria-hidden` and out of the tab
order deliberately, being a pointer shortcut that Escape and the close press already serve, and the
picture is raised over it so pressing the picture still does nothing. The crop window announces as a
button and does nothing on Enter, which its own name heads off. **`role="application"` was
rejected** even though it is the honest role for a surface panned in two dimensions, and the only
one that would let a screen reader's arrow keys through to us: it is still a non-interactive role to
the rule engines, so it would have changed the semantics and kept the finding.

**The `role="group"` was the one of the three that was not wrong, only unnecessary.** The cropper's
window, slider and two presses are form controls, so a `<fieldset>` with an `sr-only` `<legend>`
says natively what the role and an `aria-label` said by hand, at the cost of the `min-w-0` every
fieldset here needs. The share's two tracks hold links rather than controls and keep the role: there
is no native tag for a group of links, so the rule that flags them is wrong about those and a
fieldset around links would be worse than the finding.

**The surround is two tokens that never follow the scheme**, like the QR code's and the theme
picker's swatches. A picture is read against a dark field in either mode, and `bg-foreground/80`
would have been a white scrim in dark mode.

**The last two are the reader's only, because the editor has work to lose.** A press outside is how
an overlay is dismissed, and nothing behind this one is dimmed, so a reader pressing the board
plainly means to leave the task. The same press over a half-typed task would throw it away with
no warning, which is why `dismissable` is a flag the caller sets rather than something the panel
does. It listens on `pointerdown` rather than `click`, so a press on a row behind the panel closes
the task it holds and still follows the link to the one pressed.

**Escape is the same flag, because in the editor the key already means something else.** It was
bound unconditionally at first, which read as the standard for a dialog. Inside the form it is the
key that closes the colour grid and the tag box, and neither stops it bubbling to the document, so
one press closed the picker and discarded the whole task with it. Nor is there an undo: the form
is state, and what was typed is gone. A dialog with visible ways out and no scrim loses little by
leaving Escape to the panel that has nothing unsaved, and the two dismissals then say one thing
rather than disagreeing.

**Taking focus is tied to arrival, not to the close href.** The effect that focuses the panel also
held the Escape listener, so its dependencies were the href and the router, and it ran again on
every render: each keystroke in the editor moved focus back to the panel and the next character
went nowhere. Only the first letter of a task's name ever landed. Splitting the two effects is the
fix, and it is the right shape anyway, since focus belongs to opening rather than to the target of
a press. A test caught it only because the router mock returned a fresh object per render, which is
what the real one must never do.

**The header carries the way out and what the mode puts beside it.** A title there had about 300px
on a 390px phone next to a 44px press, where a task's name runs to 100 characters, so the name is
the body's own heading instead and the bar holds the presses: Complete and Edit while reading,
Discard and Save while editing. That the editor's Save sits outside its `<form>` is what `form=`
exists for, and it beats lifting the whole form's state up a level to reach it.

**The facts are one card, and the task's own state is pills above the name.** Status, priority and
category are what a reader checks first and they fit on one line, where assigned to, due date,
repeat, estimated time and photo proof are five labelled rows that only make sense read down. Tiles
in a row were tried for all of it and dropped: four of them need about 120px each, which a phone
cannot give, so half the panel's facts reflowed to two by two and the grouping stopped meaning
anything.

**A new tag is written before the task is.** A task's save posts tag names alone, so a colour can
only be kept by the tag existing in the household, and the choice was between creating it on the
press or creating it on save. The press wins because the reader sees the tag in its colour straight
away, and the cost is honest: a discard leaves the tag behind, exactly as adding it on the labels
screen would. A name the household already holds needs no call at all, and the 409 that says it was
taken is treated as the tag being there rather than as a failure, a create being the only thing
that revives a deleted label.

**Deleting is permanent, and so is archiving, which is why the two read differently.** The backend
has both and neither can be walked back, so the difference has to be in the wording rather than in
the mechanics: a delete takes the task and its rounds, where an archive keeps both and only takes
its place on the board. Both confirm in place, the way every other irreversible press here does,
and only the delete is painted red.

**One press is the whole of finishing a task.** `POST /api/tasks/{uid}/complete` takes an empty
body, and omitting `minutes` makes the backend snapshot the task's own estimate, so the common case
has nothing worth typing and a round nobody timed is never counted as zero. Everything else a
completion can carry is a way off that press rather than a second press beside it: a chevron in the
same pill, one menu row, and the primary action stays one thing. It is a real `<form>` posting the
same action the longer view posts, which is one write path and works with no JavaScript.

**A task asking for proof has no one-press path at all.** With `requiresPhotoProof` the backend
refuses a round carrying no photo, so offering the simple press there would be a press that always
fails: both presses read `Complete with proof` and open the view instead. The photo is offered on
**every** task, not only those that demand one, because somebody may want to show the work whether
or not the household insists and an empty field costs nothing.

**The round's own view is the panel's third mode, not a dialog.** Editing is panel state so a
discard leaves no history entry, and recording a round is the same kind of thing: a half-typed note
must not survive in the URL and backing out must put the facts straight back. `COMPLETION_PHOTO`
presigns against the **task** rather than the group, which the backend's own `UploadSecurity` says
(`canView` on the target uid), and unlike a task being created the task here always exists, so the
submit only has to wait for the bytes.

**Not due yet was questioned, and the backend changed instead.** The rule had been kept once, on
the grounds that recording early rolls the schedule forward. It was wrong for the product: a due
date is a deadline, not a start date, and somebody who mopped the floor on Thursday for a Saturday
task had no way to record work that really happened, where late was allowed all along. The backend
now takes a round against a date still ahead, leaves the repeat on the task's own day, and caps it
at one run ahead per period with `TASK_ROUND_ALREADY_AHEAD`. Skipping early is still refused, a skip
being a statement that a round went by and nobody did it.

**The dated refusal went with it.** `TASK_ROUND_NOT_DUE` is now reachable only on a skip, which does
not exist here, so the read of the task that existed to date that one line is gone and
`recordableFrom` with it: it will come back with skip, where it means something again. The line
itself stays, phrased without a date, because an older backend build is plausible and the sentence
costs nothing.

**The double tap is ours to stop, not the backend's to report.** The cap on running ahead is what
answers a second request, but it answers it as a refusal, and a refusal after a success reads as
something having gone wrong. The two presses are two forms with two pending flags, so `TaskReader`
holds one `recording` flag and hands each press the other's state. Swallowing the refusal instead
was turned down: it hides the genuine case, somebody pressing again a minute later, where the
sentence is true and the facts beside it have already moved.

**A past due date is the picker's job and the field's refusal.** The endpoint refuses a new task
dated before the caller's own today, judged in the offset we send, which is one more reason the
write carries one. `min` on the date input is the whole of the prevention, and it is set on an edit
too: the backend lets a task keep a date that has gone by, since a PUT carries the whole task and
refusing it would leave every overdue task unrenameable, but there is no way to say "today, or
exactly the value already here" to a date input, and a stored past date shows and posts whether the
browser calls it in range or not. The rule cannot live in `taskSchema`, which knows neither today
in the reader's zone nor the task's stored date, so `TASK_DUE_DATE_PAST` is routed to the field
like the member pickers' own 404s, and `taskFieldRefusal` is now the one place a write's
field-level refusals are read.

**A task with nothing left to record offers nothing.** The press was drawn whatever the task's
state, and a one-off that was already done therefore offered a press the backend answers with
`TASK_INSTANCE_ALREADY_RECORDED`. The rule is read off the backend's own behaviour rather than
guessed: recording a round on a repeating task rolls it forward and sets `TODO`, so `COMPLETED` is
only ever a one-off that is finished, and `ARCHIVED` takes nothing at all. Drawing it disabled was
turned down: a disabled press is for something unbuilt, where this is a task that is simply done,
and the Done pill above its name already says so.

**The filter's states are worded by the status they stand for.** The filter said "Completed" where
the pill on the task it found said "Done", which is the same drift a hard-coded list always ends
in, so `STATE_OPTIONS` is built from `statusLabel` instead. The archived state came along with it
and now reads "Retired" in both places.

**A task has an owner as well as an assignee, because recording a round used to inherit the
task.** Doing an unassigned repeating task once made it yours for ever, which is the opposite of
what a rota is for, so the backend now carries two members: `assignedTo`, the round in hand, and
`defaultAssignee`, whose task it is between rounds. A finished round hands `assignedTo` back to
`defaultAssignee`, so helping out costs nobody their Saturday and a task that belongs to one person
still comes back to them. Only a one-off is claimed by being done, where there is no round to come
and the credit is the assignment.

**The two pickers sit side by side, and only a repeating task draws the second.** A one-off has
nothing to hand back, so an owner on it says the same thing as its assignee: the field is drawn for
a repeating task alone, and a task saved as a one-off is saved with no owner. Beside rather than
under, because they are two answers to one question and a reader compares them: `Assigned to` then
`Task owner`, halves of one row like repeat and priority. "Task owner" over "Default assignee",
which is the backend's own word and reads like a database column, and over "Normally assigned to",
which is the longest label on the form for the smallest field.

**The pickers mirror each other while the other is empty, and stop for good once an owner is
picked.** The backend hands an open round to an owner the moment one is first named, so a form that
showed an empty assignee beside a new owner would save something it never displayed. Mirroring
without end is just as wrong: "Mark covers this round for John" is the case the two fields exist
for, so the first deliberate pick on the owner ends it. Our own form posts both fields on every
save, so what it shows is what the backend stores, whatever that transition rule would have done on
its own. The one case left is clearing the round right after naming an owner, which the backend
fills anyway on that one save; the save after it holds.

**`FilterSelect` had to report a pick, which it never did.** It held its own value and posted it
through a hidden input, so the editor's state never learned what was chosen: nothing needed it until
one field decided whether another was drawn and a second had to be written from outside. `onPick` is
optional, so every filter keeps the shape it had, and the field follows an outside `value` by
adjusting state in render, the way the search box already follows the URL.

**A member picker's 404 is about the field.** The task, the assignee and the owner all answer 404
carrying no code, so a bad member uid read as "That task has been removed. Refresh to see what is
left.", which is alarming and wrong. The backend gives the two pickers separate messages precisely
so a form sending both can tell them apart, so `taskMemberRefusal` reads the message and
`taskGoneMessage` stands aside for those two. Matching on a message is what is available: a code
would be better, and this is the one place in the task writes that does it.

**No filter on the owner.** The board answers `assignedToUid`, which is the round in hand, and that
is what somebody scanning a board wants: who is doing this now. A second axis for the owner would
show the same rows most of the time and cost a field in a panel that already scrolls on a phone.

**The history list is keyed on its count.** The pages live in the component, so a round recorded in
the panel revalidated the board, redrew the facts and left the list exactly as it was, missing the
round just added. A key off the total remounts it, which also resets the Load more position, and
that is correct: the list it had is a page older than the task.

**The board's writes revalidate the page, not the layout.** A task write changes nothing outside the
board: the rail counts members, and no group screen draws a task count at all. Layout scope would
discard the cached render of every nested group route, a dozen of them, and have the router refetch
whichever had links on screen, all for a press that moved one row. The membership and label writes
keep layout scope for the opposite reason: a role change moves the rail's own count and a label
write moves the lists the board's filter offers.

**Whose task it is decides whether the press is alive, and an admin is no exception.** The endpoint
refuses a round from anybody but the assignee, whatever their role, so this is a third question
beside "may they edit it" and "is there a round left": `assignedElsewhere` answers it and the press
is drawn dead, naming the member, rather than leading to a 403 nobody could have predicted. Grey
rather than the brand colour, unlike the add-task press: that one waits on us to build something,
where this is a task that is simply not the reader's to finish. An unassigned task stays live for
everybody, and recording a round claims a one-off alone.

**A long name widened the panel, so the clip the group card already had moved into `common/`.** A
task's name runs to 100 characters and may be one unbroken word, which `overflow-wrap` alone leaves
as a line nobody can read. `ClippedName` carries no group knowledge, so it is shared rather than
copied: one line, an ellipsis CSS draws exactly when it overflows, and the whole of it a press away.
The description keeps its own character-count clamp, because a paragraph is clamped by length rather
than by a line, and the whole text became the control with the words at its right-hand end: a
cut-off paragraph invites a press on itself, where a link under it is easy to miss.

**The avatar centred its box, not its content.** The shell is a grid that centres its one item, but
that item is a span, which blockifies as a grid item and takes its line box from the inherited line
height rather than from the 11px initials inside it. The glyphs then sat on a baseline placed for
16px text, a little below the circle's middle, and the placeholder person with them. The wrapper
centres its own content now, so what is drawn is centred rather than the line it sits on. Measured
nowhere jsdom can see: it loads no CSS, so this is a browser check.

**The product says task, and so does everything written about it.** The screens said chore where
the API, the column and the URL say task, which read warmly until a reader had to hold both words
for one thing: "this chore has already been done" above a board headed Tasks. Every line a reader
sees now says task, the press that writes one down says `Add task` wherever it appears, and the
comments and these documents were swept with the copy, so nothing is left to put the old word back.

**A box that grows is wrong for a value that arrives with it.** The description followed its
content, which is right while somebody types and wrong the moment an editor opens on a stored
paragraph: the box was a different height every time, and the fields under it moved. `fixed` is the
flag for that case, and the field is still dragged taller by hand.

**Picking tags one at a time cost a trip each.** The panel closed on the first press, so a task
with three tags meant opening it three times, and the way back in was a press that said Add tag
over a box that already held two. It stays open instead: a tag leaves the list when it goes on and
returns when the chip's cross takes it off, so the list is always what the task does not carry, and
the press out says Done because nothing is pending. The five-tag cap moved into the panel with it,
the opener no longer being the only door.

**The pills on a row had one shape and three meanings.** A status, a priority, a category and a tag
all read as the same tinted pill, so a row was a line of colours a reader had to learn. They are
three shapes now: the priority is the solid tone, square and tight, because it is the one thing on
the row that should be read before the words; the category keeps the bordered pill with its icon,
being the task's filing; and a tag drops the border and leads with a hash, which is what a tag
looks like everywhere else and says more than the dot it replaces. The status leads the row in the
bolder label, and on a phone it is the icon alone, where a word for the state cost the name the room
it needed.

**Picking a tag comes before making one.** The panel opened on a name box with the household's own
tags under it, which read as "type a new tag, or maybe use one of these": the common case was the
afterthought. The group's tags come first now, with the name box under a rule below them, and the
box narrows the list as it is typed, so one control serves both jobs and a reader who finds nothing
carries on typing into the thing that makes one. Focus follows the panel onto the first tag offered,
as it does into the activity filter's own panels.

**A status is worded as the backend stores it.** The screen said Done and Retired where the column
holds `COMPLETED` and `ARCHIVED`, which read well enough until a round's own outcome, which really
is Done, sat in the same panel as a task's status. The words are the constants now, so the filter,
the pill and the database say one thing, and a round's Done is the only Done on the screen.

**The status leads the name, as the outcome leads a round.** A board row carried its status among
the pills after the name, where a history row puts the round's outcome first: the two read as
different kinds of list for no reason. The pill is now the first thing on the row's upper line,
which also fixes what the pills after a long name did on a phone, where the name truncates and
everything behind it is what gets cut. The pill reads the same on every row of a default board,
which shows the to-do list and nothing else, and that is the cost of the board reading one way
whatever is filtered.

**A press that cannot be used says so before the work, not after it.** A task done ahead of
schedule refuses the next round until that one has passed, and the press led to the round's own
view: a reader could type the minutes, write a note, attach a photo and only then be told
`TASK_ROUND_ALREADY_AHEAD`. The panel now draws the dead grey press a task held by somebody else
already has, naming the round that is done. The check is ours and the backend's is the authority,
and the two judge the same thing in different zones, so the refusal is still phrased for the case
where our answer and its answer differ by a day.

**A history row leads with the round it is about.** It read as a line of its own with an outcome
word, a timestamp and a circle, which told a reader nothing they could not get from the task
itself. Two shapes were tried and dropped: the member stacked under the outcome read as two facts rather
than one row, and the outcome pill stacked under the digits left a left-hand block that lined up
with nothing. It is the board's own row now, the same four columns and two lines and the same
`ROW_DUE` width, so a history under a task reads as the board it came from: the round's date
leading in digits, the outcome and the marks above, the recording's own day and clock and what it
took below, the member and the chevron centred down both. The chip is the same one the task's own assignee wears, `compact` like the
board's, so a phone shows the circle and still reads the name out. The digits carry no tone, unlike
the board's: a round that is recorded can never be late. The note and the photo became circles,
which read as marks on the round where a bare glyph read as an icon somebody forgot to label. **The
pill moved out to `OutcomePill`**, since the round's own panel already drew one: the two could have
drifted, and the tones now say which outcome it is rather than painting all three alike.

**A task's history is a list in its facts, and one round is a URL.** The list is at the end of the
body rather than behind a press of its own, because somebody opening a repeating task wants to know
whether it was done last week, and a press to find that out is a press most readers never make. It
is cursor-paged like a group's trail, five a page, and the cursor lives in the component rather than
the URL for the same reason it does there: a shared link would carry a position the recipient has no
rows for. One round, though, **is** in the URL, because a round is read-only: there is nothing
half-typed to lose, the panel survives a reload, and a reader can send the round itself. It is read
by uid rather than picked out of the list, since the round a link names may sit on a page nobody has
loaded, and the row already carrying every field is beside the point when the link arrives cold.

**The back arrow is about where a control leads, not what it is.** `SidePanel` drew the arrow only
for a press, so the round's own way back, which is a link, would have worn a cross and read as a way
out of the panel. `back` is now a flag on either shape.

**The line a round reports belongs to the panel.** The view that recorded it is gone by the time
anybody reads the line, so the notice lives in `TaskPanel` and the reader draws it in the footer,
which is already where a refused delete lands. Each press tells the panel once, through a ref
holding the state it last reported: an action's answer outlives every unrelated render, and
reporting it from the render itself would say it again on every keystroke elsewhere in the panel.

**Seven reads at the most, run together and reported separately.** Only the board's own failure
costs the reader anything they came for; a failed roster or label read costs a filter field. The
open task is read by uid rather than found in the page, because `?task=` may name one the current
filter or page does not hold, and a uid that is gone opens the board rather than an error.

**A read of what the URL named cannot share the group's own catch.** `isGroupUnavailable` is true
for 403 and 404 together, deliberately, because a group that is not yours and one that does not
exist must read alike. The task, its history and the round are addressed by uid, so a 404 there is
that thing being gone, and routing them through the same helper sent a reader following a link to
a deleted task out of the group entirely, to "that group is not available". They have their own
catch instead: a 404 is null, a 403 still bounces.

**The author is a pill, like the assignee.** Who added the task and who it is for are both a
membership with a picture, so `MemberChip` draws them and `AssigneeChip` keeps only its own empty
state. The line reads "Added by X, 2 days ago", which `sinceLabel` words against the one instant
the whole screen is measured against.

**An empty box in a scrolling flex column needs `shrink-0`.** The picture asks for 176px and was
drawn at 63 on a 390x844 phone: a flex item's automatic minimum is its content, and a background
image is not content, so the box absorbed the overflow instead of the column scrolling. The
editor's own picker never showed this because its preview carries `shrink-0` already. Measured.

### What else becomes of a round: skipped, claimed, retired

The backend has three more presses than completing, and each one is gated differently, so each
lands somewhere different in the screen.

**A skip is the round's other outcome, so it is the Complete pill's other row.** `POST
/api/tasks/{uid}/skip` writes a `SKIPPED` completion, hands a repeating task back to its owner and
closes a one-off exactly as a done round does, so the reader reaches it where they reach the
detailed completion: the chevron beside Complete. It takes a note and nothing else. The endpoint
stores no minutes for a round nobody worked and asks for no photo even where the task demands one
to be marked done, which is also why a proof task now grows that chevron: its one press leads to
the view that takes a photo, so the menu behind it holds the skip alone rather than repeating it.

**Skipping is refused for a round still ahead, where completing early is allowed.** The difference
is honest: doing a task on Tuesday for a Friday round is work that happened, where writing Friday
off on Tuesday is a statement about a round nobody could have missed yet. `canSkipRound` reads the
task's own `dueDate` against the household's today, which is the calendar the endpoint compares on,
so the row is simply not offered rather than
leading to `TASK_ROUND_NOT_DUE` at the end of a typed reason. The backend judges the same thing in
its own zone and stays the authority.

**Archiving is the one thing on this screen that cannot be walked back.** There is no unarchive
endpoint and a save carries no status, so an archived task is archived for ever. It is still not a
delete: the task, its rounds and its share stay, and only its place on the board is lost. That is
why the press is neutral rather than red, why the confirm pill is `bg-secondary` where a delete's
is filled destructive, and why the question says what is lost ("It leaves the board for good")
rather than borrowing the delete's wording. It sits in the panel's footer **and** in both menus,
because retiring a task is a thing somebody does to a board they are tidying, from the row they
are tidying it on. **It now freezes the task's history too**: an undo puts a task back to `TODO`,
so the backend refuses one on an archived task rather than letting a correction to its history
bring it back onto every board as a side effect.

**The footer holds two questions, so it names which one is up.** `asking` is
`"archive" | "delete" | null` rather than a boolean, in the reader and in both menus: each question
takes the whole row, so the other press has to stand aside, and a boolean could not tell the two
apart. A delete then navigates out, where an archive leaves the panel open on the task the
revalidated page redraws with the Archived pill and no Complete press.

**Claiming is the one press on the board that is every member's and not the author's.** `POST
/api/tasks/{uid}/claim` takes a task only while `assignedTo` is null and answers 409
`TASK_ALREADY_ASSIGNED` for one somebody already holds, the caller included, so the gate is the
task's state rather than a role: `canClaimTask` reads nothing about the reader at all. It touches
neither the owner nor the status, since a claim moves the round in hand and a repeating task hands
that round back when it is recorded.

**The pool chip is the press, and that costs the cell its link.** A chip reading "Anyone" is the
one assignee state that invites a press, so the chip itself is the control rather than a button
beside it in a row that has no width for one. The row's own link is stretched with `after:inset-0`
and takes every pointer over the row, so `ClaimChip` has to be raised to be pressable, which stops
that cell opening the task: the menus' Claim row is the way in that keeps it. A refusal hangs off
the chip as an `alert`, a row having no notice slot, and the bubble names its edge for the same
reason a card's tooltips do.

### Push, and the auth boundary that would have hidden it

**The whole feature was blocked by our own Proxy, in a way that reads as a framework problem.**
Its matcher excluded `api`, the `_next` static paths, `favicon.ico` and anything ending in an image
extension; `/sw.js` matched none of those, so it went through the boundary, was not in
`PUBLIC_PATHS`, and answered a 307 to `/login`. A service worker script answered with a redirect is
rejected outright, so `register()` fails with nothing about sessions in the message. The same was
true of `/manifest.webmanifest`, which is fetched without credentials by design. Both are now
excluded by name, with the dot escaped, which is the one thing the pre-existing `favicon.ico` entry
does not do.

**The worker caches nothing, and that is load-bearing in three places.** It has no `fetch` handler
at all: every page here is dynamic and session-bound, so a cached response is somebody else's
screen. Because nothing is cached, `skipWaiting` and `clients.claim` are safe, where in a caching
worker they are the classic way to serve an old page from a new worker's cache; and because they
are safe, a correction to the suppression rule reaches everybody on their next load rather than on
their next browser restart. That matters for a rule whose inversion is silent.

**Fail open, and the direction is the whole design.** The worker shows the notification unless a
window is positively confirmed as both focused and visible. An empty client list, a client whose
state cannot be read, a throw from `matchAll`: every one of those shows it. The cost of being
wrong one way is a buzz somebody did not need; the cost the other way is a notification nobody
ever sees, including us, since the sender is told nothing. Suppression is also only permitted
while a client genuinely is visible, or the browser spends its silent-push allowance and
eventually substitutes a notification of its own saying the site updated in the background.

**That rule is tested from outside the browser, because the file it lives in cannot be
typechecked.** ESLint does reach `public/sw.js`, which was worth checking rather than assuming:
a planted unused variable was reported. Typecheck cannot, its `include` being TS-only and its `lib`
being `dom` rather than `webworker`, and forcing it would mean two lib sets in one program. So the
rule is driven instead: the worker is run in a `node:vm` context with a fake `self`, and the three
mutations that matter (inverted suppression, failing closed on an unreadable client, trusting the
sender's origin) all fail the suite.

**The sender's URL is re-resolved against our own origin.** It arrives absolute, built from the Go
service's own `APP_BASE_URL`, so the worker lifts out the path and query and rebuilds against
`self.location.origin`. A sender pointed at the wrong base cannot then send a reader off-site from
a notification, and the cost is that hosting the app on a second origin would need this revisited.
Every path it builds was checked against our router one by one and all five already exist, the
board's own `?task=` panel included.

### Sending the push address every time, which is the backend's design and not ours

**The first design remembered, and it was wrong.** It kept the endpoint, the account and a date in
the browser and re-sent only when something had changed or fourteen days had passed, fourteen being
chosen to sit inside the backend's thirty-day sweep. It would have worked, and it was still the
wrong shape: it coupled us to a backend configuration value we cannot see, it left a window where
a device removed elsewhere went on believing push was on, and it bought a saving that does not
exist. `PushProbe` sits in the signed-in shell, which mounts once per **document**, not per
navigation, so an hour of in-app clicking is one call either way.

**The decisive argument came from the backend and it is about staleness, not absence.** Any scheme
that asks "does the server have an address" can only see absence. When a browser rotates its
subscription the server holds a row, just the wrong one, so the question answers yes, the send is
skipped, and push is silently dead: the exact failure the scheme existed to prevent, one layer
down. The endpoint replaces in place and is documented as idempotent, so sending unconditionally is
both simpler and strictly more correct.

**The effect is that localStorage left the design entirely.** There is nothing to clear on sign-out,
nothing keyed on the account, and no cache to go stale. The one cost kept is a device list read per
save, since the address is keyed by the device's **uid** and the browser holds only `X-Device-Id`,
which is a different namespace with no route that resolves it.

**`pushEnabled` is the row and not deliverability, and the devices screen does not merge the two.**
Delivery also needs a live refresh token, and logout keeps the address on purpose so that signing
back in needs no second prompt, which means a signed-out device genuinely does sit in the list with
an address and receives nothing. Folding that into one flag would make "you turned push off" and
"you are signed out" indistinguishable, and those want different words. The row already draws
`Signed in` / `Signed out` and dims a signed-out one, so `Push on` drawn from the raw fact composes
with it for free: "Signed out, Push on", both dim, reads correctly with no new wording at all.

### Sending an address, never creating one: the bug that turned push back on

**`PushProbe` used to subscribe where the permission had outlived the subscription**, and it was
written as a kindness: a browser that kept the permission but lost its address is one press from
working, so the probe did that press for them. No browser API tells those two states apart from the
one the reader asks for, though. **Turning push off unsubscribes and leaves the permission
granted**, which is byte for byte the state the probe read as "lost its address", so every document
load put it straight back. Reported from the real stack: push turned off in Chrome, a notification
sent from another account, both Chrome and Brave buzzed, and the devices screen drew the bell on
both rows again.

**The app already held the answer and its two halves disagreed.** `readPushState` defines on as a
granted permission **and** a subscription, so the probe was turning on exactly the state the rest of
the app reports as off. One module may not overrule another's reading of the same word, which is
the shortest way to say the branch was wrong rather than merely unlucky.

**So the probe re-sends and never subscribes.** Little is given up by it, once the browsers are
read rather than assumed. Chrome keeps a subscription until the permission goes away, and fires
`pushsubscriptionchange` on a **re-grant** with both subscriptions null; Firefox 137+ and Safari
name a new one, which `getSubscription` then answers with, so the re-send covers them. The
thirty-day sweep is the same either way. What is lost is older Firefox, which fires with neither,
and any browser that drops its address while keeping the permission: there push is genuinely dead,
`readPushState` answers off, the band says so, and one press fixes it. Honest rather than silent,
and it takes a `vapidKeyAction` read off that path as well.

**Off cannot be remembered anywhere else, which is why the fix had to be here.** The backend stores
the row's presence and nothing more, and the row is the thing the probe re-created, so there is no
server side record of the reader having said no. No web API un-grants a permission either. The
absence of a subscription is the only durable trace of the choice, so nothing of ours may create one
without a press.

### The revoked permission nobody reports, and why only one screen looks

**Turning notifications off in browser settings leaves our row behind, and the whole system knows
and says nothing.** Chrome invalidates the subscription, the next send gets a 410 from the push
service, and the Go sender acknowledges it into a log line with a comment reading "The API needs no
telling: its fan-out only reaches a device whose session is live, and such a device re-subscribes on
its next open". That assumption was `PushProbe`'s own re-subscribe, which is now gone, and the
subscription sweeper only reaches a device with **no** session, so an active reader's dead row lives
forever. Observed on the real stack: the warning in the sender's log, the bell still on.

**The fix is scoped to one screen because `pushEnabled` has one reader.** Grepped rather than
assumed: the devices page, and nothing else. A stale row therefore costs a wrong badge and one dead
send that is dropped without a retry, so a check on every document load would have bought a device
list read for every reader who was never asked, in order to correct a picture almost none of them
look at. The band is unaffected, reading the browser rather than the row.

**The badge is drawn from the browser and the row is corrected behind it.** Deleting from the page
and refreshing would have shown the wrong badge first and then taken it away, so `DeviceIcon` became
a client component instead: `useStoredPush` answers the badge off the browser for the current device
and fires `removePushAction` in the background, which needs no revalidate because the next render
reads a backend that already agrees. Only the reader's own device can be asked, a browser knowing
about no other, and that is inherent rather than a shortcoming of where the check sits.

**It reads the permission and never the subscription.** `Notification.permission` is synchronous
and cannot fail, where `getSubscription` can throw and is caught into a null that `readPushState`
reports as off. A write driven by a render must not delete a good address on a passing error, which
is the reason nothing clears a dead `photoUid` either. The cost is that an address outliving its
subscription while the permission stands is not cleaned up here, which is a state the band already
draws honestly and one press repairs.

### Asking for permission from a press, and the five states that follow

**A prompt raised on page load does not work, and the attempt is permanent.** Firefox rejects the
request outright without a user gesture and Safari allows it only during transient activation, and
a rejection is recorded as a refusal the browser never asks past again. So the screen cannot
auto-prompt on open however loudly that was asked for: the band is what greets the reader, and the
press inside it is what raises the real prompt, in every browser, because it comes from a click.

**Five states, and only two of them earn a press.** `off` and `on` are things a reader can change.
`blocked` cannot be asked past from inside the page at all, so it says where to undo it rather than
offering a control that would do nothing. `needs-install` is an iPhone or iPad in a Safari tab,
where push arrives only once the app is on the home screen. `unsupported` is everything else, and
a press there would be the same dead control.

**Three of the five states are deliberately quiet, which cost the band its `FormNotice`.** The
tones are `success`, `info` and `error`, and `info` is the warning coral: fine for something that
merely happened, wrong for a steady state somebody will meet on every visit until they act. In dark
it reads as red outright, so "Add TasKlean to your Home Screen" arrived as a fault rather than as a
way forward. Looked at in both schemes, which is the only way that showed. Only a browser-level
block earns the warning now; `on` keeps `success`, and the rest are a bordered card in the muted
fill.

**On a desktop a push arrives only while the browser is running, and nothing we write changes
that.** The socket to the push service belongs to the browser, so a closed Chrome has nothing
listening. Chrome's "continue running background apps" setting does not help: it keeps a tray
process for apps and extensions with a background page, which a website's subscription is not.
Tested, with the setting on. The sender's four-hour TTL is what covers it: FCM holds an undelivered
message and hands it over on the next launch, which is why reopening the browser delivers the
backlog at once. Past four hours it is dropped, and the bell row is still there, having been written
before any channel was considered. A phone is the case where this works closed, the operating system
holding the connection rather than the browser: Android wakes the browser for a push, and on iOS
installing is what makes push possible at all, which is the `needs-install` state. **Installing it
on a desktop changes none of this**, which is the obvious thing to try and the obvious thing to be
wrong about: Chromium only starts a service worker for a push while the browser is running, so
closing an installed app that was the last window exits the browser with it. What does work is any
browser window being open anywhere, since the connection is the browser's rather than the tab's,
and TasKlean itself need not be open for a notification to arrive.

**An extension can hold the browser open and a web app cannot, which is the whole of why that
setting does nothing for us.** "Continue running background apps" keeps a tray process alive for
something declaring the `background` permission, which exists in an **extension** manifest and has
no counterpart in a web app manifest: ours carries `name`, `icons`, `start_url` and `display`, and
no permissions array at all. So there is nothing we can ask for in code. The nearest thing is Run on
OS Login, which is the reader's own right-click on the installed app ("Start app when you sign in")
or an enterprise policy, never a manifest member, and Chromium says a user gesture will always be
required. It does not wake a closed browser either: it starts the app at login so one is running. **The band says none of this on purpose**: it is
true of every push on the web rather than of ours, telling the two platforms apart would mean the
user-agent sniffing the iOS case is a feature test to avoid, and a caveat under a success notice
reads as a doubt about whether the thing worked.

**The iOS case is a feature test rather than user-agent sniffing.** `navigator.standalone` is
defined only on iOS, and `false` there means a Safari tab. Anywhere else the property is absent, so
the fallback is `unsupported`, which is also the honest answer for Chrome on iOS: only Safari can
add to the home screen there, so push is genuinely unavailable rather than merely uninstalled.

**The manifest exists for that one case.** Push works on Android and desktop with a worker alone,
so the manifest was added for iOS and for nothing else: `app/manifest.ts` and two icons, leaving
the install prompt and the offline shell where phase 10 had them. Its colours are literals because
an operating system cannot resolve a CSS variable, which is the same reason `layout.tsx` already
carries its own chrome pair, and the icons are `purpose: "any"` because the mark has its own
rounded field that a maskable crop would cut the corners off.

### Nudging: the chip that names the holder is the press that tells them

The backend takes a nudge from any member (`canView`), changes nothing about the task, and answers
with no body. That last part is what decides where it goes: there is nothing to revalidate and
nothing visibly different afterwards, so unlike a claim the press has to report itself.

**Three of the four refusals are knowable, and the fourth never can be.** `TASK_NOT_ASSIGNED`,
`TASK_NOT_OPEN` and `TASK_NUDGE_SELF` are all read off the task, so `canNudgeTask` draws nothing
where the endpoint would refuse, exactly as `canClaimTask` and `canUndoRound` do. The cooldown is
different in kind: `TaskResponse` carries no field saying when a task was last nudged, and asking
for one would be asking the backend to publish a rate limiter's state. So a drawn press can be
refused, and the wording has to treat that as ordinary rather than as a fault.

**The press is the chip, which is a symmetry rather than a convenience.** The cell that answers
"whose is this" already becomes a press in one state: the pool chip is how an unheld task is
taken. Making the held chip the nudge gives that cell one meaning at every state, and the two can
never both be drawn, a task being either held or not. The cost is inherited from `ClaimChip`: the
press is raised over the row's stretched link, so that cell stops opening the task, and the menu's
View row is the way in that keeps.

**The footer's dead press was the other half of the same insight.** A task somebody else holds drew
a grey, disabled "Assigned to Ana" with a lock, and that is **exactly** the condition under which a
nudge is possible, since `canRecordRound` excludes `COMPLETED` and `ARCHIVED` and leaves the
endpoint's own `TaskStatus.OPEN`. So the one slot on the screen that said "you cannot do anything
here" now holds the thing that can be done.

It is live at rest rather than revealing itself on hover, which is where the first sketch of this
went. A hover-only reveal means a phone and a tablet see a grey disabled-looking button that
nudges somebody when tapped, and a screen reader hears one thing while the press does another.
Nothing about who holds the task is lost: the `Assigned to` row says it directly above, with its
own chip. The header's press keeps the dead pill, having no room for a second label beside the
name.

**The 429 gets a line of its own because the shared one accuses.** Two tiers guard a nudge, ten an
hour per person and one an hour per task, and the filter writes its JSON before Spring MVC, so
neither carries a code: all three possible refusals look identical on the wire. `rateLimitMessage`
opens "Too many attempts", which is right for an abuse limit and wrong for somebody whose first
nudge of the day met an hour-old cooldown. `nudgeRefusalMessage` says only when they may nudge
again, which is true of every tier and of none of them accusingly.

**A sent press goes quiet, which is the cooldown made visible.** The alternative was a notice
hanging under one row of a board with nothing to clear it. Going quiet says the same thing in the
place the reader is already looking and stops a second press earning a refusal. The chip's tick is
a corner badge rather than a cell of its own: measured, the chip is 105x36 in all three states, so
a board of them never shifts. Both reset on a reload, where the 429 is then the thing that says it.

### Two colours the palette does not have, and a line that hung the wrong way

DESIGN.md's range is slate blues, a sage green and a coral amber, which is a quiet palette and the
reason a chip under the pointer could not simply borrow from it: every fill in there already means
something on a board. A hovered claim in `success` would be the colour of a finished round; one in
`secondary` would be the To do pill. So claim and nudge took a violet and a teal, declared as
`--claim` and `--nudge` and named by role like everything else, but chosen to be outside the set.

The teal is the closer of the two to what exists, 40 RGB units from the light scheme's link blue
and, in dark, 44 from the success fill and 46 from the focus ring. Those were worth checking rather
than waving away, and all three turn out to be adjacencies that cannot occur: the link is text
where this is a fill, the success fill is the badge a chip wears **after** a nudge, by which point
it is no longer a press and has no hover, and the ring is `focus-visible`, which a mouse hover does
not raise. What the teal actually sits beside on a board is 200 units away or more.

**The fill belongs to the chip, not to the press around it.** The chip carries its own background,
so a colour on the button would simply sit underneath it. `AssigneeChip` is therefore told which
press it is inside, and `TONE` writes the resting and hovered pair once per press: two background
utilities in one class list would resolve in the stylesheet, which is the trap this file keeps
returning to.

**The refusal line was hanging off the wrong edge, and only in the panel.** `ClaimChip` takes an
`align` for exactly this, and a row already passed `end` while a card passes `start`. The open
task was passing neither, so it got the default: a 224px box hung from the **left** of a chip that
`FactRow`'s `justify-end` had put against the panel's right edge. Measured, it ran 62px past, which
is a horizontal scrollbar under a panel that should not scroll sideways at all. With `end` it lands
40px inside. The same default was waiting on `ClaimChip` in that row, where it needed somebody else
to take the task first to show itself.

### Undoing a round, and where a line goes when the press is gone

`DELETE /api/task-completions/{uid}` takes the newest round back: the row goes inactive, the task's
the due date returns to that round's own, the status returns to `TODO`, and a repeating
task is handed back to its owner. **It also deletes the round's proof photo**, which is the part
that does not come back, so the press asks first. One sentence, in both places and whatever the
round carries: "Undo this round? This cannot be undone." A photo warning that only appeared
sometimes would be a second string saying the same thing.

**It is drawn where the reader is looking, which is two places.** The round's own panel gains a
footer for it, and the newest row of the history carries one, so correcting a round just recorded
does not cost a press to open it first. Everything else about the two is the same, so `UndoRound`
takes a `place` rather than being written twice, exactly as the Complete press takes a size for the
header and the footer.

**That press is what made a history row a stretched link.** A row was one `<Link>`, and a button
cannot live inside an anchor, so the row took the board row's own shape: the grid on a wrapper, the
link over the whole of it with `after:inset-0`, the press a sibling raised to `z-10`. The press and
the chevron share one grid cell, so a row without a press keeps the chevron exactly where every
other row has it, and the question replaces the row's contents in a cell spanning the grid, which
is why the row needs no second layout. It is 36px, under the app's 44 floor as the claim chip and
the filter panel's pills are: a full-height press at the end of a history row pushes the member's
own chip off a narrow phone.

**The line it reports travels in the URL, because every press that could hold it is gone by then.**
The round panel navigates away, and the history list is keyed on the round count, which an undo
changes, so it remounts and loses any state of its own. `?undone=1` is read by the page into the
panel's arriving notice, which the reader draws in its footer beside a refused delete, and the
panel's key grows the flag so a press on the row seeds the line without an effect. The line is
dateless on purpose: the round is gone by the time it is read, so naming its date would mean
carrying the date through the URL, and the task's own facts are right there saying when it is next
due.

**The action does not redirect, like every other press on this screen.** The hrefs carrying the
board's filter live in the panel, so the press navigates itself with `router.replace`: a round that
is gone is not somewhere to go back to, and an action taking a path from the request is an open
redirect waiting to happen.

**Nothing is drawn where the endpoint would refuse.** `canUndoRound` is the one place that says so,
and it mirrors the endpoint rather than guessing: an archived task refuses every round, only the
newest goes, and only the member it is attributed to or an admin may take it. A round already
undone is unreachable, its own URL answering 404. The refusals are still phrased, the backend
staying the authority, and **all four are our own sentences**: its messages call a task a chore, and
a 404 here is the round rather than the task, so `taskGoneMessage` would blame the wrong thing. They
are read in the endpoint's own order, archived before not-latest, or a reader on a retired task
would be told their round is not the newest.

### A pill says what it is on hover, and a field says what it is for

A row carries five pills and two marks, and each of them shows a value without saying which axis it
belongs to: `High` is a priority, `Kitchen` a category, `11/3` a date, and nothing on the row says
so. The bubble is what says it, and the (i) in the task form is the same bubble put to the other
use, explaining a field rather than naming a pill.

**The browser's own `title` was what the row used, and it is not good enough.** It waits about a
second, it is the operating system's style rather than ours, and a touch screen never shows it at
all. One bubble in our own tokens replaced every `title` on the board, so a row explains itself the
same way throughout.

**It is CSS, so the row stays server rendered.** The anchor is a group and the bubble is revealed by
`group-hover`, which costs no client component and no state: `TaskRow` is still a Server Component
but for the menu's own press. The whole anchor is `pointer-fine:`, down to its `relative`, rather
than hidden on a coarse pointer: a tap counts as a hover on a phone and would leave a bubble sitting
over the row that was tapped, and the resting opacity and the revealed one are then one property set
in one place. Two utilities for one property resolve in the stylesheet, not in the class list.

**The stretched link takes every hover, and that is why the anchor is raised.** `after:inset-0`
covers the row so that all of it opens the task, and it is a positioned box painted over the pills,
so hovering `Kitchen` hovers the overlay and the pill under it is never pointed at. The first build
shipped without noticing, because a forced `:hover` in the probe proved the rule and a real pointer,
which reported the hover landing nowhere, was read as the tool being unreliable. `pointer-fine:z-10`
on the anchor is the fix, and it is a trade: a raised cell **outside** the link stops opening the
task, which costs the date its slot on a desk. The avatar was never a target anyway, `Avatar` being
`relative` for its own picture layer, and a phone keeps every target it had, the raise not applying
there.

**The bubble is hidden from assistive technology, and the chip keeps its own words.** It sits inside
the row's stretched link, so its text would otherwise be read out as part of the link's name:
"Category Kitchen Status To do High". Everything a reader has to hear is `sr-only` text on the chip
itself, which is where the date's wording moved when its `title` went.

**The (i) presses as well as hovers.** A touch screen has no hover, and Safari does not focus a
button it was tapped on, so hover and focus alone would leave the explanations unreachable on a
phone. `InfoTip` is therefore the one client component of the pair, on `useDisclosure` like every
other popup here, and its press is cancelled and kept to itself: the photo-proof card is a
`<label>`, and a click bubbling out of the (i) would toggle the switch it sits beside.

**A label holding one has to name its control.** That card wraps everything it holds, and a label's
control is its first labelable descendant, which a `<button>` is: the (i) became the card's control,
so hovering anywhere on the card opened its bubble and a press on the switch pressed the (i).
`htmlFor` naming the checkbox settles it whatever the order inside, and the bubble hangs off the row
holding the words rather than off the card, which put it at the far left while the (i) sat at the
far right.

**Its bubble is measured against the field's row, not against the icon.** Anchored to a 24px circle,
a 224px bubble beside `Estimated time to complete` ran off the side of a 390px panel, and the
panel's field box scrolls, so `overflow-y` makes `overflow-x` clip it. The wrapper is deliberately
not `relative`: the nearest positioned ancestor is then the label's own row, the bubble hangs from
its left edge and is capped at its width, and no field can produce one wider than itself. The press
and the bubble are siblings, so the reveal is `peer-hover` rather than a second group. It sits
**above** that row: under it, it covered the control the reader had just asked about.

**A field that shares a row hangs its bubble from the right.** The rule that a bubble anchored to
the field's own row can never come out wider than the field holds only for a whole row. The task
form puts Repeat beside Priority and the due day beside its time, and half a row is narrower than
the bubble, so the right-hand one started at the middle of the panel and ran past its edge: the
panel scrolled sideways at 440, the width where its field box crosses the `@sm` container query
and the halves go two-up, which is why every narrower phone looked right. Those two fields hang
their bubble from the row's end instead.

**A screen's own description became its (i) too.** Every group screen opened with a heading and a
sentence under it, and that sentence is read once and skipped on every visit after. The same words
in a bubble keep the explanation for whoever wants it and give the screen its first line back. A
heading's bubble opens beside the words rather than above them, a page's own title having nothing
above it but the chrome, and it hangs off the (i) itself where a field's hangs off its row: a
heading's row is the width of the page, so anchored to it the bubble landed past the column's
right edge and the page scrolled sideways by 183px. Beside the words it needs room, which a phone
has not got, so below `sm` it drops under the heading: measured at 360, 390, 640, 768 and 1280,
nothing scrolls sideways and the board's filter panel, which clips horizontally, holds both of
its own. The labels screen keeps the note it draws for a member: that one is a
permission, not a description, and a reader has to meet it without going looking.

**A due date says its hour, and where it says it depends on the room.** A task due at 19:00 is a
different thing from one due by the end of that day, and the board drew neither differently: the
pill said "Overdue" and nothing anywhere said when. So `dueLabel` now words the whole answer, with
what a named day leaves out in brackets, and the panel's pill draws it as it stands, that pill
being the one place a due date has no bubble behind it. A row's 56px column cannot hold a date and
a time, so it drops the one a reader already knows: a task due today shows `19:00` and the bubble
says which day, while any other day keeps its digits and puts the hour in the bubble. A card has
the width for both, so it reads `Today, 19:00`. **The time only exists where somebody typed one**:
a date saved on its own carries no `dueTime` at all, so the board reads the absence rather than
comparing a sentinel, and the form and the board cannot disagree.

**A card spells the date out where a row cannot.** The row has a 56px column, so its date is
digits with the wording in the bubble; a card has the whole width of a line, and the pill the date
used to wear made it read as one more label among the priority and the category rather than as the
thing a reader is looking for. `dueSpelled` is the same shape as `dueDigits`, so the two cannot
disagree about what is overdue, and the tone moved from a fill to the words themselves. The state
is still said outright, in the bubble and in an `sr-only` word before the date: a colour nobody can
see must not be the only thing carrying it.

**New Year broke the one column nothing had measured against.** The digits are set at the name's
own `body-lg-strong`, which is what makes the date lead the row, and every shape fits the 56px slot
until a date carries a year: `1/1` is 22.3px, `30/12` 40.0, `9/1/27` 44.5, and `30/12/26` **62.3**,
which pushed under the status pill beside it. It is not a rare shape either, an overdue December
task carrying a year for the whole of January.

Four ways out were weighed. **Widening the column** spends 8px off every task name on every row
forever, at 360 included, to pay for a string that appears on some rows some of the year. **Dropping
the year** makes a task due last December and one due next December identical at a glance, which is
the thing the year was added to prevent. **A distance threshold**, dropping the year only within a
few days of New Year, needs a number nobody can defend and makes a task exactly one year out read
like a recent one. **Stacking the year under the day** costs no width at all, but it grows the row.

So the date takes a step down instead, and the step is taken on **the date carrying a year** rather
than on this one overflowing: keyed on the overflow, `9/1/27` would stay large beside `30/12/26` and
the difference would read as a fault. `tabular-nums` is what makes that safe, `dd/mm/yy` being the
exact widest the cell can ever hold, so the measured 50.6px is a ceiling rather than a typical case.
`DueLabel.year` carries the answer, set once in `labelFrom` off the one condition every formatter
here appends a year on, so the digits and the words beside them cannot disagree. The size itself
needed a token the scale had not got: `body-sm-strong`, which is `body-sm`'s 13px at the Semi-Bold
`body-lg-strong` already carries. Measured in Plus Jakarta Sans, at weight 500 and 600 alike.

**The card's menu is a second component, and the duplication is the point.** One menu serving a
row and a card had already grown a flag deciding where it is positioned, which look its press
wears, and whether Edit is in the panel at all, and the two are not converging: the row's is a
quiet circle a long press stands in for, the card's is half of a rectangle on a photograph, and the
lane board to come will want the card's. So `CardMenu` owns its disclosure, its press and its
panel, and the panel's paint is written out again rather than shared. What they do share is
`CARD_ACTION`, `CARD_FILL` and the shell, because those are the card's own paint and the lane board
will wear them too.

**A card's controls are Notion's, not the row's.** The row's three dots are a quiet circle that
only has to be found in a column of them, where a card's sit on a photograph: a 44px circle with no
fill vanished into a bright picture, and the menu was the only way to edit from the grid, which is
two presses for the commonest thing a reader wants. Edit is its own press now, the pair is a 36px
square each with its own fill, and they fade in under a mouse the way Notion's do while staying
drawn for a finger, which has no hover. 36px is under the app's own floor, deliberately, as the
filter panel's pills are: the two of them side by side make a 44px target, and a bigger pair covered
the picture they sit on.

**A centred bubble is a horizontal scrollbar waiting to happen.** A transform does not take an
element out of the scrollable overflow, so a 224px bubble centred on a 40px pill in the right-hand
column of the grid widened the page by whatever hung past it, opacity nothing to do with it. Every
bubble on a card hangs from an edge instead, which is the same fix the row's own assignee already
carried, and `TaskMarks` grew a `place` so a mark at the end of a line can do it too.

**The card's name moved onto the picture, and the scrim is a token rather than a black.** A name
under the photo cost the card a line it could not spare once the status, the priority, the due
date, the assignee and the estimate all wanted a place on it, and the usual answer, white text on
a dark gradient, is a second palette that neither scheme owns. The gradient runs `from-card`
instead, under `text-foreground`: dark words over a pale wash in light, pale words over a dark one
in dark, and both follow any change to the palette without being touched. A card with no photo
reads the same way, the wash sitting over the category's own tint.

**The card gave up `overflow-hidden` to hold one.** It was there to clip the photo's top corners,
and it clipped every bubble inside the card as well, so the photo rounds its own corners instead.

**The form's explanations are copy, so they live together.** Eleven sentences inline would have been
spread over three components, and they are read as one voice: `task-form.labels` is the one place
they are written. They replaced the lines under the controls, which is what the photo-proof card's
second line was: the form is already long, and eleven of those would have made it half as long
again.

### A group's picture is an uploaded file, and every piece of that is forced

`GroupRequest` carries a `photoUid` naming an upload rather than the pasted `photoUrl` this section
used to describe, and the bucket is **private**. There is no address anything can simply fetch, and
every decision below follows from that.

**The bytes go browser to bucket, never through us.** `POST /api/uploads` answers with a presigned
`PUT` URL, the browser sends the file to it, and the uid comes back to be attached. Our server never
holds an image, which keeps a 5 MB upload off a small Render instance and out of the request body
limit. It also makes `put-object` the second place that calls `fetch` directly: that URL is not our
API, carries no envelope and deals in bytes.

**Resizing comes first, because the length is signed.** `contentType` and `contentLength` are inside
the signature, so the bytes must be final before a signature is asked for: decode, redraw, encode,
read `blob.size`, presign, PUT, and nothing in it may be reordered. Hence `useImageUpload` splits
into `stage` and `upload`, since an unreadable file is worth reporting at the press that picked it.

**Re-encoding is mandatory, not an optimisation.** The allowlist is `image/(jpeg|png|webp)` and an
iPhone hands over HEIC, so an untouched file is refused by a backend that checks magic bytes on
attach. Decoding through an `<img>` and an object URL rather than `createImageBitmap` gets the
browser's full decoder, HEIC included, with no feature detection. The canvas is asked for WebP and
**falls back to JPEG rather than to whatever came back**: a canvas with no WebP encoder quietly
returns a PNG, several times the size for a photograph and in the allowlist, so nothing downstream
would have complained.

**A presigned URL must never reach the browser, which is why `/api/image/[uid]` exists.** The string
is a bearer credential: whoever holds it reads the object for fifteen minutes with no session, and in
a `src` it would sit in the HTML, the RSC payload, the referrer and the history, and keep working
after the reader left the group. A route of ours also solves two things a signed URL cannot: an
`<img>` fetches on its own and cannot be handed a token, so the thing in `src` must be same-origin
for the session cookie to ride along; and a uid is permanent where a signature expires.

**The optimizer is never pointed at our route, for a second, unrelated reason.** Since Next 15.4.5 and 14.2.31, the
fix for CVE-2025-57752, the optimizer's internal fetch deliberately drops `Cookie` and
`Authorization`, because a cache keyed without them served one reader's private image to another. Our
route is guarded by the session, so an optimized `src` comes back 401, and `next.config.ts` needed
**no** change: the handoff's advice to add a `remotePatterns` entry would have produced a silently
broken image.

**A row outlives the object it points at, so a miss is a 404 and not a 502.** A download is presigned
from the stored key without checking the key is there: the existence check belongs at attach time,
and a `head` per avatar would be a round trip on every card in a list. The cost is a bucket recreated
under a database that kept its rows, where every presign succeeds and every fetch comes back empty.
The bucket's own 404 passes through and only a real failure stays a bad gateway. **Nothing clears the
dead `photoUid`**, which was the obvious next step and is wrong: a write driven by a render would
delete a good picture the first time the bucket was slow.

**That 404 is what the avatar falls back from, and the fallback is a background rather than an
`<img>`.** Two ways were built first, and both failed in a way worth recording.

**`onError` fetches the picture twice.** `next/image` runs `img.src = img.src` in its ref callback
whenever an `onError` is passed, since an error fired before hydration is otherwise lost. A 404
carries no cache headers, so the reassignment is a second request; the first attempt sits in the
layout as a broken image until the second fails and React swaps the letter in, which reads as a
flash. It also drags the component over the client boundary for a list of cards that needs no
JavaScript.

**Layering the letter under an `<img alt="">` draws the browser's glyph anyway.** An empty `alt` means
decorative, not that a failed image is invisible: Chrome puts its broken-image mark in the corner of
the element's box regardless, which with `fill` is the whole avatar. Asserted rather than checked,
and a screenshot settled it.

**A background image has neither problem.** `background-image` that 404s paints nothing, so the
letter underneath shows: no handler, no state, no second request, and `GroupAvatar` stays a Server
Component. The cost is an image outside `next/image`, which buys nothing here anyway, since the route
cannot be optimized at all and `fill` would reduce it to an absolutely positioned `<img>`. The URL is
the dynamic value the styling rule allows inline, safe to interpolate because `uploadedImageSrc`
encodes the uid. `Avatar` draws our upload the same way for the same reasons, keeping `next/image`
only for the public URL Google provisioned an account with. The letter is `aria-hidden` behind a picture, so a reader is not told "F" over a photograph.

**The cache was `private, max-age=3600, immutable` while the route owned its bytes, and is now
`private, max-age=450`.** `immutable` was honest for bytes, a uid addressing one object forever, but
the route answers with a redirect rather than the object, and a redirect may not outlive the
signature it points at. `private` is the half that was always load-bearing, since a shared cache
holding a household's photo is the leak the CVE was about, and it is why Cloudflare must not keep
either answer. The hour had come from the backend's `supersededGrace` and from a removed member's
browser, which should not go on drawing the picture; the window is stricter than both on its own.

**A save replaces the group, so an omitted `photoUid` is how a picture is removed.** That is what
split `group-details.schema` into `create-group` and `edit-group`: the form posts the uid the group
already holds on every save that is not a removal, a concern creating a group does not have. A
**blank** uid is a third case and a trap: `photoUid` is `@Size`-bounded but not `@NotBlank`, so `""`
passes validation and then fails `findByUid` as a 400. `optionalUidRule` turns blank into absent.

**The picture is the one JS-only field, and cannot be set while creating a group.**
`attachGroupPhoto` needs a group to check the caller against, and `GroupService` refuses a photo on
create with `PHOTO_NEEDS_AN_EXISTING_GROUP`, so the create screen says a picture can be added once the
group exists. On the edit form the submit is intercepted, since the bytes must land before the form
can be sent, and the action is dispatched by hand. Two consequences: without JavaScript the native
post still saves the name and description with the picture echoed from a hidden field, and the press
needs two pending flags. `SubmitButton`'s `busy` prop covers the upload, which no form submission
covers at all. The save needs `useActionState`'s own flag beside it: `useFormStatus` does pick up a
dispatch made inside the submit event, as a name-only save shows, but this one comes after an await
and the event it would be attributed to is gone. With the prop alone the button went idle the moment
the bytes landed and stayed pressable for the whole save.

**Every refusal collapses into one message on purpose.** `UploadSecurity.mayCreate` calls
`groupSecurity.isAdmin` inside `@PreAuthorize`, before the group is resolved, and `mayRead` ends in
`.orElse(false)`, so a nonexistent uid and an unauthorized one are both 403 and never 404. The attach
side does the same: own, PENDING, right purpose, right group, declared length, declared type and the
magic bytes all fail as `UPLOAD_NOT_USABLE`. The presign action phrases its own 403 rather than
letting `Access Denied` through, and **never retries**, because `RateLimitFilter` keys on the user id
and runs ahead of the controller, so a refusal spends one of the twenty signatures an hour. That is
also why the request is validated against the backend's bounds before it is sent.

**One cap for every upload was wrong, and the place it was most wrong was an avatar.** `resizeImage`
hard-coded 1024 on the longest edge, so a 32px circle downloaded the same bytes a task card did. The
cap is now a table keyed by `UploadPurpose`, which is the only key that works: the hook already knows
the purpose, `fitBox` already took the bound as an argument, and the purpose is what says where a
picture will be drawn. 384 covers an avatar and a group's square, both of which are 96px at the most,
at three times the pixel density, and is about seven times fewer pixels than before.

**The lightbox is what sets the other two, and it is a compromise rather than a right answer.** A
task or completion photo is drawn on a card a few hundred pixels wide and opened full screen, and
there is **one stored rendition** to serve both. A phone at three times density wants about 1170
pixels and a 1440px laptop at twice density wants 2880, so 2048 was chosen: every phone is sharp, a
large monitor is slightly soft, and a card downloads about four times the pixels it draws. 1024 was
rejected as visibly soft the moment a picture is opened, and 4096 as one to two megabytes on every
card of a board. **Only the backend ends this trade**, by rendering a size per place a picture is
shown; a browser-side cap can only ever pick one.

**A cap is for new uploads and nothing else.** The browser resizes before the PUT, so the bucket
holds that one rendition and the original never left the device. Everything uploaded before this
stays at 1024 for good, and re-rendering it is backend work.

**A square picture is framed by the reader, and the crop is baked into the bytes.** A centre crop
is what a 96px circle did to every photo somebody uploaded, and the subject is rarely in the middle.
The alternative was a focal point stored beside the picture and applied wherever it is drawn, which
is the better answer and **cannot be built from here**: `UploadResponse` carries a uid and nothing
else, so there is no column to put one in. Baking it costs the reader the ability to change their
mind later, which an upload already costs them, and it needs no backend change at all.

**The frame is in place in the form, not a dialog.** Framing a picture is one step of filling a
form in, so a modal over the form was rejected: there is nothing to protect the reader from, the
form behind it is what they are in the middle of, and a dialog would have to be dismissed before
they could see the field they are editing. It takes the preview square's own place instead, which
also makes the step obvious, the preview being where a picked picture already appeared.

**The view is the picture laid over the window, and the window is measured.** `scale` is window
pixels per picture pixel and `x`/`y` are the picture's corner measured from the window's, so both
are negative wherever it overhangs. A `side` constant to match a Tailwind class was rejected: the
class is in `rem`, so a reader who has scaled their text would have been shown one square and sent
another. `getBoundingClientRect` forces the layout, which is why the initial view is worked out in
the picture's own `onLoad` rather than in an effect, and why no `ResizeObserver` is needed.

**The side is measured once and kept with the picture's size, as one `CropFrame`.** Measuring per
use was tried first and is the worse answer twice over. A view is in the window's own pixels, so a
side that has changed since makes every stored offset mean something else, and a region worked out
from the new side would not be the square on screen. It also split the truth: the slider's own
value was derived from a cover scale taken against a side of `1`, which is a different unit
altogether, so it read about two hundred, the input pinned it at its maximum, and the thumb sat
still while the wheel zoomed the picture underneath it. **No test caught that**, the saved square
being right throughout; three now assert the slider reads back the zoom, including one for a zoom
made some other way. The cost of holding the side is that a window resized mid-framing is not
picked up until the next press, which is a transient control and worth it.

**The arithmetic is its own module because the gestures are not worth testing and it is.** A drag,
a pinch, a wheel and a slider all come to one thing, a scale and an offset, so `crop-box` holds the
sums in `node` with no DOM and the component only feeds it what the pointer did. Thirteen tests
there, each guard checked by removing it.

**`cropRegion` clamps as well, which made one test of the frame unsound.** Dropping the clamp from
the drag left every assertion about the saved square passing, because the region is clamped on the
way out whatever the view holds; what broke was only what a reader *sees*, the picture sliding past
its edge while the saved square silently stayed put. The frame must show what will be saved, so that
test now asserts the picture's own position as well. Found by mutation, like the lightbox's.

**`Use this part` is never disabled.** A picture that cannot be decoded has no square to hand back,
and a dead press with no line beside it is the thing the project refuses everywhere else. It sends
the file whole instead, which the resize then refuses by name, so the one place that wording lives
stays the one place.

**The keyboard reaches it, with a compromise worth naming.** There is no ARIA role for moving a
picture in two dimensions, so the window is a focusable element with a name saying what the arrow
keys do, and the zoom is a real `range` input, which is the one control here a screen reader can
already drive. Two more sliders for the two axes were considered and dropped as a worse screen for
everybody; the arrow keys cover the same ground.

**A retry re-presigns rather than reusing the uid.** Caching it would make a retry free and was
rejected: every branch of `UPLOAD_NOT_USABLE` is deterministic for a given uid, so pressing Save
again on the same one fails identically.

**The two size bounds are not the same bound, and the picker says the one a reader can reach.**
`MAX_IMAGE_BYTES` is the backend's 5 MB on what is sent, which no lossy encode of ours ever
approaches, so it is an invariant in the presign schema and nothing more. `MAX_SOURCE_BYTES` is 25 MB
on the file that is picked, checked before decoding because decoding is what costs a phone its
memory, and it is the only one a reader meets. The picker quoted the wrong one until the hint and the
refusal were made to read the same constant.

**A profile edit takes its subject from the session, never from the form.** Every other form posts
what it is about, because an action cannot see the route's params. This one must not: only the
subject may send a `photoUid`, and the backend refuses a body carrying one for anybody else, so a
uid off the wire would be a press able to name an account. The session already holds `userUid`, and
the one case it does not, an exchange that answered with the token pair alone, falls back to a
profile read rather than to a dead end.

**A save reseals the session, because the chrome reads the name and the picture from the cookie.**
Both were cached at sign-in to spare a profile read per page, which means a save that only wrote to
the backend would leave the header greeting you by your old name under your old face until you signed
in again. The reseal rebuilds both fields from what was saved rather than merging them, since
clearing our upload is what makes the Google picture reappear and a spread would keep the stale one.
Writing the cookie re-renders the route, so the page needs no revalidation of its own.

**The name cap is the backend's column, and it lives in `rules.ts` with the fields that carry it.**
`singleWordRule` and the bare `requiredTextRule` had no bound at all, so a 150-character first name
was a 400 with nothing a reader could act on. `firstNameRule`, `lastNameRule` and `middleNameRule`
carry `FieldLimits.NAME` and register adopted them, which is the point of putting them there;
`requiredTextRule` stays unbounded because the Google id token posts through it and is far longer
than any name. A middle name emptied is **absent** rather than blank, because an omitted field is how
the backend is told to clear one, exactly as an omitted `photoUid` clears a picture.

**Account is the first group and holds only Profile, and the destructive link is a group of its
own.** Your own name and picture are what settings is most often opened for, so they come first;
deactivation was the only other thing in Account, and a destructive link under a heading that invites
a browse is the thing the old ordering was avoiding. Giving it a group named for exactly what it does
keeps it last and keeps it unmistakable, which is better than burying it in a group people open for
something else.

**A second kind of image is a second purpose, not a flag on the first.** The backend's
`UploadPurpose` decides who may ask for a presign and which prefix the object lands under, so an
avatar is `USER_PHOTO` with its own rule rather than a group photo aimed at a person. Two
consequences here: the one refusal line became one per purpose, since "You may no longer be an admin
of it" is nonsense said about your own face, and the `src` builder left `groups/` for
`uploads/image-src`, because `/api/image/{uid}` was never about groups.

**One module still decides what a picture's `src` is**, but `uploads/image-src` returns
`/api/image/{uid}` or null rather than judging a link; the `https`-only rule and the `javascript:`
and `data:` cases went with the pasted link. It is still a square with the group's first letter
behind it, where a person's avatar is a circle with their initials: a group is not somebody.

**A person's avatar draws two sources two ways, and that is not a compromise.** `photoUid` and
`photoUrl` are mutually exclusive on the wire, so `Avatar` takes ours first and Google's as the
fallback. Ours is the background over the initials the group picture already proved, because our
route sits behind the session and legitimately answers 404 for an object the sweeper collected or a
reader who shares no group with its owner, and an `<img>` would draw the browser's glyph for either.
Google's keeps `next/image`: that host is allowlisted, its bytes are public and the optimizer earns
its place. Hiding a failed `<img>` instead would cost an `onError` handler and make every screen
holding an avatar a client component. The session seals both fields for the same reason, rather than
resolving one: `Avatar` stays the only place that picks.

### No byte of an uploaded image passes through us, by two different routes

The route that serves every uploaded image used to presign a read and then re-stream the bytes, so a
cards board of twenty photos was twenty requests to us, twenty presigns and about 6 MB pulled through
a small Render instance. The backend offered `POST /api/uploads/batch` to collapse the presigns into
one call, and taking it up would have been the wrong move: **we never hold a `photoUid` without the
read that produced it**, so batching optimises a round trip that should not exist. A board read
already proves active membership of the group, and that is precisely the rule a `TASK_PHOTO` is
governed by. So the read signs the URL into its own answer and the extra hop disappears rather than
getting cheaper. The batch endpoint stays built and uncalled, and its `findByUidIn` is what lets a
page sign its pictures in one query.

**An avatar still needs the route, because no household read can sign one.** It hangs on a person
rather than a household, so the rule governing it is not the rule any group read proves, and the
backend answers `photoSignedUrl: null` for a `USER_PHOTO` deliberately. `/api/image/{uid}` is
therefore the only address an avatar has, and `photoSrc` is the one place the two are chosen between.

**What changed is what that route does once it has signed: it redirects rather than re-streaming.**
The browser follows the 302 to R2 and fetches the bytes itself, so nothing of an image crosses our
process by either path. **The authorization is untouched**, `GET /api/uploads/{uid}` still running
ahead of the redirect, which is what keeps a former member on initials rather than a picture, a rule
a signature minted once could not enforce.

**The cost is the avatar cache, and it was taken with the argument against it on the table.** Our own
bytes could carry `max-age=3600, immutable` because we owned them; a redirect may not outlive the
signature it points at, so it caps at the same 450-second window, which is eight rounds of avatar
requests an hour of continuous browsing rather than one. Weighed against: a handful of deduped 384px
pictures, on the order of 100 KB a household, which was the whole of what the old route still moved.
The case for keeping the stream was made here and rejected, and the thing that settled it was the
card's own fallback: a route that proxies bytes at all is a funnel waiting for something large to be
pointed at it, and a stale hundred-row board recovering through it would have pulled some 25 MB
through Node in a single scroll.

**The window arithmetic is forced, not tuned.** `response-cache-control` is inside the SigV4
signature, so it cannot vary per caller, so it must be safe for the worst case: a constant `max-age`
has to be at most `ttl - window`, since a URL dated to a window's start has only that much life left
by the window's end. Maximising the useful cache means `window = ttl / 2`, hence 450 seconds against
a 900-second signature. The number is the same one twice over, and that is the real cost of this
design: **the cache window and the revocation window are one number**. A member removed from a group
keeps any URL already in their hands until it expires. The route is no exception now that its
redirect is cached: it blocked a removed member on their next request while it streamed, and bounds
them by the same window since it stopped. 15 minutes was chosen as the product answer, which is why widening the cache by raising the
TTL was refused.

**The card's photo became an element, and both reasons it was adopted on turned out to be wrong.** It
was a CSS background precisely so a dead upload fell back to the category colour with no handler, no
state and one request, and it was swapped for an `<img loading="lazy">` on two claims a browser then
refuted. The first, that an `<img alt="">` which fails draws nothing: it draws a border, and since
there is no CSS selector for a failed image there is no declarative way back to that property. The
second, that lazy loading would defer most of a board: Chrome fetches anything within 1250px of the
viewport, 2500px on a slow connection, and the thresholds are hardcoded, so with a card about 350px
tall a page of twenty defers almost nothing. Seven cards with three off screen fetched all seven.
Both found by looking, after being asserted here from reasoning.

**The element stayed, for a reason that is not performance.** A picture that will not load is now
named rather than hidden: the `alt` names the task, so the broken mark and a screen reader both say
there was a picture and that it is missing, where a background silently said nothing to anybody.
Showing the honest state was judged better than hiding it, which is what kept the swap after both of
its original justifications fell. Lazy stays because it costs nothing and does pay at the hundred-row
page. **What never depended on any of this is the actual win**: the bytes leave our server because
the URL is signed into the read, not because of which element draws it.

**Expiry only reaches a picture fetched late, and lazy loading created a second such place.** An
image already in the document is never re-fetched, so a panel open for an hour keeps showing its
picture. `ImageLightbox` was the known case: it mounts nothing until pressed, or every lightbox on a
screen would fetch full-size bytes on arrival, and that press can come long after the page was drawn.
It alone takes a `fallback` and swaps to our route on an `error`, which re-signs. It was already a
client component, so that cost one piece of state. **A lazy card beyond Chrome's margin is the
second**, fetching on the scroll rather than on the render, so a hundred-row board left idle past 900
seconds would answer 403 on everything not yet reached, which at that page size is 76 to 94 cards of
the hundred. `CardPicture` is the client leaf that answers it, holding one boolean and nothing else,
so the rest of the card stays rendered on the server. **It repairs rather than hides**: the swap is
to our own route, which signs the read again, so a stale URL shows its picture where one that is
genuinely gone still draws the broken mark and its `alt`. Those two states were indistinguishable
before, which is the whole reason the handler is worth a component.

**`photoSrc` treats the uid as the existence flag and the signed URL as an address.** Reading them
the other way round was written first and was wrong: the editor says the picture is being removed by
dropping the uid it holds, and a resolver preferring the signed URL unconditionally kept drawing the
picture that was being deleted. Caught before it shipped, but it is the kind of thing that recurs, so
the order is in the function rather than in each of the four call sites.

**Nothing may be appended to one of these URLs**, which is a consequence rather than a rule of ours:
SigV4 signs the whole query string, so a cache-buster, a tracking parameter or an ETag makes the
bucket answer 403. That also settles `next/image` for good here, since it rewrites what it is given
and would defeat its own cache besides, the URL rotating every window. And the board route must stay
dynamic, since markup cached past 900 seconds is a board of broken pictures.

### A description sized to its content, and what `field-sizing` costs

`field-sizing: content` grows the textarea as it is typed with no effect, no ref and no second
render, and it is Baseline as of June 2026 (Chrome 123, Firefox 152, Safari 26.2); an older browser
keeps the fixed box. The catch is in the spec and was measured rather than assumed: once it is set,
**`rows` stops applying**, so an empty description collapsed from 94px to 50px, a single line where a
multi-line field should be. `min-h-24` is the floor that fixes it, landing an empty field at 96px.

### The share is one read, and the window is a token in the URL

`GET /api/groups/{uid}/task-stats` answers with every active member, a former one who did something
in the window, and the totals, sorted by minutes and then by membership uid. That is the whole page:
the percentages, the places and the titles are worked out from those rows, so nothing here costs a
second call and nothing is summed twice.

**The window is a preset's name, not a pair of dates.** `?range=last-week` resolves against the
reader's own today, so a link somebody sends still means last week when it is opened next week, where
`?from=2026-11-23&to=2026-11-29` would have frozen. The custom range is the exception and carries its
two days, either end able to stand alone because the endpoint opens the other.

**The default window is written out rather than left off.** Sending neither end asks for the current
**UTC** week, which is a different week from the reader's for most of the world, so `statsWindow`
always resolves one and `statsQuery` always sends both ends. A week runs Monday to Sunday and a month
to its last day rather than stopping at today: nothing is recorded ahead, so a ceiling in the future
costs nothing and the words stay true all week.

**Both ends carry an offset.** This endpoint binds `OffsetDateTime` where most of ours take UTC with
no marker, and a bare local time binds too and then shifts the window by the server's own offset
without failing anything, so `toApiOffsetDate` is used rather than `toApiDate`. `dateTo` is
exclusive, so the ceiling is sent as the start of the day after the last one, exactly as the trail's
range is.

**The places are read off the backend's order until the reader asks for the other figure.** Equal
figures take equal places and the place after is skipped (`=1`, `=1`, `3`), because the backend
breaks that tie by membership uid, which is no reason to call one of them the winner. Ranking by
rounds sorts a copy rather than asking the endpoint again, and the sort is stable, so members who
did the same number of rounds keep the order the backend sent and the result is still deterministic.
A leaderboard headed "By rounds" that was not ordered by rounds would read as a bug, which is why
this is the one place the backend's order is set aside.

**Somebody who has left is not placed.** They sit in a collapsed block at the foot of the list with
their figures kept, because a place is about who is keeping the household going now, and a roster
that has seen a few people through would otherwise read as a list of leavers. The window's totals
still include their work, so the visible percentages add to less than a hundred wherever somebody
has gone: that is what the block is for, and the fair share is counted over the members who are
still here, since a household cannot share with somebody who left.

**The figure the rankings are read by is a second axis in the URL.** `?by=rounds` is a link like
every window, so the server decides what is current and the pair is one pasteable page. It governs
the podium as well as the list, the two being one ranking: a leader on the card and a different
leader in the rows under it is the kind of disagreement nobody could unsee. Minutes stay the default
and are left off the URL, since time is what a household actually spends; rounds answer the other
question, which is who keeps turning up.

**The trend is the first thing given up.** The window before is a second read of the same endpoint,
run in parallel and allowed to fail on its own: a page about this week must not fail over last week.
It is offered only where the words can honestly name what it is measured against: last week, the
week before, and for a month **the same stretch of the month before**, since four days of December
against the whole of November would read as a collapse rather than as a month that has just begun.
That stretch is worked out by shifting a day off the month's own first, so no month arithmetic is
needed and February is clamped to its last day rather than overflowing into March. A range of the
reader's own gets no trend at all: nothing it could be compared with has a name. A rise is coloured
and a fall is not: fewer rounds than last week is not a failure, and red there would scold a
household for a quiet week. The drift is drawn as well as said, `TrendingUp`, `TrendingDown` or a
`Minus` for a window that matched the one before, and the arrow is `aria-hidden`: the chip's own
sentence names the direction, so the mark is for the eye and would otherwise be read twice.

**A title needs a number behind it.** Most minutes, Most rounds, Marathon, Quick draw and Climber are
drawn only where somebody earned them: the two averages need a second round to average over, Quick
draw is withheld where one person would hold it and Marathon both, and nobody at zero gets anything.
A row with rounds and no minutes reads as "9 rounds, no time recorded", never as 0%: the minutes are
a snapshot of each round's own estimate, so a task nobody estimated is work that happened and was
never timed.

**The page is in Workspace, not the overview.** Who is pulling their weight is daily reading beside
the board rather than administration, and the entry is called Stats because Share is already the
invite control's word. The rail needed no new area: anything that is not `overview` or `settings` is
Workspace, so the breadcrumb and the strip picked it up for nothing.

**The podium is the third hero card, and the brand colour is spent there.** The page reads as three
cards, the time and the rounds plainly and whoever is ahead in a filled one, because who is winning
is what a household opens this screen for. The three go across only from `xl`, because at `lg` the
rail takes 256px and a three-up grid leaves each card 232px: below that the podium takes the width
of two, which keeps every card at 290px or more at every width we draw.

**Every step of the podium wears the same picture, and it is a small one.** Inside a card near
290px a column comes out at 84px, so the pictures are 40px and the crown and the taller block say
who won. A step names its member by their **first name**
alone for the same reason, with the whole name and the place in an `sr-only` line, since the list
below says it in full. Two steps drop the grid to two columns rather than leaving a third empty, and
the steps are drawn in rank order with CSS placing the winner in the middle, so a reader hears
first, second, third. One worker alone draws a single 64px leader instead, which is the size
`Avatar` gained for the podium and now keeps for this.

**The window is one control in two shapes, and the days are the way into your own.** Four presets as
a segmented track measure some 340px, which a 360px phone has not got once the shell's gutter is
paid, so from `sm` they are that
track, the same shape the board's layout picker runs on, and below it they collapse into one
dropdown naming the window it is on. A sideways-scrolling track was the alternative and was dropped:
a reader would have had to drag a control to find a choice that was never hidden on a desk.

Above both sits a pill naming the days the window actually covers, which is the one thing a preset's
name does not say, and that pill is the custom window's own trigger rather than a fifth segment: a
calendar and two dates are the same thought. Both panels hang off the control column rather than off
the pill, exactly as a field's own bubble hangs off its row, because a 288px box anchored to a 90px
pill runs off a phone.

**The list says what it is in its heading's own (i), not in a line under the bars.** Member
contributions carries the (i) every section of this app names itself with, and the sentence behind it
is what the mark on each bar means: an even split, at the share it works out to. A legend under the
list said the same thing a second time, and a reader who has understood the line does not need it
twice. The (i) swaps to what the percentages are of where no split is worth marking, so the press
always says something.

**Every control on this screen is a 32px pill, under the app's 44px floor.** The track, the days
pill and the figure toggle choose what the figures are read over; none of them changes anything
about the household, so they belong beside the heading as chrome rather than competing with the
cards for attention, which at the bar's own height they did. It is the same size and the same
reasoning as the board's pager, and it is what brought four segments inside what a narrow screen
can draw. The rows
the phone's dropdown opens stay at 44, a menu being where the choice is actually made.

**The look came from a mock, the palette did not.** The design was taken from a Stitch comp whose
Material names map one to one onto tokens `globals.css` already defines, so the cards, the tiles and
the segmented tracks are ours and nothing new was added to the palette. Its resting card shadows
were dropped, borders being what this app separates surfaces with everywhere else; three of its
pieces were dropped for a better reason, which is that the data does not exist. "Most active day"
needs a per-day series this endpoint does not send, a comparison to episodes of television is
invented arithmetic dressed as a fact, and its per-member personality chips are nothing any field
could derive. A row wears a title it **earned** instead, so not every row gets one.

### Roles and access

Two role namespaces that behave completely differently:

| | Platform role | Group role |
| --- | --- | --- |
| Values | `USER`, `ADMIN`, `SUPER_ADMIN` | `GROUP_ADMIN`, `GROUP_MEMBER` |
| Where it lives | **in the access token** (`role` claim) | **not in the token**, per membership |
| Source | the JWT we already hold | `MyGroupResponse.myRole`, `GroupMemberResponse.role` |
| Scope | global | **per group**: admin of one, member of another |
| Spring enforces via | `ROLE_<role>` authority | `@PreAuthorize` plus a `@groupSecurity` bean |

The spec cannot express authorization, so a 403 is always a runtime discovery. The group phase
changed where it comes from: the check is declarative, so the framework refuses before any service
code runs, which is also why it cannot distinguish a group that is not yours from a uid that does not
exist.

**Platform role barely matters to this product.** Every real user is `USER`; listing all users is
ADMIN-only and changing a role is SUPER_ADMIN-only, neither of which belongs in the product UI.
**Group role is what gates anything.**

**Client-side role checks are UX, never authorization.** Anything in the browser is editable,
duplicating Spring rules creates two sources of truth, and a cached role goes stale, since a role
change or deactivation only takes effect at refresh. So the rule is **both, with different jobs**:
gate the UI optimistically so people are not shown controls that will fail, *and* still handle the 403
when the guess is wrong. Exactly the pattern the last-admin case needs.

The access token also carries `userId` and `uid` claims, so the numeric id is available without
storing it in the session or calling `/me`. Claims are decoded, never verified: only Spring can
verify its own signature, and none of this is a security boundary.

**Half built.** `groups/role/role.ts` is the one place a role string is compared, and its constant is
typed as `GroupRole` so a typo fails the build rather than quietly matching nobody. It stays one
predicate rather than a set of capability predicates (`canManageMembers`, `canRotateCode`) because
every capability the backend has is the same check today; the moment two diverge, this is the module
that gains them. No `server-only`, since a member row deciding which buttons it owns renders in the
browser.

---

## The API, annotated

The full catalog is the spec. This is what a _client_ needs that the spec can't say.

| Resource          | Path                           | Client notes                                                                                                                                                                                                                                      |
| ----------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth              | `/api/auth/*`                  | Public. `register` returns no tokens. `login`, `verify-email`, `refresh`, `google` return the pair, except that `login` and `google` return a **challenge** instead for an account with a second factor. `POST /2fa/verify` takes `{ challengeToken, code }` and answers the ordinary pair; capped at 10 a minute per IP. `logout` and `refresh` take `{ refreshToken }` in the body. |
| Account           | `/api/account`                 | The caller's own security. `POST /change-password` and `/set-password` return a **fresh pair** and revoke every other session. `GET /connected-accounts` reports `{ passwordSet, googleLinked }`. `POST`/`DELETE /connected-accounts/google` link and unlink. `POST /deactivate` takes `{ password }`, required only where one is set. |
| Two-factor        | `/api/account/2fa`             | **Every one has a caller.** `GET` reports `{ enabled, pendingSetup, confirmedAt, recoveryCodesRemaining }`. `POST /setup` takes `{ password }` and returns `{ secret, otpauthUri }`. `POST /enable` takes `{ code }` and returns ten recovery codes **plus a fresh pair**, having revoked every other session. `POST /disable` and `POST /recovery-codes` both take `{ password, code }`, the code either kind and spent either way; only `disable` answers with a fresh pair. The password is ignored for a Google-only account. A state mismatch is a `409` with no code, so the client refetches status. |
| Users             | `/api/users`                   | `GET /me` is the caller's own profile and **the source of their numeric `id`**, needed for `?userId=` filters. `GET /api/users` is platform-ADMIN only. `PUT /{uid}/role` is SUPER_ADMIN only and has no place in the product UI. |
| Groups            | `/api/groups`                  | `GET /mine` is the one to build on: it returns `myRole`, `memberCount` and `dateJoined` per group, takes `q`, a repeatable `role` and a `sort`, and refuses an unknown value with a `400`. `GET /{uid}` carries the first two as well. `POST /join` takes `{ inviteCode }`. `POST /{uid}/invite-code` rotates and **invalidates every outstanding invite**. `inviteCode` is sent only to that group's admin. |
| Group members     | `/api/group-members`           | The roster is `GET /api/groups/{uid}/members`, not here: `?groupId=` is gone. Addressed by the membership's own `uid`. Role change is `PATCH /{memberUid}/role` with `{ role }` in the **body**. `DELETE /{memberUid}` is both "remove" and "leave". `POST` is SUPER_ADMIN-only platform tooling, so a group admin cannot add anyone. |
| Tasks             | `/api/tasks`                   | `GET` needs `?groupId=`. Addressed by `uid`. Creating one requires `groupId`, `createdById` (a GroupMember id), `name`, `status`. `priority` was required and is not any more. |
| Task completions  | `/api/task-completions`        | A task's own rounds are `GET /api/tasks/{uid}/completions`, cursor-paged, not a list here: there is no `?taskId=` and no per-member route. Addressed by `uid`: `GET /{uid}` reads one round and `DELETE /{uid}` undoes it, putting the task's schedule back and deleting the round's photo. It refuses a round on an archived task with a `409 TASK_ARCHIVED`, checked first, anything but the newest with a `409 TASK_COMPLETION_NOT_LATEST`, a round that is not the caller's with a `403`, and one already undone with a `404`. The spec documents none of those three statuses. |
| Task stats        | `/api/groups/{uid}/task-stats` | Member-only. `dateFrom` and `dateTo` bind `OffsetDateTime`, so both carry an offset and `dateTo` is **exclusive**; sending neither asks for the current **UTC** week. Counts `DONE` rounds attributed to somebody, windowed on when they were recorded rather than when they were due, minutes falling back to the task's own estimate and then to zero. Archived and deleted tasks still count. Answers every active member, a former one who worked in the window, and the totals, sorted by minutes then membership uid. `to` on or before `from` is a `400` carrying no code. |
| Categories / Tags | `/api/categories`, `/api/tags` | Listed from the group's path, addressed by their own `uid`. Duplicate name in a group is a `409`. |
| Notifications     | `/api/notifications`           | Read-only plus `PATCH /{id}/read`. All GETs need `?userId=`. `/unread/count` is cheap enough to poll for a badge. |
| User settings     | `/api/user-settings`           | The caller's own theme, language and zone. `GET` answers the defaults (`SYSTEM`, `EN`) when nothing was saved, so there is no empty state. `PUT` is a **full replace**, `@NotNull` on theme and locale and setting `timeZone` and `tzDeviceFixed` from whatever arrives, so a screen editing one field sends all four back or clears the two it left out. |
| Notification settings | `/api/notification-settings` | The caller's own, account-wide. `GET` answers the saved channel and entity overrides, nulls and all, plus every configurable event **resolved** and the quiet hours. `PUT` is a whole-document replace: it rebuilds from what arrives, so a row or an hour left out is cleared, and it answers with the same resolved shape. A non-configurable event or entity is a `400`, as is one quiet hour without the other. Cadence is reported and cannot be written. |
| Group notification settings | `/api/group-members/{memberUid}/settings` | One membership's muted events. Checked before the account document and carrying no channel, so a mute silences email and push together; the in-app row is written either way. No caller yet. |
| Devices           | `/api/devices`                 | `GET` is the caller's own devices, scoped by the token; `POST` is push-token registration rather than a settings call. Addressed by `uid`, which is **not** the `X-Device-Id` header: `PATCH /{uid}` renames one, `POST /{uid}/logout` ends that device's sessions, `DELETE /{uid}` removes it, and `DELETE` on the collection removes every one and revokes every session. All three single-device routes answer `404` for a device that is not the caller's or not there. |
| Audit logs        | `/api/audit-logs`              | `?groupId=`, or `/entity?entityType=&entityId=`, or `/member/{id}`. Could power a group activity feed. |

### Status codes and what the UI does

| Code | Meaning                                                                 | UI                                                                                 |
| ---- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 2xx  | Success                                                                 | POSTs really return 201 though the spec says 200, so never branch on the exact code |
| 400  | Validation, malformed body, bad enum or param type                      | Render against the field; `message` joins the field errors                         |
| 401  | Missing, expired or invalid token, bad credentials, deactivated, unverified | Refresh once, then log out. One generic message on the login form. On `/api/account` and the two-factor endpoints it is the credential in the body being refused, so it shows against the field, and it is the **code** that routes it, never the status: `TWO_FACTOR_CODE_INVALID`, `TWO_FACTOR_CHALLENGE_INVALID`, `PASSWORD_INVALID`, `ACCOUNT_DEACTIVATED`. A dead session answers 401 from those endpoints too, carrying none. |
| 403  | Authenticated but not permitted                                         | Permission message. **Never** log out, never retry. Not predictable from the spec. |
| 404  | Not found, or unknown route                                             | Not-found state for the resource                                                   |
| 409  | Duplicate, or a violated rule (last admin, already a member)            | Show the server's `message` verbatim, it is written for humans                      |
| 429  | Rate limited                                                            | Message plus the `Retry-After` window. No auto-retry loop.                         |
| 500  | Unhandled                                                               | Generic message; the server never leaks detail                                     |

**The retry window is composed in one place.** `api/retry-phrase/retry-phrase.ts` exports
`rateLimitMessage`, taking the `ApiError` rather than the seconds, because every call site wants the
same sentence. Login and Google sign-in were missing it entirely, which the backend's catch-all
`auth` tier makes easy to hit at ten requests a minute per IP: a mistyped password a few times, or a
household behind one address. The header is optional, so a missing one degrades to "shortly" rather
than inventing a number.

### Rules the spec can't express

From the backend bible. Getting these wrong produces UI that lies:

- **Rejoining never restores an admin role.** Someone who left and rejoins by code comes back as
  `GROUP_MEMBER`, on the same reactivated membership row.
- **An unknown invite code and a deleted group's code both return `404`**, deliberately, so a
  redeemer cannot probe for codes that once existed. Do not write copy that distinguishes them.
- **The invite code is admin-only.** `inviteCode` comes back `null` for a plain member, so invite UI
  is gated on the role rather than on the field being present.
- **Rotation is the only revocation.** No per-invite tokens; rotating kills every outstanding invite.
- **Last-admin protection.** Demoting or removing the last active `GROUP_ADMIN` is a `409`. Disable
  the control when they are the only admin, _and_ still handle the `409`, since another admin may
  have left meanwhile.
- **Joining is self-service.** Holding a valid code _is_ the authorization. A second attempt is `409`.
- **A user with no group has nothing to do.** No tasks, no categories, no tags: the group is the
  authorization boundary. "Create a group or join one" is a first-class screen, not a fallback.

---

## Known API gaps

Found by reading the spec against the MVP list. Each needs a backend change or a documented
workaround **before** the feature depending on it gets built.

1. ~~**A group member's name can't be resolved.**~~ **Closed.** `GroupMemberResponse` nests a `user`
   of `{ uid, name, lastName, photoUrl }`, so a roster renders from one call. Deliberately no email:
   an invite code admits whoever holds it, so the roster shows display fields only. Kept numbered,
   because the gaps below are referred to by number. Two things are still owed and noted where they
   matter: `addedBy` and `removedBy` exist and are always null, and a soft-deleted group neither
   deactivates its memberships nor stops answering a direct read.
2. ~~**Tags can't be attached to tasks.**~~ **Closed.** A task's write takes `tagNames`, the
   backend creating what it does not hold, and a task answers with its tags. Filtering a board by
   one is `?tagUid=` on the endpoint.
3. ~~**No file upload for a task.**~~ **Closed.** `UploadPurpose` holds `TASK_PHOTO` and
   `COMPLETION_PHOTO` as well, both resolved by `targetUid` per purpose, and a task and a
   completion each carry a `photoUid` our own image route reads. The first signs against the
   **group**, so a picture can be attached while the task is still being created; the second
   signs against the **task**.
4. ~~**Notifications are read-only.**~~ **Closed.** A Go service behind RabbitMQ sends the mail and
   the push, `GET /api/notifications` and `/summary` read the in-app rows, `PATCH /{uid}/read` and
   `POST /read-all` mark them, and `POST /api/tasks/{uid}/nudge` is the ping a member, rate limited
   to one an hour per task. The id in that path is a uid now.
5. ~~**No server-side task filtering.**~~ **Closed.** `GET /api/tasks` takes the search, every
   axis the board offers and the page, and refuses a value it does not know rather than falling
   back, so nothing on the board is narrowed, sorted or paged in the browser.
6. **The dev profile's access token lasts a year and can't be shortened.**
   `application-dev.properties` hardcodes `jwt.expiration=31536000000` with no placeholder, so
   `accessTokenExpiresWithin` never returns true against a local backend and the single-flight
   refresh in Proxy has never run outside MSW. That is the most dangerous code we have, since refresh
   tokens are single-use and losing the rotated pair kills the session silently. Needs one line on the
   backend to make it overridable; then compose can set it to a minute for one test.
7. **No "leave group" distinct from removal.** `DELETE /api/group-members/{id}` exists, but whether a
   plain member may call it on their own membership is a `@PreAuthorize` question the spec cannot
   answer. Verify against a running backend before building the control.
8. ~~**The audit log can't be read for a group.**~~ **Closed.** `GET /api/audit-logs/groups/{groupUid}`
   is uid-scoped and an entry names its actor and its target, and `changedFields` carries the diff of
   an `UPDATE`. The three old endpoints are gone and carried no authorization at all, so nothing
   migrates. The filter by actor owed here has landed: `AuditLogQueryRequest` also takes `actorRef`,
   `dateFrom` and `dateTo`, an actor being a **user** uid, a third namespace from the membership uid
   `entityRef` carries. `dateTo` is exclusive and both dates want an offset.
9. ~~**No group photo upload.**~~ **Closed.** `GroupRequest.photoUid` names an upload and
   `/api/uploads` signs one. A profile picture is covered too, by `USER_PHOTO`: an account carries
   our `photoUid` or Google's `photoUrl`, never both, and clearing ours makes Google's reappear.
10. ~~**A group's tasks, categories and tags cannot be listed from its uid.**~~ **Closed.** All
    three are uid-scoped now: `GET /api/groups/{uid}/categories`, `/tags` and `/tasks`. The two
    label lists are consumed and the board reads from `/api/tasks`. A **write** to a label carries no
    group at all, addressing one by its own uid, and only a create names the group in its body.
    Completions stayed per task (`GET /api/tasks/{uid}/completions`), which is what the share
    endpoint exists for instead.

---

## Gotchas

1. **API timestamps have no `Z`.** They are UTC, but `new Date("2026-09-28T10:00:00")` parses as
   _local_. Every date bug in this app will be this bug. The write direction is the mirror: the DTOs
   are `LocalDateTime` with no Jackson config, so `ISO_LOCAL_DATE_TIME` applies and a trailing `Z` is
   a **parse failure**. Both directions go through `src/lib/time/api-date/api-date.ts`.
2. **Three id namespaces in one payload**: `uid` (string, external), numeric `id` (per entity), and
   GroupMember ids masquerading as person references.
3. **Local dev issues year-long access tokens**, so refresh, rotation and the `401` path are
   effectively untested locally. Test them against staging.
4. **Refresh tokens are single-use.** Concurrent refreshes kill the session.
5. **`403` is invisible until it happens.** The spec models _that_ a token is needed, never _which
   role_. Each new screen needs its permissions checked against a running backend.
6. **POST returns 201 while the spec says 200.**
7. **Only unknown-email and wrong-password share a message**, both `401` with "Invalid email or
   password", which is anti-enumeration. Deactivated, Google-only and unverified each have their own,
   and only the unverified one carries a `code`. Verify-email's failures *are* all one message, and
   resend is always `200`. Copy must not imply knowledge the API withheld.
8. **`docs/openapi.json` is regenerated on every backend dev start.** A noisy diff is normal; a
   _shape_ change in it is an API change we need to follow.
9. **`priority`, `status` and `recurrenceType` are plain strings with no enum in the schema**, being
   CHECK-constrained in SQL only, and `recurrencePattern` is free-form JSON. Define the unions
   ourselves and validate at the boundary; a typo is a `400` at runtime, not a compile error.
10. **Notifications reference `userId`, not group membership**, and carry denormalized `taskId` and
    `groupId`, so one can arrive for a group the user is not a member of.
11. **A `NEXT_PUBLIC_*` variable that `config/env/env.ts` validates must be set at runtime too.** Next
    inlines `process.env.NEXT_PUBLIC_X` only at a literal reference, and `readEnv` reads it in a loop,
    so a built server bundle sees `undefined` unless the container is given the value. Missing it
    throws inside the Server Action, where the catch turns it into "Something went wrong".
12. **The spec's status-code list is incomplete.** All 56 operations document 200/401/429/500 (most
    also 400/403) and _nothing else_: `404` and `409` appear nowhere, though both demonstrably occur.
13. **Next 16 renamed Middleware to Proxy.** The file is `src/proxy.ts`. A `middleware.ts` written
    from memory simply never runs, with no error and no warning.
14. **Cookies cannot be set during a Server Component render.** `.set`/`.delete` need a Proxy, Route
    Handler or Server Action, which is what forces refresh into Proxy.
15. **No response headers are documented at all**, including the `Retry-After` the rate limiter sends
    on `429`. Read it defensively and tolerate its absence.
16. **Stitch screens ship their own Tailwind scale.** A pasted page's `rounded-xl` is 0.75rem against
    our 1.5rem, so a copied class doubles every corner; it maps to our `rounded-md`. Check the pasted
    config before trusting any class name.
17. **An MSW major can silently disarm the test network guard.** MSW 3 renamed `onUnhandledRequest`
    to `onUnhandledFrame` *and* defaults to warning, so the old option name became a no-op and
    unhandled requests reached the real network while the suite stayed green. `typecheck` caught it;
    nothing else would have.
18. **No envelope field is marked `required`** in `openapi.json`, not even `success`. The declared
    `ErrorResponse` schema is the same envelope with `success: false` and is referenced by zero
    responses. Narrow at the boundary rather than trusting the shape.
19. **Google's sign-in button is a cross-origin iframe that declares no `color-scheme`**, so it is a
    light document. Under our dark `:root` the schemes disagree, the browser stops treating the iframe
    canvas as transparent and paints it opaque, and a white slab appears around a button that is still
    a pill inside it. Only a *rebuilt* widget is affected, and `renderButton` is rebuilt on every width
    change because width is a constructor option, so the first paint always looks right and a later
    resize is what breaks it. The slot pins the iframe to `color-scheme: light`. Reproducing it needs
    a real browser at two widths.
20. **Moving `proxy.ts` into a directory removes the auth boundary, and the build says nothing.** Next
    looks for it only at `src/proxy.ts` or the project root. From `src/proxy/proxy.ts` the build still
    succeeds, prints no `Proxy (Middleware)` line and writes no `functions-config-manifest.json`, so
    every protected route is open. Measured by moving it and rebuilding. The same pinning applies to
    `page.tsx`, `layout.tsx`, `route.ts` and `error.tsx`, where the cost is only a missing page.
21. **A cookie Proxy sets on the response is invisible to the render that response carries.** The
    browser gets it, so the *next* request is right and the current one is not, which reads as an
    off-by-one navigation. `request.cookies.set()` rewrites the request's own `cookie` header, and
    `NextResponse.next({ request })` forwards it to the render, which is how the theme cache repaints
    the page it was read for. Verified through the forwarded `x-middleware-request-cookie` header and
    again against a running build.
22. **Next's `RSC` header never reaches Proxy**, so it cannot tell an RSC payload from a document.
    `sec-fetch-dest` is the one that arrives: `document` for a navigation, `empty` for the `fetch` an
    RSC payload travels on. A unit test can assert the opposite happily, because `NextRequest` keeps
    whatever header the test sets.
23. **`X-Forwarded-For`'s leftmost entry is caller-chosen.** Cloudflare appends the connecting IP
    rather than replacing the header, so a client sending its own keeps that entry at the front all
    the way to the origin, and anything deriving identity or a rate-limit key from it is reading
    attacker input. `CF-Connecting-IP` is set at the edge from the TCP peer and holds one address.
24. **`100dvh` moves under a phone address bar.** The bar hides the moment a page scrolls, which grows
    the dynamic viewport, so a `min-h-dvh` box is taller than the visible area while the bar is up:
    every full-height screen is a few pixels scrollable, and a refresh restores those pixels, so the
    page appears to jump once loaded. Centred content shows it worst. `svh` is the smallest viewport
    and never changes, and the strip left uncovered paints `body`'s own background.
25. **`google.accounts.id.initialize()` cannot be called twice in one document.** Google logs that only
    the last call counts, but the credential it then mints can still carry the **first** call's nonce,
    and the backend answers "Invalid Google token". Signing in with Google, signing out and trying
    again is the path that hits it: the sign-in spent the nonce, `/login` minted a fresh one, and
    `redirect()` is a soft navigation, so the JavaScript that configured Google was still alive. A new
    nonce therefore needs a new document, which is what `gisNonceIsStale` reports and the widget acts
    on by reloading.
26. **Tailwind 4's Preflight no longer gives a button `cursor: pointer`.** Version 3 did, so every
    button showed the arrow and it read as our own styling bug. Browsers never set the hand for a
    `<button>`, only for a link, so there is nothing to fall back on. One base rule in `globals.css`
    restores it for `button:not(:disabled)` and `[role="button"]:not(:disabled)`, and the exclusion is
    what lets a deliberately dead button keep `disabled:cursor-not-allowed`.
27. **Google renders its button two ways, and only one of them resizes.** On `localhost` the widget is
    inline elements laid out once at 40px. On the staging origin the same call renders an `<iframe>`,
    which measures **80px for a frame** before settling at 44. The slot used to be `min-h-13`, a
    floor, so that frame grew the centred auth card 28px and dropped it back, moving everything on
    screen 14px down and up again half a second after load. Measured on staging as `874 -> 902 -> 874`
    with two `layout-shift` entries naming the iframe. A fixed `h-13` box with `overflow-hidden` holds
    both renderings. **It cannot be reproduced locally**, because local never gets the iframe.
28. **An accessible name built from two elements loses the space between them.** A nav entry reading
    "Members" beside a "Soon" chip computes as `MembersSoon`, and a hidden separator span does not
    help: the name computation trims every node it concatenates, and JSX strips the whitespace between
    two sibling elements, so there is no text node either. Not a jsdom artifact. The fix is an explicit
    `aria-label`, which also keeps a collapsed rail labelled once its labels are `lg:hidden`. Found by
    printing the rendered names rather than by reading the markup.
29. **A centred page shrinks to its own text under a flex column, and `min-height: 100%` does not
    resolve against a flex item.** Making `main` a flex column, so a group's rail could stretch, broke
    every page whose root is `mx-auto max-w-app`: auto cross-axis margins cancel
    `align-items: stretch`, so the root took its fit-content width, 85px where 1200 was expected.
    Giving the row `min-h-full` did nothing either, 18px where the viewport offered 725. A grid shell
    with `grid-rows-[auto_minmax(0,1fr)]` and a block `main` fixes both, because a grid area's height
    is definite for a percentage while block children keep their stretch, and content taller than the
    viewport still grows the row. Measured in headless Chrome rather than read off the spec.
30. **A grid shell needs an explicit column, and `sr-only` inside a scroller leaks out of it.** The
    group's tab strip is `overflow-x-auto`, which still hands its content's max-content width to the
    track above it, so the shell's implicit `auto` column sized `main` to **1068px inside a 360px
    phone** and the page scrolled sideways. `grid-cols-1` is `repeat(1, minmax(0, 1fr))`, which cannot
    exceed its container, and that took it to 434px. The rest was the `sr-only` band headings: nothing
    between them and `<html>` is positioned, so their static position inside the scrolled strip became
    page overflow. They are `hidden lg:block` now, with `aria-labelledby` still naming each list from a
    `display: none` heading. Measured at 1068, then 434, then 360.
31. **A percentage height inside a `place-items-center` grid is indefinite, so `size-full` sized only
    the width.** Both avatars draw their image in a fixed box that is a grid with no explicit rows, so
    the implicit row is content-sized: a width of 100% resolved against a definite column at 128px,
    while a height of 100% against an indefinite row resolved as `auto` and came out at the intrinsic
    height. `object-cover` then did nothing, since the element already matched the image's ratio, and
    `overflow-hidden` hid the evidence: a tall photo was drawn at its own height and **clipped from the
    top rather than cropped to its middle**. It only showed once a group photo came from a phone camera
    rather than from Google, whose avatars are square. Next's own dev check caught it by comparing each
    rendered dimension against its attribute. The fix is `fill` with `relative` on the box, which sets
    the position and both dimensions itself. `Avatar` carries the same shape and is latent for as long
    as every profile photo is square.

---

## Roadmap

The order the app gets built in, and why that order. Each phase is shippable and unblocks the next.

**Phases past the current one are direction, not design.** They say _what_ and _why_, never _how_:
the how gets decided when we reach them, and lands in this document then. A phase whose _Known API
gap_ is still open does not get started; the gap gets raised with the backend instead.

| #     | Phase                      | What it is                                                                                                                                                         | Why here                                                                                                                                                                                                    |
| ----- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0** | **Initialize** ✅ done | `create-next-app` with the flags chosen deliberately, folder layout, lint/format, `.env.example`, first commit. | Every choice made here (App Router, `src/`, import alias, Turbopack) is expensive to reverse later. |
| **1** | **API layer and session** ✅ done | Envelope unwrapping, a typed API error, the UTC time module, the encrypted cookie session, single-flight refresh, the proxy that draws the auth boundary. | Everything sits on this, and it is where a mistake looks like a backend bug. Unit testing arrives here, on the code most worth testing. |
| **2** | **Auth screens** ✅ done | Register, verify, login, Google sign-in, password reset, logout, and the error and 404 boundaries. | The first flow that exercises phase 1 end to end against a real backend. Refresh was proved against Docker with a shortened token lifetime. CI is what this phase unblocks. |
| 3     | **Account and settings** ✅ done | `/app/account`, the avatar menu, the grouped settings shell, devices and sessions, password, connected accounts, deactivation, and the appearance, language and notification preferences. | The backend binds sessions to devices, which only pays off once someone can see and revoke them. It also settles the `/app/*` prefix and the account chrome every later screen hangs off. |
| **4** | **Groups and members** ✅ done | `/app` as the group list split by role, create, join by code, the no-group empty state, the header pill, and the group shell with its rail: overview, tasks, tags and categories, members, settings, leave. Members folded in from phase 6, since the backend shipped both together. | A user with no group has nothing to do, so nothing after this works without it. "Which group am I looking at" is settled: the uid in the URL, with no app-level state. |
| **5** | **Tasks, the core loop** ✅ done | The board, its detail panel, create, edit, delete, complete, skip, claim, archive, a task's own history and undoing a round, which `DELETE /api/task-completions/{uid}` made possible. Claiming goes through `POST /api/tasks/{uid}/claim`, so `PUT /api/tasks/{uid}/assignee` still has no caller: the form's whole-state PUT is how a round is handed to somebody else. | This is the product. The app is useful at the end of this phase and not before. The filters went to the backend and the URL, so **React Query did not earn its place**: there is no client cache to invalidate. |
| 6     | ~~**Members and roles**~~  | Folded into phase 4: the roster, invite, role change, remove and the last-admin handling ship with the groups work. | It was only separate because a member's display name could not be resolved; the membership now carries its user. |
| 7     | **Categories and tags** ✅ done | `/app/groups/[uid]/labels`: both lists on one screen, with the presses gated per control rather than per section. | Taken **before** phase 5, not after: the backend shipped labels and tasks together, and the task form cannot offer a category or a tag that nothing manages. |
| 8     | ~~**Calendar view**~~      | Dropped. Tasks over `nextDueDate`, never started. | A board of lanes answers "what is going on" better than a month grid does for a household, so phase 14 took its place. |
| 9     | **Notifications** ✅ done | The bell beside the avatar: the unread badge, a page of 20 at a time, marking one read or all of them, a row's own menu, and the scope mark. Both settings screens and the nudge landed with it. **Quiet hours landed afterwards**, with the account's own time zone, which is what gives the window an hour to be read on. | Taken during phase 5, the backend having shipped delivery, a Go sender and a settings contract of three levels. The bell reads what no setting can silence, in-app being no channel. |
| 10    | **PWA**                    | The install prompt and the offline shell. The manifest, the icons and the worker came with phase 11. | Deliberately late: a capability layered onto a working app, and an offline shell for screens that do not exist yet is wasted work. |
| 11    | **Push notifications** ✅ done | A manifest, a service worker, the permission flow and the address stored per device. | Taken before phase 10 rather than after: push needs a worker and, on iOS, an installed app, so it brought exactly those two and left the install prompt and the offline shell where they were. |
| 12    | **Photos** ✅ done | Task photos and completion photo proof. | Unblocked when `UploadPurpose` grew `TASK_PHOTO` and `COMPLETION_PHOTO`, so it shipped inside phase 5 with the form and the round that carry them. |
| 13    | **The share** ✅ done | `/app/groups/[uid]/stats`: the window's totals, a podium, the ranked list and the titles, off one `task-stats` read. | Taken during phase 5, like phase 7 before it: the endpoint and the rounds behind it already existed, and "who is actually doing this" is the question a household asks the moment the board works. |
| 14    | **Board view**             | A third layout beside the list and the cards: tasks in lanes. Not designed yet, deliberately. | **Last on purpose.** It is a layout over data phase 5 already fetches, so nothing is blocked by waiting, and the fundamentals come first: time zones above all, a board of lanes reading a due date in the wrong zone being wrong in a way a list is not. |

**Cross-cutting work**, slotted where it earns its place rather than done up front:

- **Testing**: Vitest, Testing Library and MSW arrive in phase 1, on the API and session layer, which
  is pure logic with high consequence. End-to-end testing is a later, separate decision.
- **CI**: landed after phase 2. Two workflows, one `verify` job, Sonar with a coverage gate, and a
  production pipeline that promotes the staging image rather than rebuilding.
- **Two-factor authentication**: the backend shipped it during phase 3, so it is matched in pieces
  rather than as a phase of its own. The **gated sign-in landed first**, because an account that
  enabled a second factor anywhere else could not get into the app at all until it did. Then the
  settings card, enrollment, turning it off and reissuing codes, and the gate on changing a password,
  setting the first one and deactivating. That completes the one provider the backend has.
- **Hosting and deployment**: Render, deploying the Docker image the pipeline pushes, the same way the
  backend deploys. The `Dockerfile` written in phase 2 as a local test harness is now also the
  deployment artifact, which is why it takes no build arguments.

---

## Open questions

Unanswered on purpose. Each gets decided when the work reaches it.

- **Whether a desktop push is worth a companion extension**: deferred, not rejected. A closed
  browser receives nothing and no web app manifest can ask to stay resident, where an extension
  declaring the `background` permission can hold a tray process open. So an extension of ours is the
  only route to a push on a desktop with everything shut, and it is a second artifact to publish,
  review and keep in step for a case a phone already covers. Left until somebody actually wants it,
  with Run on OS Login as the answer meanwhile.
- **Staging API URL**: recorded nowhere in either repo. Blocks `.env.example`'s staging row and
  `metadataBase`. No longer blocks refresh, which was proved in Docker by shortening
  `JWT_EXPIRATION`.
- **The bucket's CORS policy in staging and production**: the browser PUTs straight to the bucket, so
  it needs `PUT` allowed from our origin with `Content-Type` among the allowed headers, or every
  upload is blocked before it leaves. Nothing in this repo can grant it. Local works; neither deployed
  environment has been tried. **The browser now GETs from the bucket as well, and that adds nothing
  to this**: an `<img>` carrying no `crossorigin` is a no-CORS request, which the browser paints
  whatever the bucket says, redirect or not. Only the PUT, which is a real `fetch`, needs the policy.
- **A real breached-password check**: `isGuessable` carries 24 common passwords, which stops the
  obvious ones and nothing else. Pwned Passwords' range API is the normal answer (k-anonymity, so no
  password or full hash leaves our server) at the cost of a call inside register; a bundled top-10k
  list avoids the call and the dependency on someone else's uptime.
- **Absolute session cap**: the session is rolling, so every refresh restarts the 14 days and an
  active session never ends. A cap needs a limit *and* a decision on where the clock lives: one the
  cookie reports is one the cookie can lie about, so it must be sealed at first login and carried
  through every rotation.
- **Telling one sign-in from another**: the backend writes a password sign-in, a Google one and one
  behind a second factor as the same `LOGIN` action, differing only in an English sentence no field
  carries. Our line is phrased, so an account's trail cannot say how somebody signed in. The fix is
  the backend's: either an action per method or a field on the entry. The same holds for `REGISTER`,
  which is written for a password sign-up and a Google one alike.
- **Error tracking**: nothing exists, so a production bug is invisible. Worth doing early for one
  reason: the backend mints a `requestId` and echoes it as `X-Request-Id`, so forwarding it into error
  reports links a frontend error to the backend log line. Nearly free now, hard to retrofit.
- **Translating the interface**: the backend stores `EN`, `DE` and `SL` per user and the language page
  saves the choice, but every string is still English in the component that renders it. The decision
  is the library and the shape: `next-intl` with message catalogs and a locale read from the saved
  preference rather than from the URL, since the preference is account state. Until then `<html lang>`
  stays `en`, because a `lang` the copy does not match is worse than none.
- **Where support lives**: the deactivation confirmation points at `/support`, which is not a route,
  so it lands on the 404. A page of our own, a `mailto:`, or a hosted help desk. Nothing warns at
  build, because a `Link` href is not checked against the routes that exist.
- **End-to-end testing**: whether, with what, and where it runs. Async Server Components and the
  httpOnly session both fall outside Vitest's reach. Not urgent until a flow spans several pages.
- **Cache Components**: Next 16's newer rendering model (`cacheComponents: true`), under which reading
  `cookies()` no longer forces a route dynamic, so logged-in pages prerender a static shell and stream
  the per-user parts, and `use cache: private` caches cookie-dependent reads per session. Better for
  us and stricter, needing explicit `<Suspense>` boundaries and more concepts. Left off at scaffold;
  revisit when the first real data screen makes the cost visible.
- **TypeScript 7**: **blocked, not deferred**. typescript-eslint throws on `versionMajor >= 7`, so
  lint dies. Its tracking issue (typescript-eslint#10940) targets TS >=7.1. Revisit with the `~6.0.3`
  pin.
- **UI primitives**: hand-rolled or headless (Radix or shadcn-style)? Learning focus management
  ourselves against accessible dialogs and menus for free.
- **Canonical URL for `metadataBase`**: needs an absolute origin we do not have. Until then pages
  carry titles and descriptions but no link-preview metadata, since a relative OG image resolves
  against nothing and Next warns at build.
- **Offline behaviour**: read caching is straightforward; queuing mutations is a real
  distributed-systems problem (ordering, conflicts, auth expiry while queued). **Logout is the first
  known victim and the clearest argument for a queue**: it is best effort at the backend and certain
  in the browser, so a logout with the API unreachable clears the cookie while the refresh token
  stays live for up to 14 days, and because rotation resets that window, a token that keeps being used
  never ages out. Nothing holds the token afterwards, since its only copy was the cookie we deleted,
  but the row is still an active session in the devices list. The fix belongs with the PWA in phase
  10: a durable queue in IndexedDB that replays the calls that never landed. A revoke is the easy end
  of that problem, being idempotent in effect and safe to replay late.
