import json, html, re, sys
sys.path.insert(0, "/home/claude/netlify_site/guide_src")
import steps, content

W = "/home/claude/netlify_site/guide_src/"
OUT = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/webform_guide/Build_Your_First_Web_Form.html"
E = html.escape

def chip(cls, label): return '<span class="chip %s">%s</span>' % (cls, label)

def conn(i):
    return ('<div class="conn">'
            '<div class="cc it101"><div class="cl">%s</div><p>%s</p></div>'
            '<div class="cc it102"><div class="cl">%s</div><p>%s</p></div>'
            '<div class="cc it103"><div class="cl">%s</div><p>%s</p></div></div>') % (
        chip("it101", "IT101 · Introduction to Computing"), i["c101"],
        chip("it102", "IT102 · IT Fundamentals"), i["c102"],
        chip("it103", "IT103 · Programming 1"), i["c103"])

def diff_html(n):
    rows = steps.diff_block(n)
    out = []
    for sign, line in rows:
        cls = "add" if sign == "+" else "del"
        out.append('<span class="dl %s"><i>%s</i><span class="tpl" data-raw="%s"></span></span>' % (cls, sign, E(line, quote=True)))
    return "\n".join(out)

def step_section(i):
    n = i["n"]
    d = ""
    if n >= 2:
        nrows = len(steps.diff_block(n))
        d = ('<details class="diff"><summary>What changed from Step %d? <span class="small">(%d lines)</span></summary>'
             '<pre class="difflines">%s</pre><p class="small">Green lines were added. Red lines were replaced.</p></details>') % (n - 1, nrows, diff_html(n))
    tests = ' data-tests="%s"' % i["tests"] if i["tests"] else ""
    done = "".join('<label class="done"><input type="checkbox" data-k="s%d-%d"> <span>%s</span></label>' % (n, j, x) for j, x in enumerate(i["done"]))
    cp = '<div class="cp" id="%s"></div>' % i["cp"] if i["cp"] else ""
    return """
<section id="step%d" class="step">
  <div class="kicker">Step %d of 10</div>
  <h2>%s</h2>
  <p class="lead">%s</p>
  %s
  <h3>What to do</h3>
  %s
  <div class="lab" data-src="%d" data-h="%d" data-title="Step %d code · edit and run"%s data-hint="%s"></div>
  %s
  <h3>You are done when…</h3>
  <div class="donebox">%s</div>
</section>
%s
""" % (n, n, i["title"], i["sub"], conn(i), i["body"], n, i["h"], n, tests, E(i["hint"], quote=True), d, done, cp)

STEPS_HTML = "".join(step_section(i) for i in content.INFO)

# step ids for the table of contents
TOC = [("step0", "0", "Plan on paper and make it yours")] + [("step%d" % i["n"], str(i["n"]), i["title"]) for i in content.INFO] + [
    ("step9", "9", "Test it (16 automatic tests)"), ("step10", "10", "Launch and share"), ("finish", "✓", "Finish: submit your work")]
TOC_HTML = "".join('<li><a href="#%s"><b>%s</b> %s</a></li>' % (a, n, t) for a, n, t in TOC)

MATRIX = [
 ("0 · Plan", "SDLC: requirements, flowchart, wireframe", "Who the users are, which devices, what data", "Decide the inputs, rules and outputs"),
 ("1 · Skeleton", "Application software and files", "Browser, operating system, file extensions", "HTML structure: head, body, list"),
 ("2 · Controls", "Input of Input → Process → Output", "Input devices and data types", "Form controls, labels, radio groups"),
 ("3 · Style", "User interface design", "Small screens and touch devices", "CSS selectors and the box model"),
 ("4 · Compute", "Process step, algorithm", "Text vs numbers, CPU follows instructions", "DOM, events, Number(), textContent"),
 ("5 · Validate", "Data quality, GIGO", "Input checking as basic security", "Functions returning true/false, if, trim()"),
 ("6 · Decide", "Business rules to decisions", "E-commerce and digital payments", "if/else, switch, return values"),
 ("7 · Smart", "User experience", "Event-driven computing", "input/change events, refactoring"),
 ("8 · Protect", "Ethics, Data Privacy Act", "Cybersecurity: XSS, masking", "textContent vs innerHTML, slice()"),
 ("9 · Test", "Testing levels, test cases", "Troubleshooting", "Debugging, boundary values"),
 ("10 · Launch", "Deployment and maintenance", "Networks, client-server, web hosting", "Sharing and downloading your .html"),
]
MATRIX_HTML = "".join("<tr><th>%s</th><td>%s</td><td>%s</td><td>%s</td></tr>" % m for m in MATRIX)

