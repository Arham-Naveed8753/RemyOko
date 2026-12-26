# Build plan

Move the approved design in `reference/site` to Astro, with GSAP doing the animation. Same look, same behaviour, real page addresses, a form that sends.

## Stack

| Part | Choice | Version tested |
|---|---|---|
| Site | Astro, static pages | 7.5.3 (Node 22.23.4 or newer) |
| Language | TypeScript, strict | 6.0.3 |
| Animation | GSAP with ScrollTrigger, CustomEase | 3.15.1 |
| Styles | The existing CSS, split by component | |
| Form | Astro Action + Resend | 6.51.2 |
| Hosting | Vercel adapter | 12.0.3 |
| Tests | Playwright | latest |

A small trial project confirmed the riskiest parts with these versions: the board survives page changes with its canvas intact, a page can grow open from a card with GSAP, and the form action answers when called from a static page. Sending through Resend, the Vercel deploy and the Flip plugin were not tried.

## Pages

| Address | What it is | Old address |
|---|---|---|
| `/` | Start page and tour | `#start`, `#tour` |
| `/projects` | Board pulled back to show every card | `#projects` |
| `/work/[slug]` | One page per project | `#gulp` and so on |
| `/about` | About | `#about` |
| `/contact` | Tour, stopped at the form card | `#contact` |

## Files

```
src/
  content.config.ts        project fields and their types
  content/projects/*.md    seven projects, from data.js
  data/site.ts             name, email, intro, FAQ, steps, desk notes
  layouts/Base.astro       head, fonts, persisted board, page slot
  components/board/        Board, Card, BriefForm, Steps, Nav
  components/work/         Lead, Turntable, Mark, Tones, TypeTester, NextProject
  components/about/        Desk, Steps, Shelf, Fit, Faq, StartLink
  pages/                   index, projects, contact, about, work/[slug], 404
  actions/index.ts         the form
  scripts/motion.ts        registers GSAP plugins, shared easings, reduced motion
  scripts/board/           camera, thread (line), draw, input, frames
  scripts/work.ts, about.ts
  styles/                  tokens, fonts, base
public/img, public/fonts
tests/
```

## What GSAP takes over

| In the reference | Becomes |
|---|---|
| `tick()` with its own frame loop | A function on `gsap.ticker`, added when something moves and removed at rest |
| `tour.p` spring | A tween with an ease that follows the same spring exactly, so moves start gently and keep their speed when redirected |
| `fly()` and `tour.jump` | A tween from the current camera to the target, keeping the pull-back on long trips |
| Wheel and drag handlers | Plain event listeners. `Observer` cannot let the form scroll first, and `notch()` needs every raw event |
| Line drawing out of the name | A tween on `drawn` |
| `Thread` class and FAQ loop | A tween on `k` that redraws the path |
| "How a project goes" | `ScrollTrigger` with `scrub`. The section is held by CSS `position: sticky`, as in the reference, and the line is a tween on `stroke-dashoffset`, so `DrawSVGPlugin` is not needed. Changed from the reference at the owner's request: one scroll, swipe or key press moves one card (`scripts/step-scroll.ts`), and cards rise into place instead of dropping and swinging |
| `Turn.spin()` and drag coasting | Tweens on the frame number |
| Image drift, shelf entrance | `ScrollTrigger` |
| Page open and close (`el.animate`) | `gsap.fromTo` on `clip-path`, plus the logo moving from card to header |

Keep as custom code: the canvas drawing, the line's shape, the camera's zoom maths and the turning-frame loader. No library does these. Keep as CSS: hovers and the FAQ opening.

## Behaviour that must not change

