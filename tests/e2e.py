"""Loads the extension in Chromium and drives it with typed commands against local test pages."""
import asyncio, functools, http.server, os, pathlib, tempfile, threading, time
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent
EXT = str(ROOT.parent / "extension")
PORT = 8765
BROWSER = os.environ.get("VERBA_BROWSER")  # an installed browser to use instead of Playwright's Chromium

def serve():
    class Pages(http.server.SimpleHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/slow":  # a frame that never finishes loading
                time.sleep(60)
                return
            super().do_GET()
        def log_message(self, *a): pass
    handler = functools.partial(Pages, directory=str(ROOT / "pages"))
    threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler).serve_forever, daemon=True).start()

async def main():
    serve()
    async with async_playwright() as p:
        ctx = await p.chromium.launch_persistent_context(
            tempfile.mkdtemp(), headless=True, **({"executable_path": BROWSER} if BROWSER else {"channel": "chromium"}),
            args=[f"--disable-extensions-except={EXT}", f"--load-extension={EXT}"])
        sw = ctx.service_workers[0] if ctx.service_workers else await ctx.wait_for_event("serviceworker")
        base = sw.url.rsplit("/", 1)[0]
        await asyncio.sleep(1.5)
        va = next((pg for pg in ctx.pages if pg.url.endswith("ui/listener.html")), None)
        print("listener opened by itself:", bool(va))
        if not va:
            va = await ctx.new_page(); await va.goto(base + "/ui/listener.html")

        opts = await ctx.new_page()
        await opts.goto(base + "/ui/options/options.html")
        await opts.fill("#pass", "test passphrase"); await opts.fill("#pass2", "test passphrasf"); await opts.click("#gatebtn")
        await opts.wait_for_selector("text=not the same"); check("mistyped new passphrase is refused", True)
        await opts.fill("#pass2", "test passphrase"); await opts.click("#gatebtn")
        await opts.fill("#p_fullName", "Asha Rao")
        await opts.fill("#p_dob", "05/09/1951")
        await opts.fill("#p_aadhaar", "999988887777")
        await opts.fill("#bname", "half typed bank")
        check("personal input kept while typing a bank", await opts.input_value("#p_fullName") == "Asha Rao")
        await opts.click("#personal button"); await opts.wait_for_selector("text=Your details are saved.")
        check("saving me keeps the half-typed bank", await opts.input_value("#bname") == "half typed bank")
        await opts.wait_for_selector("#msg", state="hidden", timeout=8000)
        check("saved message goes away", True)
        for name, acc in [("HDFC", "50100123456789"), ("SBI", "30200000011111")]:
            await opts.fill("#bname", name)
            for k, v in {"holder": "Asha Rao", "account": acc, "ifsc": "HDFC0000123"}.items():
                await opts.fill(f"#b_{k}", v)
            await opts.click("#bank button >> nth=0"); await opts.wait_for_selector(f"text={name} saved.")
        check("two bank accounts listed", await opts.locator("#banks li").count() == 2)
        await opts.fill("#lsite", "127.0.0.1"); await opts.fill("#lemail", "asha@example.com"); await opts.fill("#luser", "asha_r"); await opts.fill("#lpass", "s3cret-word")
        await opts.click("#login button >> nth=0"); await opts.wait_for_selector("text=Log in for 127.0.0.1 saved.")
        await opts.fill("#lsite", "127.0.0.1"); await opts.fill("#lemail", "second@example.com"); await opts.fill("#lpass", "other-word")
        await opts.click("#login button >> nth=0")
        await opts.wait_for_selector("#logins li >> nth=1")
        check("two accounts kept for one website", await opts.locator("#logins li").count() == 2)
        # A simulated fingerprint reader tests unlocking without typing.
        cdp = await ctx.new_cdp_session(opts)
        await cdp.send("WebAuthn.enable")
        await cdp.send("WebAuthn.addVirtualAuthenticator", {"options": {"protocol": "ctap2", "ctap2Version": "ctap2_1", "transport": "internal",
            "hasResidentKey": True, "hasUserVerification": True, "isUserVerified": True, "automaticPresenceSimulation": True, "hasPrf": True}})
        await opts.click("#addkey")
        await opts.wait_for_selector("text=unlock is on", timeout=15000)
        check("face or fingerprint unlock turned on", True)
        await opts.reload(); await opts.click("#gatekey")
        await opts.wait_for_selector("#main", state="visible", timeout=15000)
        check("vault opens without the passphrase", await opts.locator("#banks li").count() == 2)
        await opts.click("#dropkey"); await opts.wait_for_selector("text=You type your passphrase")
        stored = await opts.evaluate("chrome.storage.local.get()")
        check("nothing private stored in plain text", not any(x in str(stored) for x in ["50100123456789", "999988887777", "s3cret-word"]))
        await opts.fill("#vphrase", "green mango river five"); await opts.fill("#vphrase2", "green mango river five"); await opts.click("#voiceform button >> nth=0")
        await opts.wait_for_selector("text=Spoken unlock is on.")
        check("spoken unlock turned on", True)
        await opts.close()

        web = await ctx.new_page()
        await web.goto(f"http://127.0.0.1:{PORT}/index.html")

        async def say(cmd, expect, timeout=15000):
            await va.evaluate("document.getElementById('stop').click()")  # VERBA ignores unclear words while it is talking
            await va.evaluate("document.getElementById('log').replaceChildren()"); before = 0
            await web.bring_to_front()
            await va.evaluate("""c => { const i = document.getElementById('text'); i.value = c;
                document.getElementById('typed').requestSubmit(); }""", cmd)
            if expect is None:
                await asyncio.sleep(1.2); return ""
            try:
                await va.wait_for_function(
                    "([n, e]) => [...document.querySelectorAll('#log li.verba')].slice(n).some(l => l.textContent.includes(e))",
                    arg=[before, expect], timeout=timeout)
            except Exception:
                pass
            got = " | ".join((await va.locator("#log li.verba").all_inner_texts())[before:])
            check(f"{cmd!r} -> {expect!r}", expect in got, got)
            return got

        await say("what is on this page", "Citizen Services")
        await say("take me to the page that does tax filing", "File your income tax return")
        await say("one", "Opening")
        await web.wait_for_url("**/tax.html")
        check("landed on tax page", web.url.endswith("tax.html"))
        await say("go back", "Going back"); await web.wait_for_url("**/index.html")
        await say("click Apply for a passport", "Opening"); await web.wait_for_url("**/form.html")
        await say("type Pune into city", "Typed")
        check("city typed", await web.input_value("#city") == "Pune")
        await say("show numbers", "numbered")
        check("number labels shown", await web.locator(".verba-badge").count() > 0)
        await say("hide numbers", "hidden")

        await say("fill using account details of HDFC", "locked")
        await va.fill("#pass", "test passphrase"); await va.click("#unlock button >> nth=0")
        await va.wait_for_selector("text=has not been used on", timeout=15000)
        check("asks before filling an unapproved site", await web.input_value("#acc") == "")
        await say("yes", "Not confirmed")
        check("plain yes does not approve a new site", await web.input_value("#acc") == "")
        await say("fill using account details of HDFC", "has not been used on")
        got = await say("approve this site", "Filled")
        check("account filled", await web.input_value("#acc") == "50100123456789")
        check("IFSC filled", await web.input_value("#ifsc") == "HDFC0000123")
        check("OTP left empty", await web.input_value("#otp") == "")
        check("full account number never in the log", "50100123456789" not in await va.inner_text("#log"))
        await say("click submit application", "may send or change")
        check("not submitted before yes", await web.inner_text("#done") == "")
        await say("no", "Cancelled")
        await say("click submit application", "may send or change")
        await say("yes", "Pressed")
        check("submitted after yes", await web.inner_text("#done") == "Submitted")
        await say("lock", "locked")
        await web.goto(f"http://127.0.0.1:{PORT}/messy.html")
        await say("click Show offers", "Opening")
        check("button inside shadow DOM clicked", await web.inner_text("#out") == "shadow")
        await say("click Track my application", "Opening")
        check("clickable div clicked", await web.inner_text("#out") == "div")
        await say("take me to the page for water bill payment", "Water bill payment")
        await say("cancel", "Cancelled")
        await say("take me to the page to renew driving licence", "Renew driving licence", 30000)
        await say("cancel", "Cancelled")

        frame = next(f for f in web.frames if f.url.endswith("frame.html") and "127.0.0.1" in f.url)
        other = next(f for f in web.frames if "localhost" in f.url)
        await say("help me fill this form", "questions")
        await say("Asha Rao", "I heard Asha Rao")
        check("nothing typed before yes", await web.input_value("#n") == "")
        await say("yes", "Mobile", 8000)
        check("unlabelled field filled after yes", await web.input_value("#n") == "Asha Rao")
        await say("nine eight seven six five four three two one zero", "I heard 9 8 7")
        await say("yes", "State")
        check("spoken digits typed as numbers", await web.input_value("#m") == "9876543210")
        await say("Kerala", "Gender")
        check("dropdown chosen by voice", await web.input_value("#st") == "Kerala")
        await say("female", "agree")
        check("radio chosen by voice", await web.is_checked("#f"))
        await say("yes", "Say the code")
        check("checkbox ticked", await web.is_checked("#ag"))
        await say("123456", "Enter it on")
        check("a code is not typed without a yes", await web.input_value("#otp") == "")
        await say("next", "Nickname")
        await say("Ash", "I heard Ash")
        await say("yes", "last question")
        check("field inside a same-site frame filled", await frame.input_value("#nick") == "Ash")
        check("frame from another site left alone", await other.input_value("#nick") == "")

        fake = "".join(f'<div class="result"><a class="result__a" href="http://127.0.0.1:{PORT}/{p}">{n}</a></div>'
                       for n, p in [("Green Library", "tax.html"), ("Green Library fans", "contact.html")])
        searches = []
        async def fake_search(route):
            searches.append(route.request.url)
            await route.fulfill(content_type="text/html", body=fake)
        await ctx.route("https://html.duckduckgo.com/**", fake_search)
        await say("take me to website green library", "Say a number")
        await say("one", "Opening")
        await web.wait_for_url("**/tax.html")
        await say("take me to website green library", "chose before")
        check("second visit needs no search", len(searches) == 1)

        await web.wait_for_url("**/tax.html"); await asyncio.sleep(1.5)
        await web.goto(f"http://127.0.0.1:{PORT}/pins.html")
        got = await say("tell me the summary of this page", "You can choose")
        check("summary names what is on screen", "Explore" in got and "search box" in got, got)
        check("hidden sign-up text left out", "birth" not in got.lower(), got)
        await say("No this is not what I meant what I meant is search for oranges", "Searching this site")
        check("searched on the page itself", await web.inner_text("#out") == "searched oranges")
        await say("find the search bar", "search box")
        await say("click I already have an account", "Opening")
        await say("enter email as Google gmail.com and password as gogo123456789", "Entered")
        check("email entered", await web.input_value("#email") == "google@gmail.com")
        check("password entered", await web.input_value("#pw") == "gogo123456789")
        check("password not shown in the transcript", "gogo123456789" not in await va.inner_text("#log"))
        await say("log me in", "locked")
        await va.fill("#pass", "test passphrase"); await va.click("#unlock button >> nth=0")
        await va.wait_for_selector("text=Which account?")
        await say("one", "Fill your email and password")
        await say("yes", "Filled")
        check("saved log in filled", await web.input_value("#pw") == "s3cret-word" and await web.input_value("#email") == "asha@example.com")

        await web.goto(f"http://127.0.0.1:{PORT}/videos.html")
        got = await say("play the second video", "Playing")
        check("real video title read out", "Spanish guitar classics" in got and "Now playing" not in got, got)
        await asyncio.sleep(1.5)
        # External sites are unreachable here, so only the address VERBA asks for is checked.
        asked = []
        ctx.on("request", lambda r: asked.append(r.url))
        await web.goto(f"http://127.0.0.1:{PORT}/pins.html")
        await say("Pinterest go and search for oranges", "Searching pinterest")
        check("Pinterest search, not a web search", any("pinterest.com/search/pins/?q=oranges" in u for u in asked)
              and not any("duckduckgo" in u for u in asked), asked)
        await va.bring_to_front()
        await say("stop listening", "off") if await va.is_checked("#online") else await say("stop listening", "Resting")
        await say("start listening", "I am listening")
        await web.goto(f"http://127.0.0.1:{PORT}/popup.html")
        await say("close the popup", "Closed the pop-up")
        check("pop-up closed without accepting", not await web.locator("#box").is_visible() and await web.inner_text("#out") == "")
        await say("scroll down", None)
        check("panel inside the page scrolls", await web.evaluate("document.getElementById('panel').scrollTop") > 0)
        await say("Explore", "Opening Explore")
        check("saying a button's name presses it", await web.inner_text("#out") == "explored")
        await web.goto(f"http://127.0.0.1:{PORT}/voice.html")
        await say("lock", "locked")
        await say("fill my personal details", "spoken passphrase")
        await say("purple banana ocean seven", "did not match")
        await say("Green mango River 5", "approve this site")
        check("spoken passphrase not shown", "mango" not in (await va.inner_text("#log")).lower())
        await say("approve this site", "Only name and address")
        check("name filled after spoken unlock", await web.input_value("#name") == "Asha Rao")
        check("Aadhaar not filled after spoken unlock", await web.input_value("#aadhaar") == "")
        await say("fill using account details of HDFC", "type your passphrase")
        await say("stop", "Still locked")
        await say("fill my personal details", "spoken passphrase")
        for n in range(3):
            await say("wrong words said here", "blocked" if n == 2 else "did not match")
        await say("stop", "Still locked")
        await say("fill my personal details", "type your passphrase")
        await va.fill("#pass", "test passphrase"); await va.click("#unlock button >> nth=0")
        await va.wait_for_selector("text=has not been used on", timeout=15000)
        check("spoken approval was not remembered", True)
        check("typed passphrase still works after blocking", True)
        await say("no", "Cancelled")

        site = f"http://127.0.0.1:{PORT}/"
        await web.goto(site + "stuck.html", wait_until="domcontentloaded")
        await say("what is on this page", "library", 20000)
        await say("show numbers", "numbered", 20000)

        await web.goto(site + "video.html")
        frame = next(f for f in web.frames if f.url.endswith("player.html"))
        await say("mute", None)
        check("video inside a frame is controlled", await frame.evaluate("document.querySelector('video').muted"))
        await say("full screen", None)
        check("video stretched over the window", "fixed" in await frame.evaluate("document.querySelector('video').style.cssText"))
        await say("exit full screen", None)
        check("video restored", "fixed" not in await frame.evaluate("document.querySelector('video').style.cssText"))
        await say("skip ad", "Skipped")

        await web.goto(site + "list.html")
        await say("take me to the page for old age pension", "Old age pension")
        check("options stay on screen", await va.locator("#choices li").count() >= 1)
        await say("cancel", "Cancelled")
        check("options cleared after cancel", await va.locator("#choices li").count() == 0)
        await say("click page 2", "Opening 2"); await web.wait_for_url("**/index.html")

        await web.goto(site + "list.html")
        await say("click Tax Payer Charter", "Opening")
        await asyncio.sleep(1.5)
        await say("what is on this page", "This is a document", 25000)
        await say("read the instructions", "submit the life certificate")

        await web.goto(site + "index.html")
        await say("close", "I pressed Escape")
        await say("nice memory", "Thank you")
        await va.evaluate("() => { Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); dispatchEvent(new Event('offline')); }")
        check("offline banner shown", await va.locator("#offline").is_visible())
        await say("take me to the passport website", "no internet")
        await va.evaluate("() => { Object.defineProperty(navigator, 'onLine', { get: () => true, configurable: true }); dispatchEvent(new Event('online')); }")

        many = "".join(f'<div class="result"><a class="result__a" href="http://127.0.0.1:{PORT}/tax.html?{n}">Result {n}</a></div>' for n in range(1, 8))
        fake = many
        await say("search the web for gardening", "more options")
        check("three options at a time", await va.locator("#choices li").count() == 3)
        await say("more options", "Result 4")
        await say("previous options", "Result 1")
        await say("none of these", "Result 4")
        await say("next", "Result 7")
        await say("more options", "no more options")
        await say("one", "Opening")
        await web.wait_for_url("**/tax.html?7")

        await web.goto(site + "index.html")
        other_tab = await ctx.new_page(); await other_tab.goto(site + "tax.html")
        await say("close citizen services", "Say yes or no")
        await say("yes", "Closed")
        check("the named website was closed", web.is_closed() and not other_tab.is_closed())
        web = other_tab
        # A stand-in for Chrome's model, which this test browser does not have.
        await va.evaluate("""() => { const answers = { 'i am finished reading, take me down a little': 'scroll down', 'what have they written here': 'what is on this page', 'sure whatever do it': 'yes' };
          const session = { clone: async () => session, destroy() {}, prompt: async s => JSON.stringify({ command: answers[s] || 'none' }) };
          self.LanguageModel = { availability: async () => 'available', create: async () => session }; }""")
        await say("what have they written here", "You are on")
        await say("sure whatever do it", "did not understand")
        await web.goto(site + "drop.html")
        await say("click Time, now Any time", "drop-down")
        await say("um open option two", "Chose Past week")
        check("drop-down entry chosen", await web.input_value("#d") == "Past week")
        await say("help me fill this form", "already filled")
        await say("city", "What is your City")
        await say("Pune", "I heard Pune")
        await say("if I heard saying yes we are safe yes", "What is your")
        await say("go to last name", "Last name")
        await say("stop", "Stopped filling")
        check("city filled through a noisy yes", await web.input_value("#city") == "Pune")

        fake = many
        await say("search the web for cooking", "more options")
        await say("something slower indeed", "still waiting")
        await say("scroll the chat up", None)
        await say("scroll down", None)
        check("list kept after other commands", await va.locator("#choices li").count() == 3)
        await say("speaking slower option one", "Opening")
        await web.wait_for_url("**/tax.html?1")

        first = await ctx.new_page(); await first.goto(site + "water.html")
        await say("switch to tab two", "Tab 2")
        await say("next tab", "Tab ")
        await first.close()
        web = next(p for p in ctx.pages if "tax.html" in p.url)

        await web.goto(site + "covered.html")
        await say("click Show details", "covering that")
        check("covered button not pressed", await web.inner_text("#out") == "")
        await web.evaluate("document.getElementById('wall').remove()")
        await say("click Open inbox", "Opening Open inbox")
        check("a small badge does not count as covering", await web.inner_text("#out") == "badged")
        await ctx.close()
    print(f"\n{sum(results)} of {len(results)} checks passed")

results = []
def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok or not detail else f"   got: {detail}"))

asyncio.run(main())