PAGE = r"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Build Your First Web Form · IT101 · IT102 · IT103</title>
<style>
__CSS__
</style>
</head>
<body>
<header>
  <div class="header-inner">
    <div class="eyebrow">IT101 · IT102 · IT103 · One project, three courses</div>
    <h1>Build Your First Web Form</h1>
    <p>Follow one real project from a paper sketch to a working order form that checks input, computes fees and protects privacy. You do everything on your phone. At every step you will see how your three courses fit together.</p>
    <div class="meta"><span>10 steps</span><span>Runs on your phone</span><span>Saves your progress</span><span>16 automatic tests</span><span>7 checkpoints</span></div>
  </div>
</header>

<div class="progress"><div class="progress-inner"><span>Progress</span><div class="bar"><i id="pfill"></i></div><b id="ptext">Checkpoints: 0 / 7</b></div></div>

<main>
<nav aria-label="Contents">
  <h2>Your 10 steps</h2>
  <ol class="toc">__TOC__</ol>
</nav>

<section id="intro">
  <div class="kicker">Start here</div>
  <h2>What you will build</h2>
  <p>You will build the online order form of a small shop. A customer types a name and mobile number, chooses a product and quantity, picks pickup or delivery, chooses how to pay, then gets a receipt. <b>This is a working preview. Try it now</b>, then build it yourself.</p>
  <div class="lab preview" data-src="8" data-h="620" data-title="Preview of the finished form" data-nosrc="1"></div>
  <h3>Why three courses in one project?</h3>
  <div class="conn">
    <div class="cc it101"><div class="cl"><span class="chip it101">IT101 · Introduction to Computing</span></div><p><b>The plan and the people.</b> Systems development, input-process-output, ethics, and how software is tested and delivered.</p></div>
    <div class="cc it102"><div class="cl"><span class="chip it102">IT102 · IT Fundamentals</span></div><p><b>The machine, the data and the network.</b> Devices, files, data types, the internet, and staying secure.</p></div>
    <div class="cc it103"><div class="cl"><span class="chip it103">IT103 · Programming 1</span></div><p><b>The code.</b> HTML, CSS and JavaScript that make the plan real.</p></div>
  </div>
  <div class="callout good"><strong class="t">The big idea:</strong> real software is never made by one subject. Someone plans it, someone understands the machines and the data, and someone writes the code. In this project, <b>you are all three</b>.</div>
  <h3>How to use this page</h3>
  <ul>
    <li><b>Edit and run.</b> Every dark box is a live editor. Change the code, press <b>Run</b>, and the form appears next to it (or below it on a phone). <b>Reset</b> brings back the original. You cannot break anything.</li>
    <li><b>Read "What changed".</b> Each step keeps the previous code and adds a little. The green lines show what is new.</li>
    <li><b>Run checks.</b> From Step 4 on, press <b>Run checks</b> and the page tests your form like a customer would.</li>
    <li><b>Answer the orange checkpoints</b> on your own first, then press <b>Check my answers</b>.</li>
    <li><b>Your work saves itself.</b> Look for <b>✓ Saved</b> at the top. If your signal drops, it keeps your work on your phone and saves it later.</li>
    <li><b>Want to practice freely?</b> Open the <b>Code Lab</b> tab. Every code box in this guide also has an <b>Open in Code Lab</b> button.</li>
  </ul>
</section>