1. **One scroll, one card.** Input is ignored while a card travels. Trackpads keep sending events after the fingers lift, and Observer alone does not filter that out, so port the logic in `notch()`: wait for the events to fade, or for a clear new push. A drag reaches the next card and no further.
2. Any project opens on click at any time, before scrolling and in the middle of the tour.
3. The line leaves from the last letter of the name on the start page.
4. Product stills are loaded with the first page and travel with their cards. The 36 turning frames load only once a card has stopped. At most three sets stay in memory.
5. A project page grows out of its card and closes back into it. Its last section opens the next project.
6. FAQ answers slide out from the question while the looped line pulls straight. One open at a time.
7. "How a project goes": the line draws with the scroll and each card appears as the line reaches it. On phones there is 84px of space below it.
8. Everything works with a keyboard. Escape closes a page.

## Phases

Finish, check and commit each one before the next.

### 1. Setup and content
Create the Astro project in this folder by hand (it isn't empty, so skip the create command). Move fonts and images. Split `tokens.css` and `style.css`, keeping only what's used. Turn `data.js`, `logos.js` and the text in `about.js` into typed content. Set up Playwright.
**Done when:** build and type check pass, and a plain list page shows all seven projects from content.

### 2. Board, standing still
Base layout, persisted board, cards, start page, nav, line and pegs drawn at every stop. All five kinds of address work. The start page name appears on every page inside the board, so make it a `p` there and give each page one real `h1`.
**Done when:** `/`, `/projects` and `/contact` match the screenshots at 1440x900 and 390x844.

### 3. Board, moving
Camera, scroll lock, drag, keys, card sway, turning products, line drawing.
**Done when:** tests cover each of these: one hard trackpad fling, 12 fast wheel notches, a long phone swipe and six quick arrow presses each move one card; two separate flings move two; a card opens on click before any scrolling. No long task over 50ms during a move.

### 4. Project pages
All sections, the turntable, copyable colours, type tester, logo construction lines, next project. Page opening and closing. For project to next project, `scripts/pages.ts` does the swap itself and keeps the old page in place until the new one has grown, so no clone is needed.
**Done when:** opening, closing, browser Back and Next all work, and loading `/work/gulp` directly works too.

### 5. About page
Desk, pinned steps, shelf, fit lists, FAQ, "Start a project" link. Pages still scroll in their own box, as in the reference, so they can open and close over the board. Refresh ScrollTrigger after fonts load.
**Changed from the reference at the owner's request:** About slides over the board as a sheet in one second, once the page is ready to move.

**Done when:** it matches the reference at both sizes, and going About, Projects, About again leaves no duplicate triggers.

### 6. Form
Astro Action with server-side checks, a hidden trap field for bots, Resend for sending, and the visitor's address as reply-to. Keep the current error text; replace the "email app is open" message with a plain "sent" one. If sending fails, keep what they typed and show the email address.
Needs `RESEND_API_KEY`, `BRIEF_TO` and `BRIEF_FROM` in the environment, never in the code. `.env.example` explains each one.
There is no domain yet, so mail goes out from Resend's test address, which only delivers to the address the Resend account uses. With a verified domain, only `BRIEF_FROM` changes.
The Vercel adapter can't preview a site with server code, so `npm run preview` runs `scripts/preview.mjs`, which serves the Vercel build itself. Tests send to a stand-in (`tests/fake-resend.mjs`), never to Resend.
**Done when:** a test message arrives, and empty, invalid and failed sends each show the right message.

### 7. Launch
Page titles, descriptions, share images, sitemap, 404, favicon, image sizes. Check Lighthouse on a phone profile: aim for 95 or more in accessibility and SEO, 90 or more in performance. Try it on a real iPhone, a real Android phone and a real trackpad.
**Done when:** those pass on the Vercel preview address.

## Needed from the owner

Everything below is sample content today.

- [ ] Name, short intro, biography and email
- [ ] Real projects: name, client, year, problem, what was done, photos, logo as SVG, colours, typeface
- [ ] How products should be shown. The seven turning objects were made for the sample brands. Real ones need new renders or 36 photos on a turntable; still photos also work, without the turning.
- [ ] Budget ranges, project timeline, payment terms and FAQ answers
- [ ] Domain name, Vercel account, Resend account (before phase 6; verify the domain there once there is one)
