/* SharpBid: drawing upload for the quote form (pages with <form data-upload>).
   site.js still owns sending the request; this file plugs into it through
   three hooks on the form: sbPrepare (upload first), sbFail and sbDone.
   Files go from the browser straight to private storage. */
(function () {
  "use strict";
  var form = document.getElementById("quote-form");
  if (!form || !form.hasAttribute("data-upload") || !window.XMLHttpRequest || !window.fetch) return;

  var MB = 1024 * 1024;
  var MAX_FILES = 20, MAX_FILE = 500 * MB, MAX_TOTAL = 1024 * MB;
  var TYPES = /\.(pdf|zip|7z|rar|dwg|dxf|dwf|dwfx|rvt|ifc|skp|png|jpe?g|heic|webp|tiff?|xlsx?|csv|docx?|xml|txt)$/i;
  var STALL_MS = 45000;

  var $ = function (id) { return document.getElementById(id); };
  var input = $("q-files"), list = $("file-list"), errorBox = $("send-error");
  var drop = form.querySelector(".drop"), button = form.querySelector("button[type=submit]");
  var linkToggle = $("linkToggle"), linkField = $("link-field");
  var items = [];          /* { file, row, state, link } */
  var ticket = null;       /* the reference and receipt from the server */
  var sendLabel = button.textContent;
  var skipMissing = false; /* visitor chose to send without the files that failed */
  var busy = false;

  function size(b) {
    if (b >= 1024 * MB) return (b / 1024 / MB).toFixed(1) + " GB";
    if (b >= MB) return (b / MB).toFixed(b < 10 * MB ? 1 : 0) + " MB";
    return Math.max(1, Math.round(b / 1024)) + " KB";
  }
  function track(name, params) {
    try { if (typeof window.gtag === "function") window.gtag("event", name, params); } catch (e) { /* never break the form */ }
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  /* ---------- messages ---------- */
  function showError(text, action, onAction) {
    errorBox.textContent = text;
    if (action) {
      var b = el("button", "textlink", action);
      b.type = "button";
      b.addEventListener("click", onAction);
      errorBox.appendChild(document.createElement("br"));
      errorBox.appendChild(b);
    }
    errorBox.hidden = false;
  }
  function clearError() { errorBox.hidden = true; errorBox.textContent = ""; }

  /* ---------- choosing files ---------- */
  function openLink(focus) {
    linkField.classList.add("open");
    linkToggle.setAttribute("aria-expanded", "true");
    linkToggle.hidden = true;
    if (focus) $("q-drawings").focus();
  }
  linkToggle.addEventListener("click", function () { openLink(true); });

  function setState(it, state, text) {
    it.state = state;
    it.label.textContent = text;
    it.label.className = "fstate" + (state === "failed" ? " bad" : "");
  }
  function add(files) {
    clearError();
    var refused = [];
    Array.prototype.forEach.call(files, function (f) {
      if (items.some(function (it) { return it.file.name === f.name && it.file.size === f.size; })) return;
      var total = items.reduce(function (s, it) { return s + it.file.size; }, 0) + f.size;
      if (!TYPES.test(f.name)) return refused.push(f.name + " is not a file type we can open. Zip it, or save it as PDF.");
      if (!f.size) return refused.push(f.name + " is empty.");
      if (f.size > MAX_FILE) return refused.push(f.name + " is " + size(f.size) + ". The limit is 500 MB a file, so please paste a link instead.");
      if (items.length >= MAX_FILES) return refused.push("That is more than " + MAX_FILES + " files. Please zip them.");
      if (total > MAX_TOTAL) return refused.push("Together these are over 1 GB. Please paste a link instead.");
      var row = el("li"), name = el("span", "fname", f.name), label = el("span", "fstate", size(f.size));
      var remove = el("button", "", "Remove"), bar = el("span", "bar");
      name.title = f.name;
      remove.type = "button";
      remove.setAttribute("aria-label", "Remove " + f.name);
      row.appendChild(name); row.appendChild(label); row.appendChild(remove); row.appendChild(bar);
      var it = { file: f, row: row, label: label, bar: bar, remove: remove, state: "waiting", link: "" };
      remove.addEventListener("click", function () {
        var at = items.indexOf(it);
        items.splice(at, 1);
        list.removeChild(row);
        ticket = null;
        clearError();
        (items[at] ? items[at].remove : input).focus();
      });
      items.push(it);
      list.appendChild(row);
      ticket = null; /* a changed list needs new upload addresses */
    });
    input.value = "";
    if (refused.length) showError(refused[0]);
  }
  input.addEventListener("change", function () { add(input.files); });

  ["dragenter", "dragover"].forEach(function (n) {
    drop.addEventListener(n, function (e) { e.preventDefault(); if (!busy) drop.classList.add("over"); });
  });
  ["dragleave", "drop"].forEach(function (n) {
    drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.remove("over"); });
  });
  drop.addEventListener("drop", function (e) { if (!busy && e.dataTransfer) add(e.dataTransfer.files); });
  /* a file dropped beside the box must not replace the page */
  ["dragover", "drop"].forEach(function (n) {
    window.addEventListener(n, function (e) { if (!drop.contains(e.target)) e.preventDefault(); });
  });

  /* a live page with no storage behind it offers the link field, not a dead box */
  fetch("/api/uploads").then(function (r) { return r.ok ? r.json() : null; }).then(function (s) {
    if (s && s.live && !s.ready && !items.length) { form.classList.add("no-upload"); openLink(false); }
  }).catch(function () { /* checked again when the form is sent */ });

  /* ---------- uploading ---------- */
  function put(url, it) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest(), timer;
      var alive = function () {
        clearTimeout(timer);
        timer = setTimeout(function () { x.abort(); }, STALL_MS);
      };
      x.open("PUT", url);
      x.setRequestHeader("Content-Type", "application/octet-stream");
      x.upload.onprogress = function (e) {
        alive();
        if (!e.lengthComputable) return;
        it.sent = e.loaded;
        var pc = Math.min(99, Math.floor(e.loaded / e.total * 100));
        it.bar.style.width = pc + "%";
        it.label.textContent = pc + "% of " + size(it.file.size);
        total();
      };
      x.onload = function () {
        clearTimeout(timer);
        if (x.status >= 200 && x.status < 300) return resolve();
        reject({ retry: x.status >= 500 || x.status === 429 });
      };
      x.onerror = x.onabort = function () { clearTimeout(timer); reject({ retry: true }); };
      alive();
      x.send(it.file);
    });
  }
  function total() {
    var sum = 0, sent = 0;
    items.forEach(function (it) { sum += it.file.size; sent += it.state === "done" ? it.file.size : (it.sent || 0); });
    button.textContent = "Uploading " + Math.min(99, Math.floor(sent / sum * 100)) + "%";
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function send(it, address, tries) {
    setState(it, "sending", "Starting");
    return put(address.put, it).then(function () {
      it.link = address.link;
      it.bar.style.width = "100%";
      setState(it, "done", size(it.file.size) + ", sent");
    }, function (why) {
      it.sent = 0;
      it.bar.style.width = "0";
      if (why.retry && tries < 3) return wait(tries * 1500).then(function () { return send(it, address, tries + 1); });
      setState(it, "failed", "Did not go through");
    });
  }
  /* two at a time: quicker than one, without starving a slow connection */
  function sendAll() {
    var queue = [];
    items.forEach(function (it, i) { if (it.state !== "done") queue.push([it, ticket.files[i]]); });
    var next = function () {
      var job = queue.shift();
      return job ? send(job[0], job[1], 1).then(next) : Promise.resolve();
    };
    return Promise.all([next(), next()]);
  }
  function getTicket() {
    if (ticket && Date.now() - ticket.at < 5 * 3600 * 1000) return Promise.resolve(ticket);
    var timeout = new Promise(function (_, no) { setTimeout(function () { no(new Error("timeout")); }, items.length ? 15000 : 5000); });
    return Promise.race([timeout, fetch("/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ files: items.map(function (it) { return { name: it.file.name, size: it.file.size }; }) }),
    })]).then(function (r) {
      if (!r.ok) throw new Error("ticket " + r.status);
      return r.json();
    }).then(function (t) {
      t.at = Date.now();
      ticket = t; /* files already stored keep their links */
      return t;
    });
  }

  function lock(on) {
    busy = on;
    input.disabled = on;
    items.forEach(function (it) { it.remove.hidden = on; });
  }
  window.addEventListener("beforeunload", function (e) { if (busy) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- hooks used by site.js ---------- */
  form.sbPrepare = function (data) {
    clearError();
    if (!data._gotcha) delete data._gotcha;
    lock(true);
    var unavailable = false;
    return getTicket().then(function (t) {
      if (!items.length) return;
      if (!t.ready) { unavailable = true; return; }
      return sendAll();
    }, function () {
      ticket = null;
      unavailable = items.length > 0;
    }).then(function () {
      var done = items.filter(function (it) { return it.state === "done"; });
      var missing = items.filter(function (it) { return it.state !== "done"; });
      if (missing.length && !unavailable && !skipMissing) {
        track("drawings_upload_failed", { files: missing.length, form_page: location.pathname });
        throw { upload: true, missing: missing.length, all: items.length };
      }
      if (ticket) data.reference = ticket.ref;
      done.forEach(function (it, i) { data["file_" + (i + 1)] = it.file.name + " (" + size(it.file.size) + ") " + it.link; });
      if (missing.length) {
        data.files_not_received = missing.map(function (it) { return it.file.name + " (" + size(it.file.size) + ")"; }).join(", ");
      }
      if (data._subject) {
        if (done.length) data._subject += ", " + done.length + (done.length === 1 ? " file" : " files");
        if (ticket) data._subject += ", " + ticket.ref;
      }
      form.sbResult = { done: done, missing: missing, preview: unavailable && !!ticket && !ticket.live };
      button.textContent = "Sending";
    });
  };

  form.sbFail = function (why) {
    lock(false);
    if (why && why.upload) {
      showError(
        (why.missing === why.all ? "The upload did not go through." : why.missing + " of " + why.all + " files did not go through.") + " Check your connection and press " + sendLabel + " to try again.",
        "Send my request now and email the files",
        function () { skipMissing = true; form.requestSubmit ? form.requestSubmit() : button.click(); }
      );
    } else {
      showError("Your request did not go through. Please try again, or email the drawings to info@sharpbid.ca.");
    }
  };

  form.sbDone = function (data) {
    var r = form.sbResult || { done: [], missing: [] };
    lock(false);
    var card = form.closest(".send");
    if (card) card.classList.add("is-sent");
    if (r.done.length) {
      track("drawings_upload", {
        files: r.done.length,
        megabytes: Math.round(r.done.reduce(function (s, it) { return s + it.file.size; }, 0) / MB),
        trade: data.trade || "",
        form_page: location.pathname
      });
    }
    if (data.reference) {
      $("received-ref").hidden = false;
      $("received-ref").querySelector("strong").textContent = data.reference;
      $("received-mail").href += "?subject=" + encodeURIComponent("More drawings, " + data.reference);
    }
    $("received-email").textContent = data.email;
    r.done.forEach(function (it) {
      var li = el("li");
      li.appendChild(el("span", "fname", it.file.name));
      li.appendChild(el("span", "fstate", size(it.file.size)));
      $("received-files").appendChild(li);
    });
    var warn = $("received-warn");
    if (r.preview) {
      warn.textContent = "This is a review copy. File storage is not connected yet, so your files stayed on your computer.";
    } else if (r.missing.length) {
      warn.textContent = "We have your request, but not " + (r.missing.length === 1 ? "the file " + r.missing[0].file.name : r.missing.length + " of the files") + ". Please email " + (r.missing.length === 1 ? "it" : "them") + " to info@sharpbid.ca" + (data.reference ? " with " + data.reference + " in the subject." : ".");
    } else if (!r.done.length && !data.drawings_link) {
      warn.textContent = "We still need the drawings. Please email them to info@sharpbid.ca" + (data.reference ? " with " + data.reference + " in the subject." : ".");
    }
    warn.hidden = !warn.textContent;
    $("received-title").focus({ preventScroll: true });
    $("received").scrollIntoView({ block: "nearest" });

    if (ticket && ticket.receipt) {
      fetch("/api/received", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: data.email, trade: data.trade, ref: ticket.ref, receipt: ticket.receipt, files: r.done.length, link: !!data.drawings_link }),
        keepalive: true
      }).then(function (res) { return res.json(); }).then(function (s) {
        if (!s.sent) return;
        $("received-next").appendChild(document.createTextNode(" We have emailed you a copy of this."));
      }).catch(function () { /* the note on the page already says it */ });
    }
  };
})();