<section id="step0" class="step">
  <div class="kicker">Step 0 of 10</div>
  <h2>Plan on paper and make it yours</h2>
  <p class="lead">Good builders think first. You need only paper and a pen for this part.</p>
  <div class="conn">
    <div class="cc it101"><div class="cl"><span class="chip it101">IT101 · Introduction to Computing</span></div><p>The <b>System Development Life Cycle</b> starts with <b>planning and analysis</b>: find out what the system must do (<em>requirements</em>), then <b>design</b> it with a <em>flowchart</em> and a <em>wireframe</em>.</p></div>
    <div class="cc it102"><div class="cl"><span class="chip it102">IT102 · IT Fundamentals</span></div><p>Who are the <b>users</b> and what <b>devices</b> do they have? Our users have <b>phones only</b>. What <b>data</b> will we collect, and how sensitive is it?</p></div>
    <div class="cc it103"><div class="cl"><span class="chip it103">IT103 · Programming 1</span></div><p>Decide the <b>inputs</b>, the <b>rules</b> and the <b>outputs</b> now, so the code in the next steps is easy to write.</p></div>
  </div>

  <h3>A. Requirements: what must the form do?</h3>
  <p>Copy this list on paper, and add one more requirement of your own.</p>
  <ol class="req">
    <li>The customer enters a <b>name</b> (it cannot be empty).</li>
    <li>The <b>mobile number</b> has 11 digits and starts with <code>09</code>.</li>
    <li>The customer chooses <b>one</b> of three products.</li>
    <li>The <b>quantity</b> is a whole number from 1 to 20.</li>
    <li><b>Pickup or delivery.</b> Delivery needs an address.</li>
    <li>Pickup is free. Delivery is <b>PHP 40</b>, and <b>free from PHP 500</b>.</li>
    <li>Payment is <b>cash</b> or <b>GCash</b>.</li>
    <li>The customer must <b>confirm</b> the order.</li>
    <li>The system shows a <b>receipt</b> with an order number and total, and <b>hides</b> most of the mobile number.</li>
    <li>It must work on a <b>phone</b>.</li>
  </ol>

  <h3>B. Flowchart: how does the form decide?</h3>
  <p>Redraw this flowchart on paper. Use a rectangle for steps, an oval for start and end, and a <b>diamond</b> for every yes/no question.</p>
  <div class="fc">
    <div class="fc-end">Start</div><div class="fc-ar">↓</div>
    <div class="fc-box">Customer fills in the form and presses <b>Place order</b></div><div class="fc-ar">↓</div>
    <div class="fc-dec"><span>Is anything missing or wrong?</span></div>
    <div class="fc-side"><b>Yes</b> → show an error message and stop. The customer fixes it.</div><div class="fc-ar">↓ <small>No</small></div>
    <div class="fc-box">Subtotal = price × quantity</div><div class="fc-ar">↓</div>
    <div class="fc-dec"><span>Delivery and subtotal under 500?</span></div>
    <div class="fc-side"><b>Yes</b> → fee is PHP 40. <b>No</b> → fee is PHP 0.</div><div class="fc-ar">↓</div>
    <div class="fc-box">Total = subtotal + fee</div><div class="fc-ar">↓</div>
    <div class="fc-box">Show the receipt with a masked mobile number</div><div class="fc-ar">↓</div>
    <div class="fc-end">End</div>
  </div>

  <h3>C. Wireframe: sketch the phone screen</h3>
  <p>Draw a tall rectangle (your phone) and put these items in order, top to bottom. Draw boxes for inputs.</p>
  <div class="wire">
    <div class="w-h">Shop name</div><div class="w-t">Today's prices (3 lines)</div>
    <div class="w-i">Your name</div><div class="w-i">Mobile number</div><div class="w-i">Product ▾</div><div class="w-i">Quantity</div>
    <div class="w-r">◉ Pickup &nbsp; ○ Delivery</div><div class="w-i">Address (only for delivery)</div><div class="w-i">Payment ▾</div>
    <div class="w-r">☐ I confirm my order</div><div class="w-b">Place order</div><div class="w-t">Message / receipt appears here</div>
  </div>
  <div class="callout"><strong class="t">Take a photo of your paper plan.</strong> You will submit it at the end (requirements, flowchart and wireframe on one or two pages).</div>

  <h3>D. Make it yours</h3>
  <p>Give the project your own shop and three products. <b>Metro Mart</b> is just the example. Your details are saved to your account, so you can continue on any phone.</p>
  <div class="panel" id="personal">
    <div class="pgrid">
      <label>Your name<input id="pName" type="text" maxlength="30" autocomplete="off" placeholder="e.g. Maria Santos"></label>
      <label>Shop name<input id="pShop" type="text" maxlength="30" autocomplete="off" placeholder="e.g. Metro Mart"></label>
    </div>
    <div class="pgrid3">
      <label>Product 1<input id="pI1" type="text" maxlength="30" autocomplete="off"></label><label>Price (PHP)<input id="pP1" type="text" inputmode="numeric" maxlength="3" autocomplete="off"></label>
      <label>Product 2<input id="pI2" type="text" maxlength="30" autocomplete="off"></label><label>Price (PHP)<input id="pP2" type="text" inputmode="numeric" maxlength="3" autocomplete="off"></label>
      <label>Product 3<input id="pI3" type="text" maxlength="30" autocomplete="off"></label><label>Price (PHP)<input id="pP3" type="text" inputmode="numeric" maxlength="3" autocomplete="off"></label>
    </div>
    <div class="cp-actions"><button class="btn" type="button" id="pApply">Use these details</button><button class="btn gray" type="button" id="pReset">Back to Metro Mart</button></div>
    <p id="pmsg" class="small" role="status"></p>
    <p class="small">Prices must be whole numbers from 1 to 999. Pressing the button refreshes every code box below. If you had edited a code box, it goes back to the starting code.</p>
  </div>
