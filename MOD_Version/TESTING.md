# Check that everything works

About ten minutes. The demo figures show every colour and button without using your limits.
Use a **test folder** (for example `Documents\Test`), not a real project: Close session and Start session
write `CLAUDE.md`, `MEMORY.md` and session notes. Open a **new** Claude Code session in that folder.

The same list, in English, French, Dutch and German, is chapter 9 of the manual (`docs/out`).

## 0. Claude Code and the install

| Do this | You should see |
|---|---|
| In PowerShell: `claude --version` | 2.1.287 or later (older: `claude update`, then open a new PowerShell) |
| `claude plugin list` | `ai-usage-meter@ai-usage-meter`, the version, `Status: ✔ enabled`. "userConfig options not yet set" is normal |

## 1. The band

| Do this | You should see |
|---|---|
| Open a new session; do not type yet | **Details** at the left, then Session, Week and Compress, and "New session:" with **Start session** |
| Look at the robot beside **Details**, then send a message | It blinks now and then; while Claude works, its eyes scan |
| Pick Haiku in the model menu under the prompt (terminal: `/model`), then send a message | The Haiku robot (short antenna); the bar under it shows the effort |
| Send one message | The "New session" line disappears |
| Click Claude Code's `[-]` at the right end of the band | The band folds away to `[+]` |
| Click `[+]` (or press `ctrl+x ctrl+a`) | The band is back |

## 2. The warnings (demo)

| Do this | You should see |
|---|---|
| `/meter demo here 85` | Compress orange; "update your session notes, then you can carry on here" with **Write session notes** |
| `/meter demo here 93` | Compress red; "update your session notes now, then you can carry on here" blinks; **Close session** and **Compact** |
| `/meter demo 96` | Session red, Week 48 %; a short message about the 5-hour limit |
| `/meter demo context 92 A` | "other: demo-A 92%" in the band |
| `/meter demo off` | Your real figures again |

## 3. The details pane

| Do this | You should see |
|---|---|
| Click **Details** | The pane opens: limits, Compress, the last turns, buttons, other sessions |
| Click **Details** again | The pane closes |
| Open it, close it with its own close mark, click **Details** | It opens again |
| `/meter demo connectors` | In the band, in grey: "Claude Docs unused in 10 sessions: 680 tokens in every message" |
| Click **Details** | After the Haiku reader: **Connectors** "4 · unused: 2 · last 10 sessions" with a **Details** button |
| Click **Details** next to Connectors | Three groups: Connectors, Other servers, Part of the Claude app. Claude Docs "680 … 0 of 10" in the warning colour; a help line under the list |
| `/meter demo off` | Your real figures. In the first sessions after installing, no hint in the band: it needs 10 measured sessions |
| `/meter demo update`, then click **Details** | A short message: version 99.0.0 is available; at the bottom of the pane: "New version 99.0.0 (you have 2.3.0)…". After `/meter demo off` the line is gone |

## 4. The settings

