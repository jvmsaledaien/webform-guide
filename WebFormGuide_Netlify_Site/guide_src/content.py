import html, re

# ------------------------------------------------------------------ step content
# Each step: n, title, sub, c101, c102, c103, body, done, hint, tests, h, cp
INFO = []

INFO.append(dict(
 n=1, title="Build the skeleton", sub="A web page is just a text file. Start with the parts every page needs.",
 c101="An <b>application</b> is software that does a job for people. Our job: take orders. The page is saved as a <b>file</b> with the extension <code>.html</code>.",
 c102="Your phone's <b>browser</b> is application software. The <b>operating system</b> runs it, and the browser reads your HTML file and draws it on the screen.",
 c103="<b>HTML structure</b>: <code>&lt;head&gt;</code> holds information about the page, <code>&lt;body&gt;</code> holds what people see. We also use a heading and a list.",
 body="""
<p>Every page starts the same way. Read the code and find these parts:</p>
<ol>
  <li><code>&lt;!DOCTYPE html&gt;</code> tells the browser: "this is a modern HTML page".</li>
  <li><code>&lt;meta name="viewport"...&gt;</code> makes the page fit a phone screen (we will see why in Step 3).</li>
  <li><code>&lt;title&gt;</code> is the text on the browser tab.</li>
  <li><code>&lt;body&gt;</code> has a heading (<code>h1</code>), a paragraph (<code>p</code>) and a list (<code>ul</code>) of today's prices.</li>
</ol>
<p><b>Predict first:</b> if you change the text inside <code>&lt;h1&gt;</code>, what changes on the right? Try it, then press <b>Run</b>.</p>
""",
 done=["I pressed Run and saw my shop name and prices.", "I changed the heading or a price and ran it again.", "I can point to the <code>head</code> and the <code>body</code> in the code."],
 hint="add a fourth line to the price list, and change the paragraph text.",
 tests=None, h=300, cp=None))

INFO.append(dict(
 n=2, title="Add the form controls", sub="Give customers places to type, choose and tick.",
 c101="Every system follows <b>Input → Process → Output</b>. A form is the <b>input</b> part. Good input design asks only for what the process needs.",
 c102="The data your phone collects has <b>types</b>: text (name), numbers (quantity), choices (pickup or delivery). Your touchscreen and keyboard are the <b>input devices</b>.",
 c103="<b>Form controls</b> (<code>input</code>, <code>select</code>, <code>textarea</code>, radio, checkbox), <b>labels</b> connected with <code>for</code> and <code>id</code>, and the <code>name</code> that groups radio buttons.",
 body="""
<p>Now the page has a <code>&lt;form&gt;</code>. Look for these control types:</p>
<div class="tablewrap"><table>
<tr><th>Control</th><th>Used for</th></tr>
<tr><td><code>type="text"</code></td><td>Name</td></tr>
<tr><td><code>type="tel"</code></td><td>Mobile number (phones show a number keypad)</td></tr>
<tr><td><code>&lt;select&gt;</code></td><td>Product and payment (one choice from a list)</td></tr>
<tr><td><code>type="number"</code></td><td>Quantity, with <code>min</code> and <code>max</code></td></tr>
<tr><td><code>type="radio"</code></td><td>Pickup or delivery (same <code>name</code>, so only one can be chosen)</td></tr>
<tr><td><code>&lt;textarea&gt;</code></td><td>Delivery address</td></tr>
<tr><td><code>type="checkbox"</code></td><td>"I confirm my order"</td></tr>
</table></div>
<p>Each <code>&lt;label for="mobile"&gt;</code> points to the input with <code>id="mobile"</code>. Tap a label and the matching box gets focus. That helps people with small screens and screen readers.</p>
<div class="callout warn"><strong class="t">Notice:</strong> the form has <code>onsubmit="return false;"</code>. That tells the browser "do not reload the page when someone submits". It is only temporary, because in Step 4 JavaScript takes over. Try pressing <b>Place order</b> with the boxes empty: the browser's built-in <code>required</code> check complains. That is HTML-only validation.</div>
""",
 done=["I can see all the controls on the right.", "I tapped a label and the matching box was selected.", "I tried Pickup and Delivery: only one can be chosen at a time."],
 hint="add a fourth payment option such as Maya. What do you change? (Hint: one new option line.)",
 tests=None, h=640, cp="cp2"))