</section>
<div class="cp" id="cp1"></div>

__STEPS__

<section id="step9" class="step">
  <div class="kicker">Step 9 of 10</div>
  <h2>Test it like a professional</h2>
  <p class="lead">Your code runs 16 automatic tests, the same kind a tester would try by hand.</p>
  <div class="conn">
    <div class="cc it101"><div class="cl"><span class="chip it101">IT101 · Introduction to Computing</span></div><p><b>Testing levels:</b> <em>unit</em> (one function), <em>integration</em> (parts together), <em>system</em> (the whole product) and <em>user acceptance</em> (real users agree). A <b>test case</b> has an input and an expected result.</p></div>
    <div class="cc it102"><div class="cl"><span class="chip it102">IT102 · IT Fundamentals</span></div><p><b>Troubleshooting:</b> find the symptom, guess the cause, change one thing, test again. Never change five things at once.</p></div>
    <div class="cc it103"><div class="cl"><span class="chip it103">IT103 · Programming 1</span></div><p><b>Debugging:</b> read the message, check the spelling of ids, and test <em>boundary values</em> (0, 1, 20, 21, 499, 500).</p></div>
  </div>
  <p>The editor below starts with the final code from Step 8 (it keeps your changes on this phone). Press <b>Run all 16 tests</b>. Each test fills the form like a customer, presses Place order, and reads the result.</p>
  <div class="lab work" data-src="8" data-h="640" data-key="work" data-title="My Project · final code" data-tests="all" data-work="1" data-hint="Everything you change here is saved to your account. Use Download .html in Step 10 to keep a copy."></div>
  <div class="testsum" id="testsum" hidden></div>
  <div class="badge" id="badge" hidden>
    <div class="b-top">★ BUILDER BADGE</div>
    <div class="b-name" id="bName"></div>
    <div class="b-shop" id="bShop"></div>
    <div class="b-row"><span>Tests passed</span><b id="bScore"></b></div>
    <div class="b-row"><span>Date</span><b id="bDate"></b></div>
    <div class="b-row"><span>Courses</span><b>IT101 · IT102 · IT103</b></div>
    <p class="small">Take a screenshot of this badge for your submission.</p>
  </div>
  <h3>Break it on purpose</h3>
  <p>Great testers also know why a test fails. In the editor above, make <b>one</b> change at a time, press <b>Run all 16 tests</b>, and see which test notices. Then undo the change.</p>
  <div class="tablewrap"><table>
    <tr><th>Change this</th><th>Which test should fail?</th></tr>
    <tr><td>In <code>isEmpty</code>, delete <code>.trim()</code></td><td>T4 (a name of only spaces)</td></tr>
    <tr><td>Change <code>return 40;</code> to <code>return 50;</code></td><td>T2 and T16</td></tr>
    <tr><td>Change <code>startsWith("09")</code> to <code>startsWith("08")</code></td><td>Almost everything. Why?</td></tr>
    <tr><td>In the receipt, change <code>msg.textContent =</code> to <code>msg.innerHTML =</code></td><td>T13</td></tr>
    <tr><td>Change <code>subtotal &gt;= 500</code> to <code>subtotal &gt; 500</code></td><td>None. Our tests do not hit exactly 500. What test would you add?</td></tr>
  </table></div>
  <details class="think"><summary>Think: why can the last change slip through?</summary><div>The tests try some values, but not every value. Testing can show that bugs exist, but it cannot prove there are none. That is why testers add boundary cases such as exactly 500.</div></details>
