# Sudachi — Social & People (formerly Clementine)

The people app of the citrus family, split out of Citrus Maxima on 16/11/2026 as **Clementine** and renamed **Sudachi** on 26/11/2026 (the old media app called Sudachi becomes MyLibrary). Its brand is a social red, and its logo is a red citrus wheel with a heart at its core beside a smaller orange wheel from the family: you and a friend.

**The internal id is still `clementine`**: the Drive tag (`citrusApp = clementine`), status.json `app`, localStorage and IndexedDB keys, the weekly packet names and this repository's address. Changing them would orphan your data on every device and break Mandarin's Call/WhatsApp buttons and Citrus's panel, so they move only in a coordinated step across the apps.

Sudachi owns every contact card and everything social:

- **Today** (calm since 1.4): **Next up** (your next plan, or the best person free with you, with one main action and your faces under it), **How it stands** (three rings: in touch this week, circles in touch, weeks in a row), **Needs you** (at most three, worst first, one action each, the rest behind “more”) and the week. Every way to add lives behind the **+** button. Earlier: the faces you choose (free with you today, favourites, or only people you pin; free soonest, most time together, most overdue, name, or your own order; Always / Auto / Never per person, and hide for today), each in a ring that lights up for how much of the day you are both free. The cards under it come in your order (Settings › Customise › Today). This week at a glance: your shift each day and who is free with you. Plans coming up, "did it happen?", things to **ask about** (due, or for people you see in the next two days), **this week years ago** (memories and yearly anniversaries), reminders (birthdays and other dates, money owed, friends you have not been in touch with), open polls, the best times. One tap to plan a meet-up, log a call, log an outing, share your free time, or find a day.
- **Free**: the who-is-free grid for friends, family or colleagues, a day sheet with everyone on one timeline, and **Find a day** for any mix of friends, family, colleagues and nurses.
- **People**: friends and family as rows. Tap one for their **profile**: reach them, when you are free together, their dates, gift ideas, money between you, notes, and everything you did together. Also: every colleague in the roster with their contact card, a birthdays-and-dates calendar (with **Get birthdays from Google**: reads the birthday and anniversary events Google Calendar makes from your Google Contacts, matches them to friends and colleagues, and saves what you tick), and saved groups. **Circles**: your people as rings of closeness (inner, close, friends, wider), each with its own keep-in-touch gap. **Trees**: a family tree that works out how anyone is related (aunt, first cousin once removed, sibling-in-law…), and a friend tree of who introduced whom and who knows whom. Profiles also hold their circle, life events (new job, a move, a baby, an exam… with a reminder to ask how it went), things to ask next time, how you met and food notes.
- **Outings**: plans coming up, money (who owes whom from shared bills, settle up), your year (meet-ups per month, who you saw most, favourite spots), **your places** (every place you met people, ranked by your ratings, with who you go with), **stickers** and your weeks-in-a-row streak, the history, and calls and messages.
- **Plans**: time polls (picking a time creates the plan and the calendar event), the wishlist, and team treats.
- **Sheets that do the work**: plan a meet-up (one time → a plan on your calendar; several → a poll); an outing with who brings what and the bill split; a share card picture for WhatsApp; who is coming (going / maybe / can’t, with the food notes of who is invited); share my free time as text; log a call or message (it counts as being in touch).

## 1.4 (26/11/2026)
- **The family cloud model** (claude/cloud-model.md, after Sudachi-the-library 1.4 and Zest 1.0): IndexedDB with two alternating copies on the device, tabs told of saves, one tab syncs at a time; Drive as a core `state.json` (settings, tombstones, **friends and contacts, where Mandarin reads them**) plus 8 part files, so one edit uploads one small file; deadlines on every request, retries at 30 s / 2 / 5 / 15 min, a stop that asks before a mass delete from another device, damaged files set aside; a plain **Your data** card opens Settings. “Not on Drive yet” survives a reload.
- **The signature**: the wheel logo (spins while syncing; the heart beats when you point at it), the corner fold on each screen's lead card, the fitted peel under titles, the pip on the active tab and today.
- **The people board** at 1600 px and up (the 27" monitor): next plan, who is free today, birthdays, money, quick actions, your streak.
- **Share to Sudachi** from any app (a maps link, a message, a contact): log an outing there, plan a meet-up, add to the wishlist, add a person, or save something to ask.
- **Arabic** next to English for invites and “Share my free time” (English / عربي / Both).
- **Apps working together**: what you bring to plans this week is published as `extra.supplies.need` for Zest's list, and Zest's `extra.shopping.bought` ticks it off (Sudachi changes only its own data).
- **The weekly Claude loop** (claude/claude-loop.md): a packet in the `claude` folder, a review back on Fridays, suggestions as buttons you tap.
- System Back steps back inside the app; the Steam Deck controller works (A, B, D-pad, L/R); animations pause after 20 s idle; nothing smaller than 12 px.

## How it fits with the other apps

One Google Drive tree for every app (see `HUB.md` in Citrus). Clementine finds every folder by its `citrusApp` tag (claude/drive-layout.md), so Citrus can move them into `Citrus/…`; today its own is `My Apps/hub/clementine/`, later `Citrus/Life/People - Clementine/`. It writes only there:

| File | For | What is in it |
|---|---|---|
| `state.json` | Clementine on your other devices (and Mandarin's read-only contact buttons) | everything Clementine keeps (merged per record, newest edit wins) |
| `status.json` | Citrus (contract v2) | one-line summary, next meet-up, pending items (birthdays, outings to confirm, overdue friends, polls), birthday tasks offered to Citrus, metrics, deep links |
| `contacts.json` | Mandarin, Citrus | phone, WhatsApp, Snapchat, Instagram and nickname by rota key — never notes |
| `backups/state-YYYY-MM-DD.json` | you | one copy a day, newest 14, plus a copy before a migration or restore |

Clementine **reads** only `hub/mandarin/shifts.json` (your days, the roster by rota key, the GP legend) and, once, `hub/citrus/state.json` to bring friends, contact cards, outings, polls, the wishlist, treats and the Social timing over (with Undo).

Deep links: `…/Clementine/?from=citrus&do=today|free|find|invite|log|call|share|outings|birthdays|people|colleagues|groups|plans|poll|add`.

Faces: initials, an emoji, a character you build (shape, eyes, mouth, something on top — leaf, bow, cap, ghutra, hijab, crown, headphones, curls), or a photo (cropped and shrunk on the device, kept only in Clementine's own state.json), with a ring colour of your choice. Your own face shows on Today.

Look (synced): accent (clementine, peach, berry, lime, sky, grape), bubbly or classic shapes, comfy or compact, celebrations on or off.

Design: the citrus family's Manrope and Arcade / Clean / Paper interfaces, in Clementine's own palette (plum-ink, clementine, pith, leaf), Bricolage Grotesque for headings, and the segmented avatar ring (one hue per person).

## Development

Vanilla ES modules in `docs/`, no build step; GitHub Pages serves `/docs` from `main`.

```
bash test/all.sh      # every test; deploy only when it passes
sh scripts-bump.sh    # before each deploy: module list and cache name in the service worker
```

Browser tests use Playwright and an in-memory Google (`test/fake-google.mjs`), with made-up people in `test/fixture.mjs`. No real names, phone numbers or handles in the repo.