INFO.append(dict(
 n=3, title="Style it for phones", sub="Make it comfortable to use with a thumb.",
 c101="<b>User interface design</b>: easy to read, easy to tap, consistent. We design for our real users: people on small phone screens.",
 c102="<b>Devices differ.</b> Phones have small touchscreens, so we use a single column, big tap areas, and the viewport tag so the browser does not zoom out.",
 c103="<b>CSS</b>: selectors (<code>label</code>, <code>.choice</code>, <code>#msg</code>), the box model (<code>padding</code>, <code>border</code>), and <code>box-sizing</code>.",
 body="""
<p>A <code>&lt;style&gt;</code> block now sits in the head. Read each rule like a sentence: <b>who</b> (selector) + <b>what</b> (property: value).</p>
<ul>
  <li><code>* { box-sizing: border-box; }</code> keeps padding inside the width, so boxes never spill off the screen.</li>
  <li><code>body { max-width: 480px; margin: 0 auto; }</code> keeps the page in a neat centered column, even on a big screen.</li>
  <li><code>input, select, textarea { width: 100%; font-size: 16px; padding: 12px; }</code> makes fields wide and tall enough for a finger.</li>
  <li><code>[hidden] { display: none !important; }</code> will be useful in Step 7.</li>
</ul>
<p><b>Try this:</b> change the button color <code>#0f766e</code> to your shop's color, then change <code>max-width</code> to <code>300px</code> and watch the form shrink.</p>
""",
 done=["I changed at least one color.", "I changed a size (padding, font-size or max-width) and saw the difference.", "I can explain what the viewport tag is for."],
 hint="give the form a bigger <code>border-radius</code> and make the heading a different color.",
 tests=None, h=640, cp="cp3"))

INFO.append(dict(
 n=4, title="Make it think: read values and compute", sub="First JavaScript: read what the customer typed and show a total.",
 c101="This is the <b>Process</b> step of Input → Process → Output. An <b>algorithm</b> is a clear list of steps: read price, read quantity, multiply, show.",
 c102="Computers treat <b>text and numbers differently</b>. A value typed in a box is stored as text. <code>\"5\" + \"3\"</code> joins text, but <code>5 + 3</code> adds numbers. The CPU follows your instructions one by one.",
 c103="<b>DOM and events</b>: <code>getElementById</code>, <code>.value</code>, <code>Number()</code>, <code>addEventListener(\"submit\", ...)</code>, <code>event.preventDefault()</code>, and <code>textContent</code>.",
 body="""
<p>A <code>&lt;script&gt;</code> block appears at the bottom. Read it in this order: <b>(1)</b> find the elements, <b>(2)</b> wait for the <code>submit</code> event, <b>(3)</b> read the values, <b>(4)</b> calculate, <b>(5)</b> show the answer.</p>
<div class="callout"><strong class="t">Why <code>Number()</code>?</strong> The product's <code>value</code> is the price, but it comes in as <em>text</em> (<code>"58"</code>). <code>Number("58")</code> turns it into the number <code>58</code> so we can multiply.</div>
<p><b>Predict, then test:</b> press <b>Place order</b> <em>without</em> choosing a product. What total do you expect? You will see <code>Total: PHP 0</code>. The page accepted an order for nothing! That is a bug, and Step 5 fixes it.</p>
""",
 done=["I chose a product and got the correct total.", "I placed an order with no product and saw the bug.", "Press <b>Run checks</b> below. Test T1 passes."],
 hint="show the quantity too, like <code>\"2 item(s). Total: PHP \" + total</code>. Run the checks again.",
 tests="4", h=640, cp=None))

