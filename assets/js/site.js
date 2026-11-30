(function () {
  "use strict";
  var doc = document.documentElement;
  doc.classList.add("js");

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* Header border on scroll */
  var header = document.querySelector(".site-header");
  var onScroll = function () {
    if (header) header.classList.toggle("scrolled", window.scrollY > 8);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Mobile menu */
  var toggle = document.querySelector(".nav-toggle");
  var menu = document.getElementById("nav-menu");
  var closeMenu = function () {
    if (!toggle || !menu) return;
    toggle.setAttribute("aria-expanded", "false");
    toggle.querySelector(".nav-toggle-label").textContent = "Menu";
    menu.classList.remove("open");
    document.body.style.overflow = "";
  };
  if (toggle && menu) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.querySelector(".nav-toggle-label").textContent = open ? "Menu" : "Close";
      menu.classList.toggle("open", !open);
      document.body.style.overflow = open ? "" : "hidden";
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeMenu();
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 860) closeMenu();
    });
  }

  /* Reveal on scroll */
  var reveals = document.querySelectorAll(".reveal");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!("IntersectionObserver" in window) || reduce) {
    reveals.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  /* Active nav link */
  var links = document.querySelectorAll('.nav-menu a[href^="#"]:not(.btn)');
  var sections = [];
  links.forEach(function (a) {
    var id = a.getAttribute("href").slice(1);
    var el = id === "top" ? document.querySelector(".hero") : document.getElementById(id);
    if (el) sections.push({ link: a, el: el });
  });
  if ("IntersectionObserver" in window && sections.length) {
    var navIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        sections.forEach(function (s) {
          s.link.classList.toggle("active", s.el === entry.target);
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach(function (s) { navIo.observe(s.el); });
  }

  /* Contact form */
  var form = document.getElementById("contact-form");
  if (!form) return;
  var loadedAt = Date.now();
  var status = document.getElementById("form-status");
  var button = form.querySelector('button[type="submit"]');
  var endpoint = "https://formsubmit.co/ajax/f1d4b12b7b4656006d9dcedf8dd71eed";
  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var fields = {
    name: { el: form.elements.name, err: document.getElementById("f-name-err"), test: function (v) { return v.length > 0; } },
    email: { el: form.elements.email, err: document.getElementById("f-email-err"), test: function (v) { return emailRe.test(v); } },
    message: { el: form.elements.message, err: document.getElementById("f-message-err"), test: function (v) { return v.length >= 5; } }
  };

  var setError = function (f, bad) {
    var wrap = f.el.closest(".field");
    wrap.classList.toggle("invalid", bad);
    f.err.hidden = !bad;
    if (bad) {
      f.el.setAttribute("aria-invalid", "true");
      f.el.setAttribute("aria-describedby", f.err.id);
    } else {
      f.el.removeAttribute("aria-invalid");
      f.el.removeAttribute("aria-describedby");
    }
  };

  Object.keys(fields).forEach(function (k) {
    var f = fields[k];
    f.el.addEventListener("blur", function () {
      if (f.el.value.trim() !== "") setError(f, !f.test(f.el.value.trim()));
    });
    f.el.addEventListener("input", function () {
      if (f.el.closest(".field").classList.contains("invalid") && f.test(f.el.value.trim())) setError(f, false);
    });
  });

  var showStatus = function (msg, kind) {
    status.textContent = msg;
    status.className = "form-status " + kind;
    status.focus();
  };

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var firstBad = null;
    Object.keys(fields).forEach(function (k) {
      var f = fields[k];
      var bad = !f.test(f.el.value.trim());
      setError(f, bad);
      if (bad && !firstBad) firstBad = f.el;
    });
    if (firstBad) { firstBad.focus(); return; }

    /* Quietly ignore likely bots: honeypot filled, or submitted implausibly fast */
    if (form.elements._honey.value || Date.now() - loadedAt < 2500) {
      form.reset();
      showStatus("Thank you. Your message has been sent, and I'll reply by email.", "ok");
      return;
    }

    var name = form.elements.name.value.trim();
    var business = form.elements.business.value.trim();
    var payload = {
      name: name,
      business: business || "(not given)",
      email: form.elements.email.value.trim(),
      message: form.elements.message.value.trim(),
      _subject: "Website inquiry: " + name + (business ? " (" + business + ")" : ""),
      _replyto: form.elements.email.value.trim(),
      _template: "table",
      _captcha: "false",
      _honey: ""
    };

    button.disabled = true;
    var label = button.textContent;
    button.textContent = "Sending\u2026";
    status.textContent = "";
    status.className = "form-status";

    var slowTimer = setTimeout(function () {
      status.textContent = "Still sending. This can take up to a minute, so please keep this page open.";
      status.className = "form-status";
    }, 6000);
    var controller = "AbortController" in window ? new AbortController() : null;
    var abortTimer = controller ? setTimeout(function () { controller.abort(); }, 120000) : null;

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || data.success === false || data.success === "false") throw new Error(data.message || "Request failed");
          return data;
        });
      })
      .then(function () {
        clearTimeout(slowTimer);
        form.reset();
        showStatus("Thank you. Your message has been sent, and I'll reply by email.", "ok");
      })
      .catch(function () {
        clearTimeout(slowTimer);
        showStatus("Sorry, something went wrong sending your message. Please try again, or email me directly at barrinojayden49@gmail.com.", "err");
      })
      .then(function () {
        clearTimeout(slowTimer);
        if (abortTimer) clearTimeout(abortTimer);
        button.disabled = false;
        button.textContent = label;
      });
  });
})();
