# VERBA: Voice Enabled Realtime Browser Assistant (version 0.10)

## Run it
1. Unzip. In Chrome (139 or newer) open `chrome://extensions` and turn on Developer mode.
2. Press "Load unpacked" and choose the `extension` folder. The VERBA window opens.
3. Press "Set up offline speech" once and allow the microphone.
4. Press "My saved details", choose a passphrase and add made-up test data.
5. Press "Start listening" once. After offline speech is set up, VERBA listens by itself when it opens. You can also type commands.

To open VERBA with the computer, add Chrome to the system's startup apps. Alt+Shift+V reopens the window.

## What is in this repository
| Folder | What it is |
|---|---|
| `extension`, `tests` | The current version: Gouri's December rewrite, with the P3 work on page scanning and form filling added |
| `october-version` | The earlier version from Gagandeep's `main` branch, kept complete for reference. It is a separate extension with its own build |
| `docs` | The project roadmap, updated on 28 December 2026 |

The full history of both versions is kept. The team repository is [Gagan004tech/verba-extension](https://github.com/Gagan004tech/verba-extension).

## Commands
| Say | Does |
|---|---|
| take me to the website ... | Searches, offers three, marks trusted ones, remembers your pick |
| take me to the page that does tax filing | Offers matching links on this site |
| what is on this page / read more / read headings | Reads |
| show numbers, click 3 / click Apply Now | Clicks |
| stop listening / start listening | Rest and wake, by voice |
| stop / wait, or "Verba, ..." | Interrupt while VERBA is speaking |
| Pinterest search for oranges / search for ... | Searches the site you are on |
| search the web for ... | Web search |
| the code is 4 8 2 9 1 3 / get the code from Gmail | Reads a one-time code back, then enters it after a yes |
| log me in | Fills a saved user name, email and password on that website only |
| enter email as ... and password as ... | Dictates a log in |
| what is on this page / read the instructions (on a PDF) | Reads the document |
| skip ad, mute, volume up, full screen | Video controls |
| close, close number 5, close youtube | Closes a panel or the tab |
| scroll the chat up | Scrolls the conversation |
| forget youtube | Searches afresh next time |
| close the pop-up | Closes it without accepting |
| scroll down, go back, reload, zoom in, new tab, close tab | Browser control |
| search YouTube for ..., play the first video, stop the video | Search and video |
| help me fill this form | Asks each field in turn (yes, skip, previous, stop) |
| type Pune into city / what does this form ask | Forms |
| fill my personal details / fill using account details of HDFC | Fills from the vault |
| lock / stop / repeat / help | Control |

## Privacy
- Commands are matched by rules in `understanding/rules.js`. Only if they miss, Chrome's built-in model (when installed) suggests a command. It runs on this computer and cannot confirm anything. It also summarises pages and PDFs and answers small talk; it is never given saved details.
- Speech is recognised on the computer. The "online speech" box is for demos only and sends audio to Google.
- Saved details are AES-256-GCM encrypted with a key made from your passphrase. They reach only the page you approve.
- Web searches go to DuckDuckGo. Queries with long numbers are blocked.
- Looking for a page may load up to eight links of the current site, without your cookies.
- The website you fill in can read what is typed into it.

## Not done yet
- Device unlock (PIN, face or fingerprint) has only been tested with a simulated reader. Entering saved details and creating passphrases still need the keyboard.
- Spoken unlock (off unless switched on) opens name and address only. Anyone who hears the phrase can use it, and a copy of the browser data could be attacked by guessing it.
- Speaking over VERBA can be missed, because it filters out its own voice by comparing words. Headphones help.
- A password said aloud can be overheard or misheard. "log me in" with a saved log in is safer.
- DigiLocker is not connected.
- PDF forms, file uploads, CAPTCHAs. UPI PINs, passwords in forms and CVVs are typed by hand.
- A one-time code (OTP) can be spoken, or read from an open Gmail or Google Messages tab when asked. Reading has only been tested on a copy of the Gmail page, not a real inbox. A code said aloud can be overheard.
- VERBA works in the browser only. It cannot control phone apps such as Google Pay, or read phone notifications.
- Frames from another site are not filled. Numbered labels cover the main page only.
- Pages drawn as images or canvas, and menus built only when pressed, may be missed.
- Real speech, DuckDuckGo results, YouTube and real government or bank sites have not been tested.

## Code and tests
`CODE_GUIDE.md` explains each file. `TESTS.md` is the manual test script.

`node --test tests/unit.test.mjs` and `python3 tests/e2e.py` (needs Playwright with Chromium).
`python3 tests/p3.py` checks form filling. To use an installed browser there, set `VERBA_BROWSER` to its path.
Use made-up data only until the security has been reviewed.
