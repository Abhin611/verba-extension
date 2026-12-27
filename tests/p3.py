"""Page filling checks (P3). Each group runs in its own browser, side by side, so the whole file takes well under a minute.
Set VERBA_BROWSER to a browser's path to use that instead of Playwright's Chromium."""
import asyncio, functools, http.server, os, pathlib, sys, tempfile, threading
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent
EXT = str(ROOT.parent / "extension")
BROWSER = os.environ.get("VERBA_BROWSER")
results = []

def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + ("" if ok or not detail else f"   got: {detail}"), flush=True)

def serve():
    class Pages(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Pages, directory=str(ROOT / "pages")))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server.server_address[1]

class Verba:
    """One browser with VERBA loaded, driven by typed commands."""
    async def open(self, p, url):
        where = {"executable_path": BROWSER} if BROWSER else {"channel": "chromium"}
        self.ctx = await p.chromium.launch_persistent_context(tempfile.mkdtemp(), headless=True,
            args=[f"--disable-extensions-except={EXT}", f"--load-extension={EXT}"], **where)
        sw = self.ctx.service_workers[0] if self.ctx.service_workers else await self.ctx.wait_for_event("serviceworker")
        await asyncio.sleep(1.5)
        self.window = next((x for x in self.ctx.pages if x.url.endswith("ui/listener.html")), None)
        if not self.window:
            self.window = await self.ctx.new_page()
            await self.window.goto(sw.url.rsplit("/", 1)[0] + "/ui/listener.html")
        self.web = await self.ctx.new_page()
        await self.web.goto(url)
        return self
    async def say(self, words, expect, timeout=8000):
        await self.window.evaluate("document.getElementById('log').replaceChildren()")
        await self.web.bring_to_front()
        await self.window.evaluate("c => { document.getElementById('text').value = c; document.getElementById('typed').requestSubmit(); }", words)
        try:
            await self.window.wait_for_function("e => [...document.querySelectorAll('#log li.verba')].some(l => l.textContent.includes(e))", arg=expect, timeout=timeout)
        except Exception: pass
        got = " | ".join(await self.window.locator("#log li.verba").all_inner_texts())
        check(f"{words!r} -> {expect!r}", expect in got, got or "(no reply)")
        return got

async def typing(v):
    value = lambda s: v.web.input_value(s)
    await v.say("type 26 September 2005 into birth date", "Typed into Birth date")
    check("spoken date reaches a date box", await value("#d") == "2005-09-26", await value("#d"))
    await v.say("type twenty into age", "Typed into Age")
    check("number word reaches a number box", await value("#g") == "20", await value("#g"))
    await v.say("type old into age", "did not accept")
    await v.say("type Kerala into state", "Typed into State.")
    check("drop-down entry chosen", await value("#s") == "KL")
    await v.say("type Bihar into state", "not one of the choices")
    check("drop-down left as it was", await value("#s") == "KL")
    await v.say("type hello into nickname", "did not accept")
    await v.say("type Kumily into village", "did not accept")
    await v.say("type 9876543210 into mobile", "Typed into Mobile")
    check("a site's own spacing is not a failure", await value("#m") == "98765 43210", await value("#m"))
    await v.say("type 482913 into verification code", "Enter it on")
    check("a code waits for a yes", await value("#o") == "")
    await v.say("no", "Cancelled")
    check("a code that was refused is not typed", await value("#o") == "")

async def steps(v):
    await v.say("help me fill this form", "First name")
    await v.say("Asha", "I heard Asha")
    await v.say("yes", "What is your Village")
    await v.say("Kumily", "I heard Kumily")
    await v.say("yes", "That was the last question")
    await v.say("click next step", "What is your City")
    await v.say("Pune", "I heard Pune")
    await v.say("yes", "Say the code")
    check("city filled on the second step", await v.web.input_value("#c") == "Pune")
    await v.say("next", "That was the last question")
    await v.say("click help", "Opening Help")
    got = await v.say("lock", "locked")
    check("a press that adds no boxes asks nothing", "What is your" not in got, got)

async def styled(v):
    got = await v.say("what does this form ask", "PF Member")
    check("example text is not used as a name", "name@example.com" not in got and "Email" in got, got)
    check("a truly hidden button is left out", "Secret option" not in got, got)
    await v.say("help me fill this form", "Status")
    await v.say("pensioner", "Email")
    check("radio drawn by the site is chosen", await v.web.is_checked("#r2"))