| Do this | You should see |
|---|---|
| Type `/meter settings` (or click **Details**, then **Settings**) | The settings at the bottom of the pane, each with a button |
| Type `/meter language nl` (or choose **Language** under **Settings**) | The band and the pane in Dutch; the buttons stay in English (set it back with `/meter language en`) |
| Click **−** next to **Cache clock: cache lifetime** | 5 min (set it back to 60 with **+** afterwards) |
| Switch **Blink at red** off, then `/meter demo here 93` | Red without blinking (switch it on again afterwards) |
| Switch **Little robot in the band** off | The robot is gone (switch it on again afterwards) |
| Set **Robot size** to 4 | A larger robot |
| Click **On** next to Haiku reader in the pane, then ask Claude to search the whole project | The runs count up; the band shows `Haiku … %` |
| Click **Details** next to it | Tokens per model, this session and this week |
| Look at **Context: yellow from (tokens)** and **Context: red from (tokens)** | 300000 and 500000: on from the start |
| Look at **Update the notes automatically** | On |
| Look at **Re-read the notes after compaction** | On |
| Look at **Check for a new version once a day** | On |
| Look at **Connectors: hint for unused ones** and **Connectors: unused after (sessions)** | On, and 10 |
| Switch **Connectors: hint for unused ones** off, then `/meter demo connectors` | No Claude Docs line in the band; the pane still lists it (switch the hint on again, then `/meter demo off`) |
| Set **Context: yellow from (tokens)** to 50000, then `/meter demo here 40` | `64k tokens: each message re-sends them all, so start a new session at your next task` |
| Click **Details** | Under the warning: "Every message sends the whole conversation again…" (set the yellow level back to 300000 afterwards) |
| After Claude's reply, look at the band | `cache 59m`, counting down; **Keep warm** in the pane |
| Ask Claude to write a plan of about two pages in `Plan.md` | "An HTML version of Plan.md?" with **Make it** and **No** in the band |
| Click **Make it** | `Plan.html` next to `Plan.md`, with a table of contents; `Plan.md` unchanged |
| Switch on **Search helpers (Explore) on Haiku**, ask for a big search | Reader Details: search helpers started on Haiku: 1 or more |
| The bottom of the pane | With the strip installed: "The AI Usage Meter strip's Settings decide them" |

## 5. Close session and Start session

| Do this | You should see |
|---|---|
| Ask Claude a small task, for example: create `hello.txt` | Claude does it |
| Click **Close session** (pane, or band at red) | "Closing session… step 1 of 6" up to 6, then "✓ Your notes are up to date. You can carry on here" |
| Look in the test folder | `CLAUDE.md`, `MEMORY.md` and the session notes, filled in |
| Type `/meter demo here 85`, then send a message | No yellow warning: the notes are up to date. `/meter demo here 93` still shows red; click **Close session** there: it ends with "✓ Your notes are up to date. You can carry on here"; then `/meter demo off` |
| Open a **new** session in the test folder (it has `CLAUDE.md` now). Type `/meter demo here 85`, send a small task, then wait a minute without typing | "85% to compaction: updating your notes automatically (Close session)", then the Closing session steps and "✓ Your notes are up to date…" |
| Type `/meter demo here 93`, send a small task, wait a minute | Close session runs once more by itself; after that not again at red. Then `/meter demo off` |
| In the same test folder, type `/compact`, then send a message | A message says that compaction ran and Claude reads the notes again; Claude first reads CLAUDE.md, MEMORY.md and the latest session note, then answers |
| Repeat the 85 % step, but type a new message within the minute | Close session waits: it starts a minute after Claude's next reply |
| Same in a folder without `CLAUDE.md`, `MEMORY.md` or `Session_Notes.md` | Nothing starts by itself; the **Write session notes** button stays |
| In the same session, do one more small task, then click **Close session** again | Still one note for this session, updated; its open steps kept word for word |
| Open a new session there; click **Start session** before typing | "Preparing session…", then "✓ Everything is ready to start this session" |
| In the desktop app: open a new session and type `/meter start` as the first message | "Preparing session…", then "✓ Everything is ready to start this session"; Claude did nothing else first |
| Read Claude's first answer | It continues from the hand-over of Close session |

## 6. Safety

| Do this | You should see |
|---|---|
| Click **Close session**, then press Esc to stop Claude | Orange: "Close session stopped at step … of 6", never green |
| Click **Close session** twice quickly | A message that one is already running |
| Type `/meter close-session` | The same as the button |

## 7. Terminal (optional)

Run the same steps in a terminal session (`claude` in the test folder). The bars are lines there.
With `/tui fullscreen` and a window at least 110 columns wide, `/meter` opens the pane beside the conversation.

## For developers

In this folder: `claude plugin validate .` checks the plugin the way Claude Code loads it, and
`claude plugin test .` runs the automated tests (`tests/meter.test.tsx`) on the terminal and desktop surfaces.
