<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>%%SHOP%% Order Form</title>
@@ 3-8
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;
           padding: 16px; background: #f3f5f9; color: #172033; }
    h1 { margin: 0 0 4px; color: #142b59; }
    h2 { font-size: 18px; }
    ul { padding-left: 20px; }
    form { background: #fff; border: 1px solid #dce2ec; border-radius: 12px; padding: 16px; }
    label { display: block; margin: 12px 0 4px; font-weight: bold; }
    input[type="text"], input[type="tel"], input[type="number"], select, textarea {
      width: 100%; padding: 12px; font-size: 16px;
      border: 1px solid #b8c0d0; border-radius: 8px; }
    fieldset { border: 1px solid #dce2ec; border-radius: 8px; margin: 14px 0 0; }
    .choice { display: flex; gap: 8px; align-items: center; margin: 0; padding: 8px 0; font-weight: normal; }
    .choice input { width: 20px; height: 20px; }
    button { width: 100%; margin-top: 16px; padding: 14px; font-size: 18px; font-weight: bold;
             color: #fff; background: #0f766e; border: 0; border-radius: 10px; }
    .small { color: #5b6475; font-size: 14px; }
    [hidden] { display: none !important; }
@@ 4-8
@@ 4-7
    #msg { margin-top: 14px; }
@@ 8
    #msg { margin-top: 14px; white-space: pre-line; }
@@ 4-8
    .error   { background: #fdecea; color: #b3321f; border: 1px solid #b3321f; padding: 12px; border-radius: 8px; }
    .success { background: #e9f7ef; color: #16734a; border: 1px solid #16734a; padding: 12px; border-radius: 8px; }
@@ 7-8
    .live { margin: 14px 0 0; font-size: 20px; font-weight: bold; color: #142b59; }
@@ 8
    .note { background: #fff4df; border-left: 4px solid #d18a16; border-radius: 6px;
            padding: 10px 12px; font-size: 14px; }
@@ 3-8
  </style>
@@ end
</head>
<body>
  <h1>%%SHOP%%</h1>
  <p>Order here, then pick it up or have it delivered.</p>

  <h2>Today's prices</h2>
  <ul>
    <li>%%I1%% – PHP %%P1%%</li>
    <li>%%I2%% – PHP %%P2%%</li>
    <li>%%I3%% – PHP %%P3%%</li>
  </ul>
@@ 6-8
  <p class="small">Pickup is free. Delivery is PHP 40, and FREE for orders of PHP 500 or more.</p>
@@ 2-3
  <form id="orderForm" onsubmit="return false;">
@@ 4-8
  <form id="orderForm" novalidate>
@@ 2-8

    <label for="custName">Your name</label>
@@ 2-7
    <input id="custName" type="text" placeholder="e.g. Juan Dela Cruz" required>
@@ 8
    <input id="custName" type="text" placeholder="e.g. Juan Dela Cruz" maxlength="40" autocomplete="name" required>
@@ 2-8

    <label for="mobile">Mobile number</label>
@@ 2-7
    <input id="mobile" type="tel" placeholder="09123456789" required>
@@ 8
    <input id="mobile" type="tel" inputmode="numeric" maxlength="11" autocomplete="tel" placeholder="09123456789" required>
@@ 2-8

    <label for="item">Product</label>
    <select id="item" required>
      <option value="">-- Choose a product --</option>
      <option value="%%P1%%" data-name="%%I1%%">%%I1%% – PHP %%P1%%</option>
      <option value="%%P2%%" data-name="%%I2%%">%%I2%% – PHP %%P2%%</option>
      <option value="%%P3%%" data-name="%%I3%%">%%I3%% – PHP %%P3%%</option>
    </select>

    <label for="qty">Quantity (1 to 20)</label>
    <input id="qty" type="number" min="1" max="20" value="1" required>

    <fieldset>
      <legend>How will you get it?</legend>
      <label class="choice"><input type="radio" name="method" value="pickup" checked> Pickup</label>
      <label class="choice"><input type="radio" name="method" value="delivery"> Delivery</label>
    </fieldset>

    <div id="addressBox">
      <label for="address">Delivery address</label>
@@ 2-7
      <textarea id="address" rows="2" placeholder="Purok, barangay, landmark"></textarea>
@@ 8
      <textarea id="address" rows="2" maxlength="120" autocomplete="street-address" placeholder="Purok, barangay, landmark"></textarea>
@@ 2-8
    </div>

    <label for="payment">Payment</label>
    <select id="payment" required>
      <option value="">-- Choose payment --</option>
      <option value="cash">Cash</option>
      <option value="gcash">GCash</option>
    </select>

@@ 8
    <p class="note">🔒 Privacy note: we collect only your name, mobile number and address, and only to prepare this order (Data Privacy Act of 2012, RA 10173). Your mobile number is hidden on the receipt.</p>
@@ 2-7
    <label class="choice"><input id="agree" type="checkbox"> I confirm my order details are correct.</label>
@@ 8
    <label class="choice"><input id="agree" type="checkbox"> I read the privacy note and confirm my order details are correct.</label>
@@ 7-8
    <p id="live" class="live">Total so far: PHP 0</p>
@@ 2-8
    <button type="submit">Place order</button>
  </form>
@@ 4-8
  <div id="msg" role="status"></div>

  <script>
@@ 4
    const form = document.getElementById("orderForm");
    const msg = document.getElementById("msg");

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const price = Number(document.getElementById("item").value);
      const qty = Number(document.getElementById("qty").value);
      msg.className = "success";
      msg.textContent = "Total: PHP " + price * qty;
    });
@@ 5
    const form = document.getElementById("orderForm");
    const msg = document.getElementById("msg");

    // ---- small helper functions (each one answers a yes/no question) ----
    function isEmpty(text) {
      return text.trim() === "";
    }
    function isValidMobile(text) {
      return text.length === 11 && text.startsWith("09") && Number.isInteger(Number(text));
    }
    function isValidQty(n) {
      return Number.isInteger(n) && n >= 1 && n <= 20;
    }
    function showError(text) {
      msg.className = "error";
      msg.textContent = text;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const name = document.getElementById("custName").value;
      const mobile = document.getElementById("mobile").value.trim();
      const itemEl = document.getElementById("item");
      const qty = Number(document.getElementById("qty").value);
      const agreed = document.getElementById("agree").checked;

      if (isEmpty(name)) { showError("Please enter your name."); return; }
      if (!isValidMobile(mobile)) { showError("Enter an 11-digit mobile number that starts with 09."); return; }
      if (itemEl.value === "") { showError("Please choose a product."); return; }
      if (!isValidQty(qty)) { showError("Quantity must be a whole number from 1 to 20."); return; }
      if (!agreed) { showError("Please tick the box to confirm your order."); return; }

      const total = Number(itemEl.value) * qty;
      msg.className = "success";
      msg.textContent = "Thank you, " + name.trim() + "! Total: PHP " + total;
    });
@@ 6-8
    const form = document.getElementById("orderForm");
    const msg = document.getElementById("msg");

    // ---- small helper functions (each one answers a question or returns a value) ----
    function isEmpty(text) {
      return text.trim() === "";
    }
    function isValidMobile(text) {
      return text.length === 11 && text.startsWith("09") && Number.isInteger(Number(text));
    }
    function isValidQty(n) {
      return Number.isInteger(n) && n >= 1 && n <= 20;
    }
    function showError(text) {
      msg.className = "error";
      msg.textContent = text;
    }
    function deliveryFee(method, subtotal) {
      if (method === "pickup") { return 0; }
      if (subtotal >= 500) { return 0; }
      return 40;
    }
    function paymentNote(payment) {
      let note = "";
      switch (payment) {
        case "cash":
          note = "Please prepare the exact amount.";
          break;
        case "gcash":
          note = "Send your payment to the shop's GCash number and keep the screenshot.";
          break;
        default:
          note = "Please choose a payment method.";
      }
      return note;
    }
@@ 7-8
    function getMethod() {
      const checked = document.querySelector('input[name="method"]:checked');
      return checked ? checked.value : "pickup";
    }
@@ 8
    function maskMobile(text) {
      return text.slice(0, 4) + "***" + text.slice(-4);
    }
@@ 7-8
    function currentTotal() {
      const price = Number(document.getElementById("item").value);
      const qty = Number(document.getElementById("qty").value);
      if (!isValidQty(qty)) { return 0; }
      const subtotal = price * qty;
      return subtotal + deliveryFee(getMethod(), subtotal);
    }
    function refresh() {
      document.getElementById("addressBox").hidden = getMethod() !== "delivery";
      document.getElementById("live").textContent = "Total so far: PHP " + currentTotal();
    }
    form.addEventListener("input", refresh);
    form.addEventListener("change", refresh);
    refresh();
@@ 6-8

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const name = document.getElementById("custName").value;
      const mobile = document.getElementById("mobile").value.trim();
      const itemEl = document.getElementById("item");
      const qty = Number(document.getElementById("qty").value);
@@ 6
      const method = document.querySelector('input[name="method"]:checked').value;
@@ 7-8
      const method = getMethod();
@@ 6-8
      const address = document.getElementById("address").value.trim();
      const payment = document.getElementById("payment").value;
      const agreed = document.getElementById("agree").checked;

      if (isEmpty(name)) { showError("Please enter your name."); return; }
      if (!isValidMobile(mobile)) { showError("Enter an 11-digit mobile number that starts with 09."); return; }
      if (itemEl.value === "") { showError("Please choose a product."); return; }
      if (!isValidQty(qty)) { showError("Quantity must be a whole number from 1 to 20."); return; }
      if (method === "delivery" && isEmpty(address)) { showError("Please enter your delivery address."); return; }
      if (payment === "") { showError("Please choose a payment method."); return; }
      if (!agreed) { showError("Please tick the box to confirm your order."); return; }

      const price = Number(itemEl.value);
      const itemName = itemEl.options[itemEl.selectedIndex].dataset.name;
      const subtotal = price * qty;
      const fee = deliveryFee(method, subtotal);
      const total = subtotal + fee;
      const orderNo = "OR-" + (Math.floor(Math.random() * 9000) + 1000);

      msg.className = "success";
@@ 6-7
      msg.innerHTML =
        "<b>Order " + orderNo + " received!</b><br>" +
        "Name: " + name.trim() + "<br>" +
        "Mobile: " + mobile + "<br>" +
        "Item: " + itemName + " x " + qty + "<br>" +
        "Subtotal: PHP " + subtotal + "<br>" +
        "Delivery fee: PHP " + fee + "<br>" +
        "Total: PHP " + total + "<br>" +
        (method === "delivery" ? "Deliver to: " + address + "<br>" : "Pickup at the store<br>") +
        paymentNote(payment);
@@ 8
      msg.textContent =
        "Order " + orderNo + " received!\n" +
        "Name: " + name.trim() + "\n" +
        "Mobile: " + maskMobile(mobile) + "\n" +
        "Item: " + itemName + " x " + qty + "\n" +
        "Subtotal: PHP " + subtotal + "\n" +
        "Delivery fee: PHP " + fee + "\n" +
        "Total: PHP " + total + "\n" +
        (method === "delivery" ? "Deliver to: " + address + "\n" : "Pickup at the store\n") +
        paymentNote(payment);
@@ 6-8
    });
@@ 4-8
  </script>
@@ end
</body>
</html>