async def saved(v):
    options = await v.ctx.new_page()
    await options.goto(v.window.url.split("/ui/")[0] + "/ui/options/options.html")
    for box in ("#pass", "#pass2"): await options.fill(box, "made up phrase")
    await options.click("#gatebtn")
    for key, value in {"fullName": "Asha Rao", "dob": "05/09/1951", "state": "Kerala"}.items(): await options.fill(f"#p_{key}", value)
    await options.click("#personal button"); await options.wait_for_selector("text=Your details are saved."); await options.close()
    await v.say("type 5 September 1951 into date of birth", "did not accept")
    await v.say("fill my personal details", "locked")
    await v.window.fill("#pass", "made up phrase"); await v.window.click("#unlock button >> nth=0")
    await v.window.wait_for_selector("text=has not been used on")
    got = await v.say("approve this site", "Filled 2 of 3")
    check("the box that was not filled is named", "could not fill Date of birth" in got, got)
    check("own name filled", await v.web.input_value("#n") == "Asha Rao")
    check("father's name left alone", await v.web.input_value("#f") == "")
    check("entry chosen from the site's own list", await v.web.inner_text("#chosen") == "Kerala")

async def pay(v):
    """A payment from the first question to the last, by voice."""
    web = v.web
    await v.say("help me fill this form", "Pay to")
    await v.say("Ravi", "I heard Ravi"); await v.say("yes", "Amount")
    await v.say("five hundred", "I heard 500"); await v.say("yes", "Pay from")
    await v.say("UPI", "That was the last question")
    await v.say("click continue", "Say the code")
    got = await v.say("four eight two nine one three", "confirm payment")
    check("the amount is read from the page", "₹500" in got, got)
    log = await v.window.inner_text("#log")
    check("the code is never written on screen", "482913" not in log.replace(" ", "") and "four eight" not in log, log)
    digits = "[...document.querySelectorAll('.d')].map(x => x.value).join('')"
    check("nothing is typed yet", await web.evaluate(digits) == "")
    await v.say("yes", "confirm payment")
    check("a plain yes is not enough for money", await web.evaluate(digits) == "")
    await v.say("confirm payment", "UPI PIN is a secret")
    check("each digit is in its own box", await web.evaluate(digits) == "482913", await web.evaluate(digits))
    await v.say("one two three four", "will not take")
    check("UPI PIN never typed", await web.input_value("#pin") == "")
    await v.say("next", "That was the last question")
    await v.say("click pay now", "confirm payment")
    check("not paid without the last confirmation", await web.inner_text("#done") == "")
    await v.say("confirm payment", "Pressed Pay now")
    check("the payment goes through", await web.inner_text("#done") == "Paid with 482913", await web.inner_text("#done"))

async def otp(v):
    await v.say("type 123 into card CVV", "cannot find")
    await v.say("get the code from Gmail", "Open Gmail")
    page = (ROOT / "pages" / "gmail.html").read_text(encoding="utf-8")
    await v.ctx.route("https://mail.google.com/**", lambda r: r.fulfill(body=page, content_type="text/html"))
    mail = await v.ctx.new_page(); await mail.goto("https://mail.google.com/mail/u/0/")
    got = await v.say("get the code from Gmail", "Say yes or no")
    check("newest code, its sender and a warning", "Example Bank" in got and "does not mention" in got, got)
    check("the code itself is not written on screen", "482913" not in got.replace(" ", ""), got)
    await v.say("yes", "Entered the code")
    check("the code from the email is in the box", await v.web.input_value("#o") == "482913", await v.web.input_value("#o"))
    check("the card box is untouched", await v.web.input_value("#c") == "")
    await v.web.fill("#o", "")
    await v.say("enter the code", "Say the code")
    await v.say("hello", "digits")
    await v.say("double four two nine one one", "Say yes or no")
    await v.say("yes", "Entered the code")
    check("double four is two digits", await v.web.input_value("#o") == "442911", await v.web.input_value("#o"))
    await v.web.fill("#o", "")
    await v.window.evaluate("document.getElementById('online').checked = true")
    await v.say("the code is 482913", "Turn off online speech")
    check("no code while speech is online", await v.web.input_value("#o") == "")

async def dates(v):
    value = lambda s: v.web.input_value(s)
    await v.say("type 5 September 1951 into joined on", "Typed into Joined on")
    check("a date in the site's own style", await value("#joinInput") == "05 Sep 1951", await value("#joinInput"))
    check("the calendar is closed again", not await v.web.is_visible("#joincal"))
    await v.say("type 6 September 1951 into joined on", "Typed into Joined on")
    await v.say("type 5 September 1951 into date of birth", "Typed into Date of birth", 15000)
    check("calendar with month and year lists", await value("#ro") == "05/09/1951", await value("#ro"))
    await v.say("type 14 February 2027 into travel date", "Typed into Travel date", 15000)
    check("calendar with arrows", await value("#tr") == "14/02/2027", await value("#tr"))
    await v.say("type 5 September 2026 into start date", "Typed into Start date")
    check("month first where the box asks for it", await value("#us") == "09/05/2026", await value("#us"))
    await v.say("type half past three pm into appointment", "Typed into Appointment")
    check("time box", await value("#tm") == "15:30", await value("#tm"))
    await v.say("type 3 30 into appointment", "morning or")
    await v.say("click female", "Female")
    check("button drawn by the site is pressed by name", await v.web.is_checked("#g2"))
    await v.say("click contact us", "Opening Contact Us")
    check("menu link without an address opens", await v.web.inner_text("#said") == "menu open")

