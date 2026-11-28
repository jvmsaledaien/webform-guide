/* Test runner for the order form project.
   WF.harness runs INSIDE the student's page (injected into the iframe), WF.tests run in the guide page. */
var WF = (function () {
  "use strict";

  /* ---------------- code that is injected into the student's page ---------------- */
  function harness() {
    var errs = window.__wfErrs || [];
    if (!window.__wfErrs) window.addEventListener("error", function (e) { errs.push(String(e.message)); });
    function $(id) { return document.getElementById(id); }
    function fire(el, type) { if (el) el.dispatchEvent(new Event(type, { bubbles: true })); }
    function snap() {
      var msg = $("msg"), box = $("addressBox"), live = $("live"), item = $("item"), prices = [];
      if (item) for (var i = 0; i < item.options.length; i++) {
        if (item.options[i].value !== "") prices.push(Number(item.options[i].value));
      }
      var hidden = null;
      if (box) hidden = !!(box.hidden || getComputedStyle(box).display === "none");
      return {
        errors: errs.slice(), hasMsg: !!msg, hasForm: !!$("orderForm"),
        text: msg ? msg.textContent : "", cls: msg ? msg.className : "",
        hasB: msg ? !!msg.querySelector("b") : false,
        addrHidden: hidden, live: live ? live.textContent : null, prices: prices
      };
    }
    function apply(v) {
      if ("name" in v) { $("custName").value = v.name; fire($("custName"), "input"); }
      if ("mobile" in v) { $("mobile").value = v.mobile; fire($("mobile"), "input"); }
      if ("item" in v) { $("item").selectedIndex = v.item; fire($("item"), "change"); }
      if ("qty" in v) { $("qty").value = v.qty; fire($("qty"), "input"); }
      if ("method" in v) {
        var rs = document.querySelectorAll('input[name="method"]');
        for (var i = 0; i < rs.length; i++) rs[i].checked = (rs[i].value === v.method);
        fire(document.querySelector('input[name="method"]:checked'), "change");
      }
      if ("address" in v) { $("address").value = v.address; fire($("address"), "input"); }
      if ("payment" in v) { $("payment").value = v.payment; fire($("payment"), "change"); }
      if ("agree" in v) { $("agree").checked = v.agree; fire($("agree"), "change"); }
    }
    window.addEventListener("message", function (e) {
      var d = e.data;
      if (!d || !d.__wf) return;
      var out = { __wf: "result", id: d.id };
      try {
        if (d.__wf === "run") {
          var form = $("orderForm"), msg = $("msg");
          if (!d.keep) {
            form.reset();
            if (msg) { msg.textContent = ""; msg.className = ""; }
            fire(form, "change");
          }
          apply(d.v || {});
          if (!d.noSubmit) form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        }
      } catch (err) { errs.push(String(err && err.message || err)); out.thrown = String(err && err.message || err); }
      var s = snap(); for (var k in s) out[k] = s[k];
      e.source.postMessage(out, "*");
    });
  }
  var CAPTURE_TAG = "<scr" + "ipt>window.__wfErrs=[];window.addEventListener('error',function(e){window.__wfErrs.push(String(e.message));});</scr" + "ipt>";
  function wrap(code) {
    var out = /<head[^>]*>/i.test(code) ? code.replace(/<head[^>]*>/i, function (m) { return m + CAPTURE_TAG; }) : code;
    return out + HARNESS_TAG;
  }
  var HARNESS_TAG = "<scr" + "ipt>(" + harness.toString() + ")();</scr" + "ipt>";

  /* ---------------- guide-page side ---------------- */
  var seq = 0;
  function send(frame, msg, ms) {
    return new Promise(function (resolve) {
      var id = ++seq, done = false;
      function on(e) {
        if (e.source === frame.contentWindow && e.data && e.data.__wf === "result" && e.data.id === id) finish(e.data);
      }
      function finish(d) { if (done) return; done = true; window.removeEventListener("message", on); clearTimeout(t); resolve(d); }
      var t = setTimeout(function () { finish(null); }, ms || 1500);
      window.addEventListener("message", on);
      msg.id = id;
      try { frame.contentWindow.postMessage(msg, "*"); } catch (err) { finish(null); }
    });
  }
  function ready(frame) {
    var tries = 0;
    return new Promise(function (resolve) {
      (function ping() {
        send(frame, { __wf: "ping" }, 250).then(function (d) {
          if (d) return resolve(d);
          if (++tries > 12) return resolve(null);
          setTimeout(ping, 100);
        });
      })();
    });
  }

  var BASE = { name: "Ana Cruz", mobile: "09123456789", item: 1, qty: 2, method: "pickup",
               address: "Purok 3, Opol", payment: "cash", agree: true };
  function mk(o) { var r = {}, k; for (k in BASE) r[k] = BASE[k]; for (k in o) r[k] = o[k]; return r; }
  function num(text, label) {
    var m = new RegExp(label + ":\\s*PHP\\s*(-?\\d+(?:\\.\\d+)?)").exec(text || "");
    return m ? Number(m[1]) : null;
  }
  function isErr(r, re) { return !!r && /error/.test(r.cls) && re.test(r.text); }
  function noMsg(r) { return !r || !r.hasMsg ? "There is no element with id=\"msg\" on the page." : ""; }
  function minIdx(p) { var b = 0; for (var i = 1; i < p.length; i++) if (p[i] < p[b]) b = i; return b; }
  function maxIdx(p) { var b = 0; for (var i = 1; i < p.length; i++) if (p[i] > p[b]) b = i; return b; }
  function P(ok, why) { return { ok: ok, why: ok ? "" : why }; }
  var SKIP = function (why) { return { skip: true, why: why }; };

  var TESTS = [
    { id: "T1", title: "Pickup order shows the correct total", run: function (h) {
      return h.run(mk({})).then(function (r) {
        if (noMsg(r)) return P(false, noMsg(r));
        var t = num(r.text, "Total"), want = h.p[0] * 2;
        return P(t === want, "Expected \"Total: PHP " + want + "\" in the message but the page showed: \"" + (r.text || "(nothing)").slice(0, 80) + "\"");
      });
    } },
    { id: "T2", title: "Delivery under PHP 500 adds PHP 40", run: function (h) {
      var i = minIdx(h.p); if (h.p[i] >= 500) return Promise.resolve(SKIP("Every product costs PHP 500 or more."));
      return h.run(mk({ method: "delivery", item: i + 1, qty: 1 })).then(function (r) {
        var fee = num(r.text, "Delivery fee"), t = num(r.text, "Total");
        return P(fee === 40 && t === h.p[i] + 40, "Expected Delivery fee PHP 40 and Total PHP " + (h.p[i] + 40) + ". Got: \"" + (r.text || "(nothing)").slice(0, 90) + "\"");
      });
    } },
    { id: "T3", title: "Delivery of PHP 500 or more is free", run: function (h) {
      var i = maxIdx(h.p), q = Math.ceil(500 / h.p[i]);
      if (q > 20) return Promise.resolve(SKIP("Prices are too low to reach PHP 500 with 20 items."));
      return h.run(mk({ method: "delivery", item: i + 1, qty: q })).then(function (r) {
        var fee = num(r.text, "Delivery fee"), t = num(r.text, "Total");
        return P(fee === 0 && t === h.p[i] * q, "Expected Delivery fee PHP 0 and Total PHP " + h.p[i] * q + ". Check your >= 500 test. Got: \"" + (r.text || "(nothing)").slice(0, 90) + "\"");
      });
    } },
    { id: "T4", title: "Empty name (even spaces) shows an error", run: function (h) {
      return h.run(mk({ name: "   " })).then(function (r) { return P(isErr(r, /name/i), "A name of only spaces should show an error that mentions the name. Hint: use trim()."); });
    } },
    { id: "T5", title: "Wrong mobile numbers are rejected", run: function (h) {
      var bad = ["0912", "12345678901", "09abc456789", "091234567890"], bads = [];
      return bad.reduce(function (pr, m) {
        return pr.then(function () { return h.run(mk({ mobile: m })).then(function (r) { if (!isErr(r, /mobile/i)) bads.push(m); }); });
      }, Promise.resolve()).then(function () { return P(!bads.length, "These should be errors that mention \"mobile\": " + bads.join(", ")); });
    } },
    { id: "T6", title: "Quantity above 20 or with decimals is rejected", run: function (h) {
      var bad = ["21", "2.5"], bads = [];
      return bad.reduce(function (pr, q) {
        return pr.then(function () { return h.run(mk({ qty: q })).then(function (r) { if (!isErr(r, /quantity/i)) bads.push(q); }); });
      }, Promise.resolve()).then(function () { return P(!bads.length, "These quantities should show an error that mentions \"quantity\": " + bads.join(", ")); });
    } },
    { id: "T7", title: "Quantity 0, empty or negative is rejected", run: function (h) {
      var bad = ["0", "", "-3"], bads = [];
      return bad.reduce(function (pr, q) {
        return pr.then(function () { return h.run(mk({ qty: q })).then(function (r) { if (!isErr(r, /quantity/i)) bads.push(q === "" ? "(empty)" : q); }); });
      }, Promise.resolve()).then(function () { return P(!bads.length, "These should be errors: " + bads.join(", ") + ". Remember Number(\"\") is 0, so check the range."); });
    } },
    { id: "T8", title: "No product chosen shows an error", run: function (h) {
      return h.run(mk({ item: 0 })).then(function (r) { return P(isErr(r, /product/i), "The first option has an empty value. Show an error that mentions the product."); });
    } },
    { id: "T9", title: "Delivery needs an address, pickup does not", run: function (h) {
      return h.run(mk({ method: "delivery", address: "  " })).then(function (r1) {
        if (!isErr(r1, /address/i)) return P(false, "Delivery with an empty address should show an error that mentions the address.");
        return h.run(mk({ method: "pickup", address: "" })).then(function (r2) {
          return P(!/error/.test(r2.cls) && num(r2.text, "Total") !== null, "Pickup with no address should be accepted.");
        });
      });
    } },
    { id: "T10", title: "Order is blocked until the box is ticked", run: function (h) {
      return h.run(mk({ agree: false })).then(function (r) { return P(isErr(r, /confirm|tick|agree/i), "If the checkbox is not ticked, show an error."); });
    } },
    { id: "T11", title: "No payment method shows an error", run: function (h) {
      return h.run(mk({ payment: "" })).then(function (r) { return P(isErr(r, /payment/i), "If no payment is chosen, show an error that mentions payment."); });
    } },
    { id: "T12", title: "Mobile number is masked on the receipt", run: function (h) {
      return h.run(mk({})).then(function (r) {
        var t = r.text || "";
        return P(t.indexOf("0912***6789") >= 0 && t.indexOf("09123456789") < 0, "The receipt should show 0912***6789 and never the full number. Use slice(0, 4) + \"***\" + slice(-4).");
      });
    } },
    { id: "T13", title: "A name with HTML tags is shown as plain text", run: function (h) {
      return h.run(mk({ name: "<b>Ana</b>" })).then(function (r) {
        return P(!r.hasB && (r.text || "").indexOf("<b>Ana</b>") >= 0, "The name <b>Ana</b> should appear as typed, not turn bold. Show the receipt with textContent, not innerHTML.");
      });
    } },
    { id: "T14", title: "Choosing Pickup hides the address box", run: function (h) {
      return h.run(mk({ method: "delivery" }), { noSubmit: true }).then(function () {
        return h.run({ method: "pickup" }, { noSubmit: true, keep: true });
      }).then(function (r) { return P(r.addrHidden === true, "When Pickup is selected, hide #addressBox (set its hidden property)."); });
    } },
    { id: "T15", title: "Choosing Delivery shows the address box", run: function (h) {
      return h.run(mk({ method: "delivery" }), { noSubmit: true }).then(function (r) {
        return P(r.addrHidden === false, "When Delivery is selected, #addressBox must be visible. Listen for the change event.");
      });
    } },
    { id: "T16", title: "The live total updates before you press Place order", run: function (h) {
      return h.run(mk({ item: 1, qty: 3 }), { noSubmit: true }).then(function (r1) {
        var want1 = h.p[0] * 3;
        if (!/PHP\s*(\d+)/.test(r1.live || "") || Number(/PHP\s*(\d+)/.exec(r1.live)[1]) !== want1)
          return P(false, "After choosing product 1 and quantity 3 (pickup) the live total should be PHP " + want1 + ". It showed: \"" + (r1.live || "(no #live element)") + "\"");
        var i = minIdx(h.p); if (h.p[i] >= 500) return P(true, "");
        return h.run(mk({ item: i + 1, qty: 1, method: "delivery" }), { noSubmit: true }).then(function (r2) {
          var want2 = h.p[i] + 40, m = /PHP\s*(\d+)/.exec(r2.live || "");
          return P(m && Number(m[1]) === want2, "With delivery under PHP 500 the live total should include the fee: PHP " + want2 + ". It showed: \"" + (r2.live || "") + "\"");
        });
      });
    } }
  ];

  var STEP_TESTS = {
    4: ["T1"],
    5: ["T1", "T4", "T5", "T6", "T7", "T8", "T10"],
    6: ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11"],
    7: ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11", "T14", "T15", "T16"],
    8: ["T1", "T12", "T13"],
    all: TESTS.map(function (t) { return t.id; })
  };

  function runTests(frame, ids, onEach) {
    return ready(frame).then(function (info) {
      if (!info) return { error: "The page could not be tested. Press Run first, and check for typing mistakes that stop the whole page." , results: [] };
      var h = {
        p: (info.prices || []).slice(),
        run: function (v, opts) {
          opts = opts || {};
          return send(frame, { __wf: "run", v: v, noSubmit: !!opts.noSubmit, keep: !!opts.keep }, 1500).then(function (r) {
            return r || { cls: "", text: "", hasMsg: false, hasForm: false, errors: ["timeout"], timeout: true };
          });
        }
      };
      if (!info.hasForm) return { error: "I cannot find <form id=\"orderForm\"> on the page.", results: [] };
      if (h.p.length < 1) return { error: "The product list (<select id=\"item\">) has no products with prices.", results: [] };
      var results = [];
      return TESTS.filter(function (t) { return ids.indexOf(t.id) >= 0; }).reduce(function (pr, t) {
        return pr.then(function () {
          return t.run(h).then(function (res) { return res; }, function (err) { return { ok: false, why: "The test crashed: " + err }; })
            .then(function (res) {
              var row = { id: t.id, title: t.title, ok: !!res.ok, skip: !!res.skip, why: res.why || "" };
              results.push(row); if (onEach) onEach(row);
            });
        });
      }, Promise.resolve()).then(function () { return { results: results, errors: info.errors || [] }; });
    });
  }

  return { wrap: wrap, harnessTag: HARNESS_TAG, tests: TESTS, stepTests: STEP_TESTS, runTests: runTests, ready: ready };
})();