INFO.append(dict(
 n=5, title="Validate: reject bad input", sub="Teach the form to say \"no\" politely.",
 c101="<b>Data quality.</b> <em>Garbage in, garbage out (GIGO)</em>: bad input gives bad results. Systems check input before processing it. Error messages should say what is wrong and how to fix it.",
 c102="<b>Security begins at the door.</b> Systems that accept anything can be crashed, cheated or filled with junk. Checking input is basic safe computing.",
 c103="<b>Functions that return true/false</b> (<code>isEmpty</code>, <code>isValidMobile</code>, <code>isValidQty</code>), <code>if</code> with <code>return</code>, and string methods <code>trim()</code>, <code>startsWith()</code>, <code>length</code>.",
 body="""
<p>We moved each rule into a small function. Each function answers one yes/no question:</p>
<pre><code>function isEmpty(text)      { return text.trim() === ""; }
function isValidMobile(text){ return text.length === 11 &amp;&amp; text.startsWith("09")
                                     &amp;&amp; Number.isInteger(Number(text)); }
function isValidQty(n)      { return Number.isInteger(n) &amp;&amp; n &gt;= 1 &amp;&amp; n &lt;= 20; }</code></pre>
<div class="callout warn"><strong class="t">Watch out:</strong> <code>Number("")</code> is <code>0</code>, not NaN. That is why the quantity check also tests the range (<code>n &gt;= 1</code>).</div>
<p>In the submit handler, every check ends with <code>return;</code>. That stops the function, so a bad order never reaches the total. We also added <code>novalidate</code> to the form, so <em>our</em> messages appear instead of the browser's.</p>
<p><b>Try to break it:</b> a name of only spaces, the mobile <code>0912</code>, the quantity <code>21</code>, <code>0</code> or <code>2.5</code>, and no product. Then run the checks.</p>
""",
 done=["Every bad value above showed a clear message.", "A good order still shows the thank-you message.", "Run checks: all 7 tests pass."],
 hint="change the quantity limit from 20 to 10 in <b>both</b> the function and the form's <code>max</code>. Run checks: which test notices?",
 tests="5", h=700, cp="cp4"))

INFO.append(dict(
 n=6, title="Make decisions: fees, payment and the receipt", sub="Business rules become if, else and switch.",
 c101="<b>Business rules</b> found in the requirements become <b>decisions</b> in the flowchart (the diamonds) and then <b>if</b> statements in code. This is how analysis turns into design.",
 c102="Real shops use <b>e-commerce</b> and <b>digital payments</b> such as GCash. The receipt is the system's <b>output</b> to the user. Output must be correct, complete and readable.",
 c103="<b>Decisions</b>: <code>if / else</code>, <code>switch</code> with <code>break</code>, functions with parameters and <code>return</code>, template of joined strings, <code>Math.random()</code> for an order number.",
 body="""
<p>The shop's rules, from your Step 0 plan:</p>
<ul>
  <li>Pickup is free.</li>
  <li>Delivery costs PHP 40, <b>but</b> is free when the subtotal is PHP 500 or more.</li>
  <li>Delivery needs an address. Pickup does not.</li>
  <li>The receipt tells the customer how to pay.</li>
</ul>
<p>Read <code>deliveryFee(method, subtotal)</code>: it checks pickup first, then the 500 rule, and only then returns 40. Then read <code>paymentNote(payment)</code>: a <code>switch</code> picks a note, and each <code>case</code> ends with <code>break</code>.</p>
<div class="callout bad"><strong class="t">Careful, this version has a hidden problem.</strong> The receipt is built with <code>msg.innerHTML</code> and shows the full mobile number. It works, but it is not safe. Before reading Step 8, try this: type <code>&lt;b&gt;Ana&lt;/b&gt;</code> as the name and place an order. What happens to the name?</div>
""",
 done=["Delivery with a small order added PHP 40.", "Delivery with a big order (PHP 500 or more) was free.", "Delivery with no address showed an error.", "Run checks: all 11 tests pass."],
 hint="add a third payment option in the HTML and a new <code>case</code> in <code>paymentNote</code>. Do not forget <code>break</code>!",
 tests="6", h=760, cp="cp5"))

INFO.append(dict(
 n=7, title="Make it smart: live total and hidden address", sub="The page reacts while the customer is still typing.",
 c101="<b>User experience (UX).</b> Showing the total <em>before</em> pressing the button removes surprises. Hiding unneeded fields keeps the form short.",
 c102="Phones are <b>event-driven</b>: they watch for taps, keys and gestures all the time. Your code does not run in a loop asking \"did anything happen?\". It waits for events.",
 c103="<b>Events</b> <code>input</code> and <code>change</code>, the <code>hidden</code> property, and <b>refactoring</b>: one <code>getMethod()</code> function and one <code>refresh()</code> function used in many places.",
 body="""
<p>Two new ideas:</p>
<ol>
  <li><code>form.addEventListener("input", refresh)</code> and <code>("change", refresh)</code>: every time anything in the form changes, <code>refresh()</code> runs. It updates the live total and shows or hides the address box.</li>
  <li><code>getMethod()</code> returns <code>"pickup"</code> or <code>"delivery"</code>. Before, the same <code>querySelector</code> line was copied in several places. Now we write it once and reuse it. That is <b>refactoring</b>.</li>
</ol>
<p>Choose <b>Delivery</b>: the address box appears and the total gains PHP 40 (when under PHP 500). Choose <b>Pickup</b>: the address box hides again.</p>
""",
 done=["The address box shows only for Delivery.", "The live total changes when I change quantity, product or method.", "Run checks: all 14 tests pass."],
 hint="also show how many pesos are left to reach free delivery (PHP 500 minus the subtotal) when delivery is chosen.",
 tests="7", h=780, cp=None))