async def split(v):
    await v.say("the code is 482913", "Say yes or no")
    await v.say("yes", "Entered the code")
    row = lambda i: v.web.evaluate(f"[...document.querySelectorAll('#{i} input')].map(x => x.value).join('')")
    check("one-digit boxes without a set length", await row("a") == "482913", await row("a"))
    check("other small boxes are left alone", await row("b") == "")
    got = await v.say("what does this form ask", "Town")
    check("page styling is never read as a name", "color" not in got, got)

async def moves(v):
    await v.say("help me fill this form", "First name")
    await v.say("Asha", "I heard Asha"); await v.say("yes", "That was the last question")
    await v.say("click next step", "Shall I go on")
    await v.say("yes", "What is your Village")

async def extras(v):
    """Commands the October version had, brought into this one."""
    web = v.web
    outline = lambda i: web.evaluate(f"document.querySelector('{i}').style.outlineColor")
    await v.say("type Asha into full name", "Typed into Full name")
    check("a filled box gets a green line", await outline("#n") == "rgb(22, 163, 74)", await outline("#n"))
    await v.say("type Pune into city", "Typed into City")
    await v.say("undo", "Undid City")
    check("undo puts back what was there", await web.input_value("#c") == "Kochi", await web.input_value("#c"))
    check("undo removes the green line", await outline("#c") == "", await outline("#c"))
    await v.say("undo that", "Undid Full name")
    check("undo again goes one further back", await web.input_value("#n") == "")
    await v.say("undo", "nothing to undo")
    await v.say("type Asha into full name", "Typed into Full name")
    await web.locator("#n").press("End"); await web.locator("#n").press("a")
    check("the line goes when the person types", await outline("#n") == "", await outline("#n"))
    await v.say("tick I agree to the terms", "Ticked I agree")
    check("box ticked by name", await web.is_checked("#t"))
    await v.say("undo", "Undid I agree")
    check("a tick can be undone", not await web.is_checked("#t"))
    await v.say("uncheck the newsletter box", "Unticked Send me the newsletter")
    check("box unticked by name", not await web.is_checked("#w"))
    await v.window.click("#stop") # unclear words are ignored while VERBA is still talking
    await v.say("check the weather", "did not understand")
    await v.say("clear the city field", "Cleared City")
    check("box cleared", await web.input_value("#c") == "")
    await v.say("undo", "Undid City")
    check("clearing can be undone", await web.input_value("#c") == "Kochi")
    await v.say("go to the city field", "You are at City")
    check("the box has the cursor", await web.evaluate("document.activeElement.id") == "c")
    await v.say("find nine in the morning on this page", "open from nine in the morning")
    await v.say("find elephants on this page", "do not see")
    got = await v.say("read the fees section", "one hundred rupees")
    check("a section ends at the next heading of its kind", "above sixty" in got and "nine in" not in got, got)
    await v.say("upload my photo", "choose the file")
    await v.say("bookmark this page", "Bookmarked")
    await v.say("print this page", "print window")
    await asyncio.sleep(0.8) # printing starts after the answer
    check("the page is printed", await web.title() == "printing", await web.title())
    await v.say("reset zoom", "normal size")
    await v.say("submit the form", "may send or change")
    check("not sent without a yes", await web.inner_text("#done") == "")
    await v.say("yes", "Pressed Apply for card")
    check("sent after a yes", await web.inner_text("#done") == "sent")
    await v.say("reset the form", "Say yes or no")
    check("not emptied without a yes", await web.input_value("#n") != "")
    await v.say("yes", "back to how it started")
    check("form emptied", await web.input_value("#n") == "" and await web.input_value("#c") == "Kochi")

GROUPS = [(pay, "pay.html"), (otp, "otp.html"), (dates, "dates.html"), (moves, "moves.html"), (split, "split.html"), (saved, "saved.html"), (typing, "types.html"), (steps, "steps.html"), (styled, "styled.html"), (extras, "extras.html")]

async def main():
    chosen = [g for g in GROUPS if not sys.argv[1:] or g[0].__name__ in sys.argv[1:]]
    port = serve()
    async with async_playwright() as p:
        room = asyncio.Semaphore(4) # browsers at a time
        async def run(group, page):
            async with room:
                v = await Verba().open(p, f"http://127.0.0.1:{port}/{page}")
                try: await group(v)
                finally: await v.ctx.close()
        await asyncio.gather(*(run(*g) for g in chosen))
    print(f"\n{sum(results)} of {len(results)} checks passed")
    raise SystemExit(0 if all(results) else 1)

if __name__ == "__main__":
    asyncio.run(main())
