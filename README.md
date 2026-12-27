# VERBA: Voice Enabled Realtime Browser Assistant

VERBA is a Chrome extension that lets people use websites by voice. It is made for older people and anyone who finds a mouse and keyboard hard. It opens websites, reads pages aloud, clicks, and fills forms one question at a time. It reads important things back and asks before it sends anything.

**This is the main repository.** It holds the complete, tested version (0.11) and the full history of the project from its first commit in September 2026.

## Run it
You need Chrome 139 or newer. There is nothing to build or install.
1. Get the code: `git clone https://github.com/Abhin611/verba-extension.git`, or press Code, then Download ZIP, and unzip it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Press "Load unpacked" and choose the `extension` folder. The VERBA window opens.
4. Press "Set up offline speech" once and allow the microphone.
5. Press "My saved details", choose a passphrase and add made-up test data.
6. Press "Start listening" once. After offline speech is set up, VERBA listens by itself when it opens. You can also type commands.

To open VERBA with the computer, add Chrome to the system's startup apps. Alt+Shift+V reopens the window.

## What it can do
- **Move around by voice:** find websites, search, switch tabs, scroll, click by name or number, control videos.
- **Read:** summaries of pages and PDFs, headings, one section, or everything.
- **Fill forms:** one question at a time, or from saved details. Dates, times, calendars, tick boxes, lists, and forms with several steps. Filled boxes get a green line, and "undo" puts back the last one.
- **One-time codes (OTPs):** say the digits, or say "get the code from Gmail". VERBA reads the code back and enters it only after a yes.
- **Stay safe:** saved details are encrypted on the computer. UPI PINs and CVVs are never taken by voice, and paying needs "confirm payment".

## What is in this repository
| Folder | What it is |
|---|---|
| `extension` | The extension. This is the folder to load in Chrome |
| `tests` | Automatic tests and practice pages |
| `docs` | The project roadmap and the next steps for each member |
| `october-version` | The earlier version, kept complete and working for reference. It is a separate extension with its own build: `npm install`, `npm run build`, then load its `dist` folder |

`CODE_GUIDE.md` explains each code file. `TESTS.md` is the test script to follow by hand.

## Test it
```
npm test
```
runs the unit tests and needs only Node. The browser tests need Python and Playwright, once:
```
pip install playwright
playwright install chromium
```
Then `python tests/p3.py` checks form filling, and `python tests/e2e.py` checks the whole extension. To use an installed browser instead, set `VERBA_BROWSER` to its full path.

For practice pages at http://localhost:8000, run `npm run pages`. **Use made-up data only** until the security has been reviewed.

## Work on it
1. Press Fork on this repository, then clone your fork.
2. Make a branch for each change: `git switch -c my-change`.
3. Run `npm test` before you commit. For changes to page scanning or forms, run `python tests/p3.py` too.
4. Push the branch and open a pull request to this repository's `main`.

To bring your fork up to date, press "Sync fork" on its GitHub page.

## Team
| Member | Part |
|---|---|
| Gagandeep M | Voice, the VERBA window and the encrypted saved details |
| Gouri Nandana J | Understanding commands and matching |
| Abhin | Page scanning, field matching and form filling |

The December rewrite that this version is built on was committed by Gouri. The project began in [Gagan004tech/verba-extension](https://github.com/Gagan004tech/verba-extension).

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
| undo | Puts back the last box VERBA changed; say it again to go further back |
| tick I agree / untick newsletter | Tick boxes |
| go to the email box / clear the city box / reset the form / submit the form | More form control. Sending and emptying ask first |
| find fees on this page / read the fees section | Finds or reads one part of a page |
| upload my photo | Takes you to the file box. You choose the file yourself |
| print this page / bookmark this page / reset zoom | Page control |
| lock / stop / repeat / help | Control |

## Privacy
- Commands are matched by rules in `understanding/rules.js`. Only if they miss, Chrome's built-in model (when installed) suggests a command. It runs on this computer and cannot confirm anything. It also summarises pages and PDFs and answers small talk; it is never given saved details.
- Speech is recognised on the computer. The "online speech" box is for demos only and sends audio to Google.
- Saved details are AES-256-GCM encrypted with a key made from your passphrase. They reach only the page you approve.
- Web searches go to DuckDuckGo. Queries with long numbers are blocked.
- Looking for a page may load up to eight links of the current site, without your cookies.
- The website you fill in can read what is typed into it.

## Not done yet
- Matching by meaning (the semantic matcher in `october-version`) is not in this version. It uses word overlap, synonyms and, where installed, Chrome's built-in model.
- Device unlock (PIN, face or fingerprint) has only been tested with a simulated reader. Entering saved details and creating passphrases still need the keyboard.
- Spoken unlock (off unless switched on) opens name and address only. Anyone who hears the phrase can use it, and a copy of the browser data could be attacked by guessing it.
- Speaking over VERBA can be missed, because it filters out its own voice by comparing words. Headphones help.
- A password said aloud can be overheard or misheard. "log me in" with a saved log in is safer.
- DigiLocker is not connected.
- PDF forms and CAPTCHAs. Files must be chosen by hand. UPI PINs, passwords in forms and CVVs are typed by hand.
- A one-time code (OTP) can be spoken, or read from an open Gmail or Google Messages tab when asked. Reading has only been tested on a copy of the Gmail page, not a real inbox. A code said aloud can be overheard.
- VERBA works in the browser only. It cannot control phone apps such as Google Pay, or read phone notifications.
- Frames from another site are not filled. Numbered labels cover the main page only.
- Pages drawn as images or canvas, and menus built only when pressed, may be missed.
- Real speech, DuckDuckGo results, YouTube and real government or bank sites have not been tested.