INFO.append(dict(
 n=8, title="Protect it: privacy and safe output", sub="Collect less. Show less. Never let typed text become code.",
 c101="<b>Ethics and the law.</b> The Philippines' <b>Data Privacy Act of 2012 (RA 10173)</b> says we must collect only what is needed, tell people why, and protect it. Responsible professionals do this by default.",
 c102="<b>Cybersecurity.</b> If a page puts typed text into the page as HTML, an attacker can type code instead of a name. This is called <b>cross-site scripting (XSS)</b>. Masking, limits and safe output are everyday protections.",
 c103="<b>Safe output</b>: <code>textContent</code> instead of <code>innerHTML</code>, the string method <code>slice()</code> for masking, and HTML attributes <code>maxlength</code> and <code>autocomplete</code>.",
 body="""
<p>This step makes four changes. Compare them with the green lines under the lab.</p>
<ol>
  <li><b>Collect less, limit input:</b> <code>maxlength</code> on name, mobile and address.</li>
  <li><b>Tell people why:</b> a privacy note above the checkbox.</li>
  <li><b>Show less:</b> <code>maskMobile("09123456789")</code> returns <code>0912***6789</code>.</li>
  <li><b>Safe output:</b> the receipt uses <code>textContent</code> with <code>white-space: pre-line</code>, so line breaks work but typed tags never become real HTML.</li>
</ol>
<div class="callout good"><strong class="t">Demo: see the danger yourself.</strong> Type the name <code>&lt;b&gt;Ana&lt;/b&gt;</code> and place an order. In Step 6 the name turned bold, because the browser treated it as HTML. Now it stays exactly as typed. A harmless <code>&lt;b&gt;</code> is bold text, but the same trick can load harmful code.</div>
<div class="callout warn"><strong class="t">Be honest about the limits.</strong> Masking on the receipt does not protect the number inside the form. Real systems also protect data when it is <em>sent</em> and <em>stored</em>. You will learn more about that in your security topics.</div>
""",
 done=["The receipt shows the mobile as 0912***6789.", "A name like &lt;b&gt;Ana&lt;/b&gt; appears exactly as typed.", "Run checks: all 3 tests pass."],
 hint="mask the name too, showing only the first letter and then stars (use <code>charAt(0)</code> and <code>\"*\".repeat(...)</code>).",
 tests="8", h=800, cp="cp6"))

# ------------------------------------------------------------------ checkpoints
def md(s):
    s = html.escape(s, quote=False)
    return re.sub(r"`([^`]+)`", r'<code>\1</code>', s)
def mc(q, opts, a, why): return {"t": "mc", "q": md(q), "o": [md(o) for o in opts], "a": a, "why": md(why)}
def tf(q, a, why): return {"t": "mc", "q": md(q), "o": ["True", "False"], "a": 0 if a else 1, "why": md(why)}
def fill(q, answers, why, hint=""): return {"t": "fill", "q": md(q), "a": answers, "why": md(why), "hint": md(hint)}

