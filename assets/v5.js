/* SharpBid V5: the small interactions on the homepage and the plans page. */
(function () {
  "use strict";
  var all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* pick a quantity, see where it was measured */
  var sheet = document.getElementById("sheet");
  if (sheet) {
    var rows = all("tbody tr", sheet), marks = all("g[data-k]", sheet), picked = null;
    var show = function (k) {
      sheet.classList.toggle("picking", !!k);
      rows.concat(marks).forEach(function (n) { n.classList.toggle("on", n.getAttribute("data-k") === k); });
    };
    rows.forEach(function (row) {
      var k = row.getAttribute("data-k"), b = row.querySelector("button");
      b.addEventListener("click", function () {
        picked = picked === k ? null : k;
        rows.forEach(function (r) { r.querySelector("button").setAttribute("aria-pressed", String(r.getAttribute("data-k") === picked)); });
        show(picked);
      });
      row.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") show(k); });
      row.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") show(picked); });
    });
  }

  /* type a rate, the workbook prices itself */
  var rates = document.getElementById("rates");
  if (rates) {
    var money = function (n) { return "$" + Math.round(n).toLocaleString("en-CA"); };
    rates.addEventListener("input", function (e) {
      var clean = e.target.value.replace(/[^0-9.]/g, "").slice(0, 7);
      if (clean !== e.target.value) e.target.value = clean;
      var sum = 0;
      all("tbody tr", rates).forEach(function (tr) {
        var line = (parseFloat(tr.querySelector("input").value) || 0) * +tr.getAttribute("data-qty");
        tr.querySelector("td:last-child").textContent = money(line);
        sum += line;
      });
      document.getElementById("rates-total").textContent = money(sum);
    });
  }

  /* plans: the picker, the example month and the question by the form move together */
  var plans = all("[data-plan-pick]");
  if (plans.length) {
    var bids = all(".month li"), note = document.getElementById("month-note"), fit = document.getElementById("fit");
    var volumes = all("input[name=tenders_per_month]");
    var choose = function (i) {
      plans.forEach(function (b, n) { b.setAttribute("aria-pressed", String(n === i)); });
      all(".plan-detail").forEach(function (d, n) { d.classList.toggle("on", n === i); });
      var count = +plans[i].getAttribute("data-count");
      bids.forEach(function (li, n) { li.classList.toggle("out", n >= count); });
      note.textContent = count >= bids.length
        ? "Six tenders priced in a month. All six are inside the plan."
        : count + " of these six are inside the plan. The faded ones would be extra, at $120 an hour.";
    };
    plans.forEach(function (b, i) { b.addEventListener("click", function () { choose(i); }); });
    volumes.forEach(function (v, i) {
      v.addEventListener("change", function () { choose(i); fit.textContent = v.getAttribute("data-fit"); });
    });
  }
})();