</section>

<section id="step10" class="step">
  <div class="kicker">Step 10 of 10</div>
  <h2>Launch and share</h2>
  <p class="lead">Right now your form lives on your phone. Let's see how it would reach customers.</p>
  <div class="conn">
    <div class="cc it101"><div class="cl"><span class="chip it101">IT101 · Introduction to Computing</span></div><p><b>Implementation and maintenance.</b> Ways to switch: <em>direct</em>, <em>parallel</em>, <em>pilot</em> (one place first) or <em>phased</em>. After launch, systems need <b>maintenance</b>: fixes and improvements.</p></div>
    <div class="cc it102"><div class="cl"><span class="chip it102">IT102 · IT Fundamentals</span></div><p><b>Networks.</b> A phone (<b>client</b>) asks a <b>server</b> for a page through the internet. The page has an address (URL) and the server is found through a domain name.</p></div>
    <div class="cc it103"><div class="cl"><span class="chip it103">IT103 · Programming 1</span></div><p><b>Your finished file.</b> One <code>.html</code> file holds your HTML, CSS and JavaScript. Anyone can open it in a browser.</p></div>
  </div>
  <div class="cs">
    <div class="cs-box">📱<b>Client</b><small>your phone and its browser</small></div>
    <div class="cs-ar">⇄<small>internet</small></div>
    <div class="cs-box">🖥️<b>Server</b><small>stores your .html file (web hosting)</small></div>
  </div>
  <div class="callout warn"><strong class="t">Be honest about what this form does not do yet.</strong> It checks and shows an order, but it does <b>not</b> send the order to the shop, store it, or check it again on a server. A real shop needs server-side code and a database. Anyone could also change JavaScript on their own phone, so a server must always check again. That is for your next courses.</div>
  <h3>Keep your work</h3>
  <p>These buttons use the code in the <b>My Project</b> editor from Step 9.</p>
  <div class="cp-actions">
    <button class="btn" type="button" data-act="download">⬇ Download .html</button>
    <button class="btn alt" type="button" data-act="share">↗ Share file</button>
    <button class="btn alt" type="button" data-act="copy">Copy code</button>
  </div>
  <p id="actmsg" class="small" role="status"></p>
  <h3>Roll it out like a professional</h3>
  <ol>
    <li><b>Pilot:</b> let one small group (your family store, one classmate) use the form for a week.</li>
    <li><b>Collect feedback:</b> what confused them? Which message was unclear?</li>
    <li><b>Maintain:</b> fix the problems, add what they ask for, and test again with the 16 tests.</li>
  </ol>
</section>
<div class="cp" id="cp7"></div>

<section id="finish" class="step">
  <div class="kicker">Finish</div>
  <h2>Look at what you built</h2>
  <p>Every row below is a step you completed. Notice that no single course could have built this alone.</p>
  <div class="tablewrap"><table class="matrix">
    <tr><th>Step</th><th><span class="chip it101">IT101</span></th><th><span class="chip it102">IT102</span></th><th><span class="chip it103">IT103</span></th></tr>
    __MATRIX__
  </table></div>
  <h3>Submit your work</h3>
  <p>Your instructor can already see your saved progress. Still, open the <b>Google Form link provided by your instructor</b> and submit these four things:</p>
  <ol>
    <li>Your <b>working form</b>: the downloaded <code>.html</code> file, or a screenshot of a successful order receipt.</li>
    <li>A <b>screenshot of your Builder Badge</b> from Step 9.</li>
    <li>A <b>photo of your paper plan</b> from Step 0.</li>
    <li>A <b>short reflection (3 sentences)</b>: Which step was hardest? Which course helped you most in that step? What would you add next?</li>
  </ol>
  <div class="callout good"><strong class="t">No computer, no problem.</strong> Everything on this page works on a phone. If a download does not work on your phone, take screenshots instead. They are accepted.</div>
</section>
</main>
<footer>Opol Community College · IT101 · IT102 · IT103 · Build Your First Web Form. Your progress and code are saved to your account.</footer>

<script type="application/json" id="cp-data">__CPJSON__</script>
<script type="application/json" id="step-src">__SRCJSON__</script>
<script>
__WFJS__
__APPJS__
</script>
</body>
</html>
"""