CPS = [
 {"id": "cp1", "title": "Checkpoint 1 · Plan before you build", "qs": [
   mc("You write down what the order form must do: collect a name, a mobile number, a quantity from 1 to 20, and compute a delivery fee. Which SDLC phase is this?",
      ["Testing", "Requirements analysis", "Maintenance", "Deployment"], 1,
      "Requirements analysis means finding out and writing down what the system must do. Design, coding and testing come after."),
   mc("In a flowchart, which shape do we use for a yes/no question such as \"Is the quantity from 1 to 20?\"",
      ["Rectangle", "Oval", "Diamond", "Parallelogram"], 2,
      "The diamond is the decision shape. It has two exits, Yes and No. In code, it becomes an `if`."),
   mc("Why do we sketch the screen on paper (a wireframe) before coding?",
      ["Browsers need a sketch before they will run a page", "It is cheap to change a drawing, and expensive to change finished code", "It makes the page load faster", "It replaces testing"], 1,
      "Mistakes found at the planning stage cost the least to fix."),
   fill("Data that goes INTO a system is called ____ . (Input → Process → Output)", ["input"],
        "A form is the input part of the Input → Process → Output model.", "It is the first word of the model."),
   mc("All our users have phones and no laptops. Which design decision follows most directly from this requirement?",
      ["Use a one-column layout with big tap targets", "Use a wide table with tiny text", "Require a mouse to click small icons", "Make the page only work on desktop"], 0,
      "Requirements about the users and their devices drive the design."),
 ]},
 {"id": "cp2", "title": "Checkpoint 2 · Form controls", "qs": [
   fill("In `<label for=\"mobile\">`, the word `mobile` must match the ____ of the input.", ["id"],
        "`for` connects a label to the input with the same `id`.", "Two letters."),
   mc("Why do the Pickup and Delivery radio buttons share `name=\"method\"`?",
      ["So the page loads faster", "So only one of them can be selected at a time", "So JavaScript can delete them", "So they look the same"], 1,
      "Radio buttons with the same `name` form a group where only one can be chosen."),
   mc("Which input type shows a number keypad on most phones, and is right for a mobile number?",
      ["`type=\"password\"`", "`type=\"radio\"`", "`type=\"tel\"`", "`type=\"checkbox\"`"], 2,
      "`type=\"tel\"` is meant for phone numbers and brings up a numeric keypad."),
   mc("Which control is best for choosing exactly one product out of a list of three?",
      ["`<select>`", "`<textarea>`", "`type=\"checkbox\"`", "`<label>`"], 0,
      "A `<select>` offers a list with one choice. Checkboxes allow many."),
 ]},
 {"id": "cp3", "title": "Checkpoint 3 · Mobile-first styling", "qs": [
   mc("What does `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">` do?",
      ["Makes the page fit the phone's screen width instead of a zoomed-out desktop view", "Changes the page's color", "Connects the page to the internet", "Hides the page title"], 0,
      "Without it, many phones pretend the screen is about 980px wide and shrink everything."),
   mc("With `width: 100%` and `padding: 12px` on an input, what does `box-sizing: border-box` do?",
      ["Removes the border", "Counts the padding inside the 100% width, so the box does not stick out", "Makes the text bold", "Adds a margin"], 1,
      "Without it, the padding is added on top of 100%, and the box overflows the screen."),
   mc("Why do we use `max-width: 480px; margin: 0 auto;` on the body?",
      ["It keeps the form in a readable centered column, even on a wide screen", "It hides the body on phones", "It makes JavaScript faster", "It prevents scrolling"], 0,
      "A limited width with automatic side margins centers the content."),
 ]},
 {"id": "cp4", "title": "Checkpoint 4 · Validation", "qs": [
   mc("What does `Number(\"\")` return?",
      ["`NaN`", "`0`", "An error", "`null`"], 1,
      "Empty text converts to 0, so an empty quantity looks like a number unless you also check the range."),
   mc("Which mobile number does `isValidMobile` REJECT?",
      ["09123456789", "09999999999", "0912345678", "09000000000"], 2,
      "`0912345678` has only 10 digits. The function needs exactly 11 characters starting with 09."),
   mc("`isValidQty` allows whole numbers from 1 to 20. Which test values reveal the most boundary mistakes?",
      ["5, 10, 15", "0, 1, 20, 21", "2, 4, 6", "100, 200, 300"], 1,
      "Boundary testing uses values just below, on and just above each limit."),
   mc("What does GIGO mean?",
      ["Good In, Good Out", "Go In, Go Out", "Garbage In, Garbage Out", "Give Input, Get Output"], 2,
      "If bad data goes in, bad results come out. That is why we validate input."),
   mc("Why does every check in the submit handler end with `return;`?",
      ["It deletes the error message", "It stops the function, so an invalid order is never processed", "It reloads the page", "It is required by HTML"], 1,
      "`return` leaves the function immediately. Without it, the code would continue and accept the bad order."),
 ]},
 {"id": "cp5", "title": "Checkpoint 5 · Decisions", "qs": [
   mc("Using `deliveryFee`, what is the TOTAL for a delivery order with a subtotal of PHP 480?",
      ["PHP 480", "PHP 440", "PHP 520", "PHP 40"], 2,
      "480 is below 500, so the fee is 40. Total = 480 + 40 = 520."),
   mc("What is the delivery fee when the subtotal is exactly PHP 500?",
      ["PHP 0", "PHP 40", "PHP 500", "It depends on the product"], 0,
      "The rule says `subtotal >= 500`, and 500 satisfies it, so delivery is free. That is why we test boundaries."),
   mc("In `paymentNote`, what would happen if `break` were missing after `case \"cash\"`?",
      ["Nothing, it works the same", "The code would continue into the next case, and the note would end up as the GCash note", "The page would reload", "JavaScript would delete the cash option"], 1,
      "Without `break`, a switch keeps running the following cases (fall-through)."),
   fill("Which JavaScript keyword turns the flowchart diamond \"Is it delivery?\" into code?", ["if"],
        "A diamond (decision) becomes an `if` statement.", "Two letters."),
   mc("The shop asks to change the delivery fee from PHP 40 to PHP 50 in the future. Which is the best design?",
      ["Search the whole page for every 40", "Keep the fee in one function, `deliveryFee`, so it changes in one place", "Ask every customer to pay the difference", "Remove the fee"], 1,
      "Reusable functions mean one change in one place. That is why we refactor."),
 ]},
 {"id": "cp6", "title": "Checkpoint 6 · Privacy and safe output", "qs": [
   mc("A customer types `<b>Ana</b>` as the name, and the receipt uses `innerHTML`. What does the page show?",
      ["`<b>Ana</b>` exactly as typed", "Ana in bold letters", "An error message", "Nothing"], 1,
      "`innerHTML` treats the text as real HTML, so the tags work. With `textContent`, they would stay as typed."),
   mc("Why is that a security problem?",
      ["Bold text is ugly", "A person could type harmful code instead of a name and it could run on the page (XSS)", "It makes the page slower", "It changes the user's phone settings"], 1,
      "Whatever a user types must be treated as data, never as code."),
   mc("What does `maskMobile(\"09123456789\")` return when it is `text.slice(0, 4) + \"***\" + text.slice(-4)`?",
      ["09123***6789", "0912***6789", "***23456789", "0912***789"], 1,
      "`slice(0, 4)` is `0912`, and `slice(-4)` is the last four characters, `6789`."),
   fill("The Data Privacy Act of 2012 is Republic Act No. ____ .", ["10173", "ra 10173", "ra10173"],
        "RA 10173 is the Data Privacy Act of 2012.", "Five digits starting with 10."),
   mc("\"Data minimization\" means...",
      ["Compressing files so they use less space", "Collecting only the personal data you really need", "Deleting the website", "Making the font smaller"], 1,
      "Ask for as little personal data as possible, and tell people why you need it."),
 ]},
 {"id": "cp7", "title": "Checkpoint 7 · Test, launch and keep improving", "qs": [
   mc("You test the function `deliveryFee()` alone with the values 499 and 500. Which level of testing is this?",
      ["Unit testing", "System testing", "User acceptance testing", "Maintenance"], 0,
      "Testing one small piece (a function) in isolation is unit testing."),
   mc("Metro Mart's owner lets ONE branch use the new form for a week while the other branches stay on paper. Which conversion approach is this?",
      ["Direct conversion", "Pilot conversion", "Parallel conversion", "Abandonment"], 1,
      "Pilot conversion tries the new system in one small place first."),
   fill("Your phone, which asks for the web page, is the ____ . The computer that stores the page is the server.", ["client"],
        "In the client-server model, the client requests and the server responds.", "Starts with c."),
   mc("Why must a real online shop also check the order on the server, even though our JavaScript already validates it?",
      ["Because JavaScript cannot add numbers", "Because anyone can change or bypass code that runs on their own phone", "Because servers are faster", "Because browsers forbid validation"], 1,
      "Code running in the browser is under the user's control. The server must never trust it."),
   mc("After launch, the owner reports: \"delivery should be free from PHP 400, not PHP 500.\" Which SDLC phase is the team in when making this change?",
      ["Planning", "Maintenance", "Requirements gathering for a new project only", "Disposal"], 1,
      "Changing a live system to match new needs is maintenance."),
 ]},
]
