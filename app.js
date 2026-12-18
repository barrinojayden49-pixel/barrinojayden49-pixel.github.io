/* Barrinotek — Interactive Demos & Business Review Form */
(function () {
  'use strict';

  // 1. Mobile Navigation Toggle
  var navToggle = document.getElementById('nav-toggle');
  var headerNav = document.getElementById('header-nav');
  if (navToggle && headerNav) {
    navToggle.addEventListener('click', function () {
      var expanded = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!expanded));
      headerNav.classList.toggle('open', !expanded);
    });
    headerNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        headerNav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }


  // 3. Pre-fill Audit Request Offer dropdown from section CTAs
  var offerSelect = document.getElementById('req-offer');
  document.querySelectorAll('[data-prefill-offer]').forEach(function (el) {
    el.addEventListener('click', function () {
      if (offerSelect) {
        offerSelect.value = el.getAttribute('data-prefill-offer');
      }
    });
  });


  // 7. Offer D: Fictional HVAC AI Appointment Setter ("Buckeye Comfort HVAC — Illustrative Demo")
  var INITIAL_SLOTS = [
    { id: 'slot-0800', time: '8:00 AM – 10:00 AM', tech: 'Tech A', status: 'taken', owner: 'Existing Demo Customer' },
    { id: 'slot-1000', time: '10:00 AM – 12:00 PM', tech: 'Tech B', status: 'open', owner: null },
    { id: 'slot-1230', time: '12:30 PM – 2:30 PM', tech: 'Tech A', status: 'open', owner: null },
    { id: 'slot-1430', time: '2:30 PM – 4:30 PM', tech: 'Tech C', status: 'taken', owner: 'Existing Demo Customer' },
    { id: 'slot-1630', time: '4:30 PM – 6:30 PM', tech: 'Tech B', status: 'open', owner: null }
  ];

  var slots = [];
  var activeBooking = null; // { id, slotId, time, service }
  var pendingService = 'AC Cooling Inspection';
  var bookingCounter = 1042;

  var chatMessages = document.getElementById('hvac-messages');
  var chatForm = document.getElementById('hvac-chat-form');
  var chatInput = document.getElementById('hvac-input');
  var slotListEl = document.getElementById('hvac-slot-list');
  var handoffEl = document.getElementById('hvac-handoff');

  function appendChat(role, text, buttons) {
    if (!chatMessages) return;
    var wrap = document.createElement('div');
    wrap.className = 'msg ' + (role === 'user' ? 'msg-user' : role === 'alert' ? 'msg-alert' : 'msg-agent');
    if (role === 'agent' && /^(Confirmed|Rescheduled)/.test(text)) wrap.classList.add('msg-confirmed');

    var meta = document.createElement('div');
    meta.className = 'msg-meta';
    meta.textContent = role === 'user' ? 'Customer (Test)' : role === 'alert' ? 'Exception Handoff Triggered' : 'Buckeye Comfort HVAC · AI Demo Assistant';
    wrap.appendChild(meta);

    var body = document.createElement('div');
    body.textContent = text;
    wrap.appendChild(body);

    if (buttons && buttons.length) {
      var row = document.createElement('div');
      row.className = 'slot-btn-row';
      buttons.forEach(function (b) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = b.cls || 'btn-secondary btn-sm';
        btn.textContent = b.label;
        btn.addEventListener('click', b.onClick);
        row.appendChild(btn);
      });
      wrap.appendChild(row);
    }

    chatMessages.appendChild(wrap);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function renderSchedule() {
    if (!slotListEl) return;
    slotListEl.innerHTML = '';
    slots.forEach(function (s) {
      var row = document.createElement('div');
      row.className = 'slot-row' + (s.status === 'mine' ? ' mine highlight-confirm' : s.status === 'taken' ? ' taken' : '');

      var left = document.createElement('div');
      left.innerHTML = '<strong>' + s.time + '</strong> <span class="small">(' + s.tech + ')</span>';

      var right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '0.45rem';

      var badge = document.createElement('span');
      if (s.status === 'open') {
        badge.className = 'badge badge-ok';
        badge.textContent = 'Available';
        right.appendChild(badge);

        var bookBtn = document.createElement('button');
        bookBtn.type = 'button';
        bookBtn.className = 'btn-primary btn-sm';
        bookBtn.textContent = activeBooking ? 'Move here' : 'Book slot';
        bookBtn.setAttribute('data-book-slot', s.id);
        bookBtn.addEventListener('click', function () {
          if (activeBooking) {
            rescheduleToSlot(s.id);
          } else {
            attemptBookSlot(s.id);
          }
        });
        right.appendChild(bookBtn);
      } else if (s.status === 'mine') {
        badge.className = 'badge badge-ok';
        badge.textContent = 'Confirmed';
        right.appendChild(badge);

        var cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn-danger-outline btn-sm';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.setAttribute('data-cancel-booking', 'true');
        cancelBtn.addEventListener('click', cancelCurrentBooking);
        right.appendChild(cancelBtn);
      } else {
        badge.className = 'badge badge-neutral';
        badge.textContent = 'Booked';
        right.appendChild(badge);
      }

      row.appendChild(left);
      row.appendChild(right);
      slotListEl.appendChild(row);
    });
  }

  function setHandoffPanel(kind, title, lines) {
    if (!handoffEl) return;
    handoffEl.className = 'handoff-card' + (kind ? ' ' + kind : '');
    var html = '<strong>' + title + '</strong><ul style="margin:0.45rem 0 0;padding-left:1.15rem;">';
    lines.forEach(function (l) { html += '<li>' + l + '</li>'; });
    html += '</ul>';
    handoffEl.innerHTML = html;
  }

  function openSlotButtons() {
    return slots.filter(function (s) { return s.status === 'open'; }).map(function (s) {
      return {
        label: 'Book ' + s.time,
        cls: 'btn-secondary btn-sm',
        onClick: function () {
          if (activeBooking) {
            rescheduleToSlot(s.id);
          } else {
            attemptBookSlot(s.id);
          }
        }
      };
    });
  }

  function attemptBookSlot(slotId) {
    var slot = slots.find(function (s) { return s.id === slotId; });
    if (!slot) return;
    appendChat('user', 'Please book me for ' + slot.time + '.');

    if (slot.status !== 'open') {
      appendChat(
        'agent',
        'Double-booking prevented: ' + slot.time + ' is already reserved (' + slot.owner + '). No duplicate appointment was created. Here are the currently open demo windows:',
        openSlotButtons()
      );
      setHandoffPanel('', 'Double-Booking Guard Active (Test Data)', [
        'Attempted slot: ' + slot.time + ' (' + slot.tech + ') — already reserved.',
        'Action: Rejected reservation and offered verified open slots only.'
      ]);
      return;
    }

    if (activeBooking) {
      rescheduleToSlot(slotId);
      return;
    }

    slot.status = 'mine';
    slot.owner = 'Demo Homeowner';
    bookingCounter += 1;
    activeBooking = {
      id: 'DEMO-HVAC-' + bookingCounter,
      slotId: slot.id,
      time: slot.time,
      tech: slot.tech,
      service: pendingService
    };
    renderSchedule();

    appendChat(
      'agent',
      'Confirmed (test data only): ' + activeBooking.service + ' is reserved for Tomorrow, ' + slot.time + ' (' + slot.tech + '). Confirmation ID: ' + activeBooking.id + '. You can reschedule to another open slot or cancel below.',
      [
        { label: 'Reschedule', cls: 'btn-ghost btn-sm', onClick: promptReschedule },
        { label: 'Cancel appointment', cls: 'btn-danger-outline btn-sm', onClick: cancelCurrentBooking }
      ]
    );
    setHandoffPanel('confirmed', 'Confirmed Demo Reservation · ' + activeBooking.id, [
      'Service: ' + activeBooking.service,
      'Window: Tomorrow, ' + slot.time + ' (' + slot.tech + ')',
      'Mode: Illustrative test data — no real SMS, call, or calendar event sent.'
    ]);
  }

  function promptReschedule() {
    if (!activeBooking) {
      appendChat('agent', 'You do not have an active demo booking yet. Pick an open slot below to book first:', openSlotButtons());
      return;
    }
    var altButtons = slots.filter(function (s) { return s.status === 'open'; }).map(function (s) {
      return {
        label: 'Move to ' + s.time,
        cls: 'btn-secondary btn-sm',
        onClick: function () { rescheduleToSlot(s.id); }
      };
    });
    appendChat('user', 'I need to reschedule my appointment.');
    appendChat('agent', 'No problem. Your current demo slot is ' + activeBooking.time + '. Which open window would you like instead?', altButtons);
  }

  function rescheduleToSlot(newSlotId) {
    if (!activeBooking) {
      attemptBookSlot(newSlotId);
      return;
    }
    var oldSlot = slots.find(function (s) { return s.id === activeBooking.slotId; });
    var newSlot = slots.find(function (s) { return s.id === newSlotId; });
    if (!newSlot || newSlot.status !== 'open') {
      appendChat('agent', 'That slot is not open. Please choose another available window:', openSlotButtons());
      return;
    }
    var oldTime = oldSlot ? oldSlot.time : '';
    if (oldSlot) { oldSlot.status = 'open'; oldSlot.owner = null; }
    newSlot.status = 'mine';
    newSlot.owner = 'Demo Homeowner';
    activeBooking.slotId = newSlot.id;
    activeBooking.time = newSlot.time;
    activeBooking.tech = newSlot.tech;
    renderSchedule();

    appendChat('user', 'Move my booking to ' + newSlot.time + '.');
    appendChat('agent', 'Rescheduled (test data only): ' + activeBooking.id + ' moved from ' + oldTime + ' to ' + newSlot.time + ' (' + newSlot.tech + '). The old slot (' + oldTime + ') is now back open on the board.');
    setHandoffPanel('confirmed', 'Rescheduled Demo Reservation · ' + activeBooking.id, [
      'Service: ' + activeBooking.service,
      'New window: Tomorrow, ' + newSlot.time + ' (' + newSlot.tech + ')',
      'Released slot: ' + oldTime + ' is now Open again.'
    ]);
  }

  function cancelCurrentBooking() {
    if (!activeBooking) {
      appendChat('agent', 'There is no active demo booking to cancel right now.');
      return;
    }
    var oldSlot = slots.find(function (s) { return s.id === activeBooking.slotId; });
    var oldId = activeBooking.id;
    var oldTime = activeBooking.time;
    if (oldSlot) { oldSlot.status = 'open'; oldSlot.owner = null; }
    activeBooking = null;
    renderSchedule();

    appendChat('user', 'Please cancel my appointment.');
    appendChat('agent', 'Canceled (test data only): Reservation ' + oldId + ' (' + oldTime + ') has been removed and the slot is open again. Let me know if you want to book a different time.', openSlotButtons());
    setHandoffPanel('', 'Demo Reservation Canceled · ' + oldId, [
      'Released window: ' + oldTime + ' returned to Open status.',
      'No real cancellation notice was transmitted.'
    ]);
  }

  function handleHvacInput(rawText) {
    var text = rawText.trim();
    if (!text) return;
    var lower = text.toLowerCase();

    // Exception 1: Safety / Gas smell / Carbon Monoxide
    if (/(gas|smell|carbon monoxide|smoke|spark|fire|emergency|flood)/.test(lower)) {
      appendChat('user', text);
      appendChat(
        'alert',
        'SAFETY EXCEPTION HANDOFF: If you smell gas or suspect carbon monoxide, leave the building immediately and call 911 or your gas utility from outside. Automated booking has been paused and an urgent handoff summary was prepared for the human on-call dispatcher (test data only).'
      );
      setHandoffPanel('urgent', 'Human Dispatcher Handoff · PRIORITY: SAFETY', [
        'Trigger: Customer reported potential gas/safety hazard ("' + text + '").',
        'Auto-booking status: Paused immediately.',
        'Next action: On-call human dispatcher notified with full transcript (simulated).'
      ]);
      return;
    }

    // Exception 2: Complex commercial / multi-unit quote
    if (/(commercial|10-unit|10 unit|rooftop|bid|contract|warranty dispute|complaint)/.test(lower)) {
      appendChat('user', text);
      appendChat(
        'alert',
        'EXCEPTION HANDOFF: Multi-unit commercial bids and custom scopes require a human estimator. I have paused standard residential booking and routed your request summary to our senior estimator (test data only).'
      );
      setHandoffPanel('urgent', 'Human Estimator Handoff · PRIORITY: COMPLEX SCOPE', [
        'Trigger: Commercial / non-standard scope ("' + text + '").',
        'Auto-booking status: Paused; routed to human estimator queue.',
        'Summary attached: Customer request + contact callback requested (simulated).'
      ]);
      return;
    }

    // Cancel
    if (/cancel/.test(lower)) {
      cancelCurrentBooking();
      return;
    }

    // Reschedule
    if (/reschedule|move|change time/.test(lower)) {
      promptReschedule();
      return;
    }

    // Double-book test
    if (/8:00|8 am|double|taken|2:30/.test(lower)) {
      attemptBookSlot(lower.indexOf('2:30') !== -1 ? 'slot-1430' : 'slot-0800');
      return;
    }

    // Standard service inquiry -> Check availability -> Offer open slots
    appendChat('user', text);
    if (/furnace|heat|tune/.test(lower)) {
      pendingService = 'Furnace Tune-Up / Heating Check';
    } else if (/ac|cool|air/.test(lower)) {
      pendingService = 'AC Cooling Inspection';
    } else {
      pendingService = 'Residential HVAC Service Visit';
    }

    var openSlots = slots.filter(function (s) { return s.status === 'open'; });
    appendChat(
      'agent',
      'I am the Buckeye Comfort HVAC AI demo assistant (test data only). I checked tomorrow\'s live demo schedule for a ' + pendingService + ' and found ' + openSlots.length + ' open windows. Please select a time below:',
      openSlotButtons()
    );
  }

  function resetHvacDemo() {
    if (typeof clearGuide === 'function') clearGuide();
    var tb = document.getElementById('hvac-try');
    if (tb) { tb.disabled = false; tb.textContent = 'Try booking a job'; }
    slots = INITIAL_SLOTS.map(function (s) { return Object.assign({}, s); });
    activeBooking = null;
    pendingService = 'AC Cooling Inspection';
    if (typeof liveHistory !== 'undefined' && liveHistory) liveHistory.full = [];
    var bg = document.getElementById('hvac-chat-badge'); if (bg && typeof aiOffline !== 'undefined' && !aiOffline) bg.textContent = 'Live AI \u00b7 Sample data';
    if (chatMessages) chatMessages.innerHTML = '';
    renderSchedule();
    appendChat(
      'agent',
      'Welcome to Buckeye Comfort HVAC (Sample Demo Business — Columbus, OH). I am a live AI scheduling assistant using sample demo data, not a human dispatcher. Ask me anything, or press \u201cTry booking a job\u201d to watch a scripted booking.'
    );
    setHandoffPanel('', 'Live Demo State (Test Data Only)', [
      'No real messages, phone calls, or calendar events are created.',
      '5 technician windows loaded (2 pre-booked, 3 open).'
    ]);
  }

  // Guided "Try booking a job": customer asks -> availability check -> offers times -> picks first open slot -> confirmation highlighted
  var tryBtn = document.getElementById('hvac-try');
  var guideTimers = [];
  function clearGuide() { guideTimers.forEach(function (t) { clearTimeout(t); }); guideTimers = []; }
  function runGuidedBooking() {
    clearGuide();
    resetHvacDemo();
    if (tryBtn) { tryBtn.disabled = true; tryBtn.textContent = 'Booking in progress\u2026'; }
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var step = reduce ? 60 : 1100;
    guideTimers.push(setTimeout(function () { handleHvacInput('Hi, my AC stopped cooling upstairs. Can someone come out?'); }, step * 0.6));
    guideTimers.push(setTimeout(function () {
      var first = slots.filter(function (s) { return s.status === 'open'; })[0];
      if (first) attemptBookSlot(first.id);
      var conf = chatMessages && chatMessages.querySelector('.msg-confirmed');
      if (conf) conf.classList.add('pulse-confirm');
      var mine = slotListEl && slotListEl.querySelector('.slot-row.mine');
      if (mine) mine.classList.add('pulse-confirm');
      if (handoffEl) handoffEl.classList.add('pulse-confirm');
      if (tryBtn) { tryBtn.disabled = false; tryBtn.textContent = 'Replay booking demo'; }
    }, step * 2.2));
  }
  if (tryBtn) tryBtn.addEventListener('click', runGuidedBooking);

  if (chatForm && chatInput) {
    chatForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = chatInput.value.trim();
      if (!val) return;
      chatInput.value = '';
      liveFullSend(val);
    });
  }

  document.querySelectorAll('[data-hvac-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var val = btn.getAttribute('data-hvac-preset');
      if (val === '__reset__') {
        resetHvacDemo();
      } else {
        liveFullSend(val);
      }
    });
  });

  resetHvacDemo();


  // v5 short review form: client-side validation + on-page confirmation only (no backend connected)
  var auditForm = document.getElementById('audit-form');
  var auditStatus = document.getElementById('audit-status');
  var auditReceipt = document.getElementById('audit-receipt');
  window.__lastAuditReceipt = null;

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  // Production lead form: POST to the lead endpoint; mailto fallback on any error so no lead is lost.
  var LEAD_ENDPOINT = 'https://barrinotek-demo-ai.barrinojayden49.workers.dev/api/lead';
  var LEAD_MAILTO = 'mailto:barrinojayden49@gmail.com';
  if (auditForm) {
    var submitBtn = document.getElementById('form-submit');
    var submitLabel = submitBtn ? submitBtn.textContent : 'Request a Business Review';
    auditForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = {
        name: (auditForm.elements['name'].value || '').trim(),
        email: (auditForm.elements['email'].value || '').trim(),
        website: (auditForm.elements['website'].value || '').trim(),
        offer: (auditForm.elements['offer'].value || '').trim(),
        company_hp: auditForm.elements['company_hp'] ? (auditForm.elements['company_hp'].value || '') : ''
      };
      var missing = [];
      if (!data.name) missing.push('your name');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) missing.push('a valid work email');
      if (!data.website || !/^(https?:\/\/)?[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(data.website)) missing.push('your website');
      if (!data.offer) missing.push('what you want fixed');
      if (auditReceipt) auditReceipt.classList.remove('visible');
      if (missing.length) {
        auditStatus.className = 'status-msg error';
        auditStatus.textContent = 'Please add ' + missing.join(', ') + '.';
        return;
      }
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending your request...'; }
      auditStatus.className = 'status-msg';
      auditStatus.textContent = 'Sending your request...';
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
      fetch(LEAD_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; });
      }).then(function (res) {
        clearTimeout(timer);
        if (!res.ok || !res.body || res.body.ok !== true) throw new Error('lead failed ' + res.status);
        var refId = String(res.body.refId || '');
        auditStatus.className = 'status-msg ok';
        auditStatus.textContent = 'Request received \u2014 Jay will review your site and follow up by email.';
        if (auditReceipt) {
          auditReceipt.innerHTML = '<p><strong>Request received</strong> \u2014 Jay will review your site and follow up by email.' +
            (refId ? ' Reference ID: <span class="mono">' + escapeHtml(refId) + '</span>' : '') + '</p>';
          auditReceipt.classList.add('visible');
        }
        auditForm.reset();
      }).catch(function () {
        clearTimeout(timer);
        auditStatus.className = 'status-msg error';
        auditStatus.innerHTML = 'Sorry, your request could not be sent right now. Please email Jay directly at <a href="' + LEAD_MAILTO + '?subject=' +
          encodeURIComponent('Business Review request from ' + data.name) + '">' + 'barrinojayden49@gmail.com</a> so nothing gets lost.';
      }).then(function () {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = submitLabel; }
      });
    });
  }

  // ===== v6 hero mini demo (sample data) =====
  var hdChat = document.getElementById('hero-demo-chat');
  var hdRun = document.getElementById('hero-demo-run');
  var hdHandoff = document.getElementById('hero-demo-handoff');
  var hdTry = document.getElementById('hero-try-agent');
  var hdTimers = [];
  var hdMode = 'booking';
  function hdClear() { hdTimers.forEach(function (t) { clearTimeout(t); }); hdTimers = []; }
  function hdAdd(kind, who, html) {
    if (!hdChat) return;
    var d = document.createElement('div');
    d.className = 'v6-hd-msg ' + kind;
    d.innerHTML = (who ? '<span class="v6-who">' + who + '</span>' : '') + html;
    hdChat.appendChild(d);
    hdChat.scrollTop = hdChat.scrollHeight;
  }
  var HD_BOOKING = [
    ['customer', 'Customer', 'Hi, can I get a quote to replace my water heater?'],
    ['agent', 'AI agent &middot; qualifying question', 'Happy to help! Is it a standard tank water heater, or a tankless unit?'],
    ['customer', 'Customer', 'Standard 50-gallon tank. It started leaking this morning.'],
    ['agent', 'AI agent', 'Thanks. We have openings tomorrow at 10:00 AM or 1:00 PM for an on-site quote. Which works better?'],
    ['customer', 'Customer', '10:00 AM works.'],
    ['confirm', 'Booking confirmed &middot; sample', 'On-site quote for a 50-gallon tank water heater replacement, tomorrow at 10:00 AM. Confirmation #DEMO-2041.']
  ];
  var HD_HANDOFF = [
    ['customer', 'Customer', 'I smell gas near my furnace, and I also need a quote for 10 commercial rooftop units.'],
    ['agent', 'AI agent', 'If you smell gas, please leave the building and call 911 or your gas utility from outside. I\u2019m handing this to a team member now.'],
    ['handoff', 'Handed to a person &middot; sample summary', '<ul><li><strong>Priority:</strong> Urgent \u2014 reported gas smell</li><li><strong>Request:</strong> Safety concern plus commercial quote for 10 rooftop units</li><li><strong>Why a person:</strong> Safety issue and complex commercial bid</li><li><strong>Next step:</strong> On-call team member calls the customer back</li></ul>']
  ];
  function hdPlay(mode) {
    if (!hdChat) return;
    delete hdChat.dataset.live;
    hdClear();
    hdMode = mode;
    hdChat.innerHTML = '';
    if (hdHandoff) {
      hdHandoff.setAttribute('aria-pressed', mode === 'handoff' ? 'true' : 'false');
      hdHandoff.textContent = mode === 'handoff' ? 'Back to booking demo' : 'See human handoff';
    }
    var steps = mode === 'handoff' ? HD_HANDOFF : HD_BOOKING;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var gap = reduce ? 80 : 950;
    steps.forEach(function (s, i) {
      hdTimers.push(setTimeout(function () { hdAdd(s[0], s[1], s[2]); }, gap * (i + 1) * 0.8));
    });
  }
  function hdIdle() {
    if (!hdChat) return;
    hdClear();
    hdChat.innerHTML = '';
    hdAdd('customer', 'Customer', 'Hi, can I get a quote to replace my water heater?');
    var ol = document.createElement('ol');
    ol.className = 'v6-hd-preview';
    ol.innerHTML = '<li><span>1</span>Customer asks for a quote</li><li><span>2</span>AI agent asks one qualifying question</li><li><span>3</span>Booking confirmed — or handed to a person</li>';
    hdChat.appendChild(ol);
  }
  if (hdChat) {
    hdIdle();
    if (hdRun) hdRun.addEventListener('click', function () { hdPlay('booking'); });
    if (hdHandoff) hdHandoff.addEventListener('click', function () { hdPlay(hdMode === 'handoff' ? 'booking' : 'handoff'); });
    if (hdTry) hdTry.addEventListener('click', function () {
      var demo = document.getElementById('hero-demo');
      if (demo && window.innerWidth < 980) demo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (demo) { demo.classList.add('v6-focus'); setTimeout(function () { demo.classList.remove('v6-focus'); }, 1200); }
      var hi = document.getElementById('hero-live-input');
      var hf = document.getElementById('hero-live-form');
      if (window.innerWidth < 980 && hi) setTimeout(function () { hi.focus({ preventScroll: true }); }, 450);
      else if (hi) hi.focus({ preventScroll: true });
      if (hf) { hf.classList.add('v7-highlight'); setTimeout(function () { hf.classList.remove('v7-highlight'); }, 1800); }
    });
  }

  // ===== v6 break-even calculator (all outputs are estimates) =====
  var beIds = ['be-missed', 'be-recovered', 'be-close', 'be-profit', 'be-monthly', 'be-setup', 'be-months'];
  var beDefaults = { 'be-missed': 25, 'be-recovered': 30, 'be-close': 25, 'be-profit': 400, 'be-monthly': 450, 'be-setup': 1200, 'be-months': 12 };
  function beNum(id) {
    var el = document.getElementById(id);
    var v = el ? parseFloat(el.value) : NaN;
    if (!isFinite(v) || v < 0) v = 0;
    if ((id === 'be-recovered' || id === 'be-close') && v > 100) v = 100;
    return v;
  }
  function beMoney(n) {
    var sign = n < 0 ? '-' : '';
    return sign + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function beUpdate() {
    if (!document.getElementById('be-missed')) return;
    var missed = beNum('be-missed'), rec = beNum('be-recovered'), close = beNum('be-close');
    var profit = beNum('be-profit'), monthly = beNum('be-monthly'), setup = beNum('be-setup');
    var months = beNum('be-months');
    if (months < 1) months = 1;
    var totalCost = monthly + setup / months;
    var jobs = missed * (rec / 100) * (close / 100);
    var before = jobs * profit;
    var after = before - totalCost;
    var breakeven = profit > 0 ? totalCost / profit : null;
    document.getElementById('be-out-cost').textContent = beMoney(totalCost);
    document.getElementById('be-out-jobs').textContent = jobs.toFixed(1);
    document.getElementById('be-out-before').textContent = beMoney(before);
    var afterEl = document.getElementById('be-out-after');
    afterEl.textContent = beMoney(after);
    afterEl.closest('.v6-out').classList.toggle('negative', after < 0);
    document.getElementById('be-out-breakeven').textContent = breakeven === null ? 'Not possible (profit per job is $0)' : breakeven.toFixed(1);
    document.getElementById('be-months-label').textContent = String(months);
    document.getElementById('be-formula').textContent = 'Estimate: ' + missed + ' \u00d7 ' + rec + '% \u00d7 ' + close + '% = ' + jobs.toFixed(2) + ' extra jobs; ' + beMoney(monthly) + ' + ' + beMoney(setup) + ' \u00f7 ' + months + ' = ' + beMoney(totalCost) + ' total monthly cost.';
  }
  beIds.forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('input', beUpdate);
  });
  var beReset = document.getElementById('be-reset');
  if (beReset) beReset.addEventListener('click', function () {
    beIds.forEach(function (id) { var el = document.getElementById(id); if (el) el.value = beDefaults[id]; });
    beUpdate();
  });
  var beForm = document.getElementById('be-form');
  if (beForm) beForm.addEventListener('submit', function (e) { e.preventDefault(); });
  beUpdate();

  // ===== v7 live AI (Cloudflare Workers AI, $0 free tier, sample data only) =====
  var AI_ENDPOINT = 'https://barrinotek-demo-ai.barrinojayden49.workers.dev/api/chat';
  var liveHistory = { full: [], hero: [] };
  var liveBusy = false;
  var aiOffline = false;

  function schedulePayload() {
    return slots.map(function (s) { return { slotId: s.id, time: s.time, status: s.status }; });
  }
  function bookingPayload() {
    return activeBooking ? { id: activeBooking.id, slotId: activeBooking.slotId, time: activeBooking.time, service: activeBooking.service } : null;
  }
  function callLiveAI(message, channel) {
    var hist = liveHistory[channel].slice(-10);
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    var t0 = Date.now();
    return fetch(AI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: message, history: hist, schedule: schedulePayload(), activeBooking: bookingPayload() }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      data.clientLatencyMs = Date.now() - t0;
      if (!data || typeof data.reply !== 'string') throw new Error('bad payload');
      if (/^\s*[\{\[]/.test(data.reply) || /"(action|slotId)"\s*:/.test(data.reply)) data.reply = 'Thanks! Could you tell me a bit more about what you need?';
      return data;
    }, function (e) { clearTimeout(timer); throw e; });
  }
  function remember(channel, user, reply) {
    liveHistory[channel].push({ role: 'user', content: user });
    liveHistory[channel].push({ role: 'assistant', content: reply });
    if (liveHistory[channel].length > 20) liveHistory[channel] = liveHistory[channel].slice(-20);
  }

  function slotFromText(text) {
    var t = text.toLowerCase();
    if (/\b8(:00)?\s*(am)?\b/.test(t) && !/18/.test(t)) return 'slot-0800';
    if (/\b10(:00)?\s*(am)?\b/.test(t)) return 'slot-1000';
    if (/\b12:30\b|\b12\s*(pm|noon)?\b/.test(t)) return 'slot-1230';
    if (/\b2:30\b|\b2\s*pm\b|\b14:30\b/.test(t)) return 'slot-1430';
    if (/\b4:30\b|\b4\s*pm\b|\b16:30\b/.test(t)) return 'slot-1630';
    return null;
  }
  function findSlot(id) { return slots.find(function (s) { return s.id === id; }); }
  function openList() { return slots.filter(function (s) { return s.status === 'open'; }); }

  // Silent state changes (no extra chat echo); returns { ok, kind, text }
  function silentBook(slotId, service) {
    var slot = findSlot(slotId);
    if (!slot) return { ok: false, kind: 'missing' };
    if (slot.status !== 'open') return { ok: false, kind: 'blocked', slot: slot };
    if (activeBooking) return silentMove(slotId);
    slot.status = 'mine'; slot.owner = 'Demo Homeowner';
    bookingCounter += 1;
    activeBooking = { id: 'DEMO-HVAC-' + bookingCounter, slotId: slot.id, time: slot.time, tech: slot.tech, service: service || pendingService };
    renderSchedule();
    setHandoffPanel('confirmed', 'Confirmed Demo Reservation · ' + activeBooking.id, [
      'Service: ' + escapeHtml(activeBooking.service),
      'Window: Tomorrow, ' + slot.time + ' (' + slot.tech + ')',
      'Mode: Live AI demo on sample data — no real SMS, call, or calendar event sent.'
    ]);
    return { ok: true, kind: 'booked', slot: slot, id: activeBooking.id };
  }
  function silentMove(slotId) {
    if (!activeBooking) return silentBook(slotId);
    var newSlot = findSlot(slotId);
    if (!newSlot) return { ok: false, kind: 'missing' };
    if (newSlot.status === 'mine') return { ok: false, kind: 'same', slot: newSlot };
    if (newSlot.status !== 'open') return { ok: false, kind: 'blocked', slot: newSlot };
    var oldSlot = findSlot(activeBooking.slotId);
    var oldTime = oldSlot ? oldSlot.time : '';
    if (oldSlot) { oldSlot.status = 'open'; oldSlot.owner = null; }
    newSlot.status = 'mine'; newSlot.owner = 'Demo Homeowner';
    activeBooking.slotId = newSlot.id; activeBooking.time = newSlot.time; activeBooking.tech = newSlot.tech;
    renderSchedule();
    setHandoffPanel('confirmed', 'Rescheduled Demo Reservation · ' + activeBooking.id, [
      'New window: Tomorrow, ' + newSlot.time + ' (' + newSlot.tech + ')',
      'Released slot: ' + oldTime + ' is now Open again.'
    ]);
    return { ok: true, kind: 'moved', slot: newSlot, id: activeBooking.id, oldTime: oldTime };
  }
  function silentCancel() {
    if (!activeBooking) return { ok: false, kind: 'nobooking' };
    var oldSlot = findSlot(activeBooking.slotId);
    var oldId = activeBooking.id, oldTime = activeBooking.time;
    if (oldSlot) { oldSlot.status = 'open'; oldSlot.owner = null; }
    activeBooking = null;
    renderSchedule();
    setHandoffPanel('', 'Demo Reservation Canceled · ' + oldId, ['Released window: ' + oldTime + ' returned to Open status.', 'No real cancellation notice was transmitted.']);
    return { ok: true, kind: 'canceled', id: oldId, oldTime: oldTime };
  }
  function showHandoff(action, data, userText) {
    var h = data.handoff || {};
    if (action === 'handoff_safety') {
      setHandoffPanel('urgent', 'Human Dispatcher Handoff · PRIORITY: URGENT — SAFETY', [
        'Request: ' + escapeHtml(h.request || userText),
        'Why a person: ' + escapeHtml(h.whyHuman || 'Safety issue needs a person, not automated booking.'),
        'Auto-booking status: Paused immediately.',
        'Next step: ' + escapeHtml(h.nextStep || 'Customer leaves the building and calls 911 or the gas utility; on-call team member follows up.')
      ]);
    } else {
      setHandoffPanel('urgent', 'Human Estimator Handoff · PRIORITY: COMPLEX SCOPE', [
        'Request: ' + escapeHtml(h.request || userText),
        'Why a person: ' + escapeHtml(h.whyHuman || 'Commercial or complex request needs a human estimator.'),
        'Auto-booking status: Residential booking paused; routed to estimator.',
        'Next step: ' + escapeHtml(h.nextStep || 'Estimator follows up with the customer.')
      ]);
    }
  }

  // Returns { reply, kind, offerSlots }
  function applyLiveResult(userText, data) {
    var action = data.action || 'none';
    var reply = data.reply;
    var requested = slotFromText(userText);
    var reqSlot = requested ? findSlot(requested) : null;
    var wantsChange = /(book|take|schedule|slot|instead|move|reschedule|come|appointment|reserve|available)/.test(userText.toLowerCase());
    var out = { reply: reply, kind: 'agent', offerSlots: false };

    if (action === 'handoff_safety' || action === 'handoff_complex') {
      showHandoff(action, data, userText);
      out.kind = 'alert';
      if (action === 'handoff_safety' && !/911/.test(reply)) reply = 'If you smell gas or suspect a safety hazard, please leave the building immediately and call 911 or your gas utility from outside. ' + reply;
      out.reply = reply;
      return out;
    }
    // Local deterministic double-booking guard
    if (reqSlot && reqSlot.status === 'taken' && wantsChange && action !== 'cancel') {
      out.reply = reply + (/(already booked|double|not available|unavailable|taken)/i.test(reply) ? '' : ' Note: ' + reqSlot.time.split(' – ')[0] + ' is already booked, so I can\u2019t double-book it.') ;
      out.reply += ' Open windows: ' + openList().map(function (s) { return s.time; }).join(', ') + '.';
      out.offerSlots = true;
      setHandoffPanel('', 'Double-Booking Guard Active (Sample Data)', ['Requested slot: ' + reqSlot.time + ' — already booked.', 'Action: Blocked the duplicate booking and offered open slots only.']);
      return out;
    }
    if (action === 'book' || action === 'reschedule') {
      // Prefer the time the customer actually named over the model's slotId
      var target = (reqSlot ? requested : null) || data.slotId;
      if (!target) {
        var first = openList()[0];
        if (!data.slotId && /(next available|first available|earliest|any (open|available)|soonest)/.test(userText.toLowerCase()) && first) target = first.id;
      }
      if (!target) { out.offerSlots = openList().length > 0; return out; }
      if (data.service) pendingService = data.service;
      var res = action === 'reschedule' ? silentMove(target) : silentBook(target, data.service);
      if (res.ok && res.kind === 'booked') {
        out.reply = reply + ' \u2713 Confirmed (sample data): ' + res.slot.time + ' tomorrow. Confirmation ID: ' + res.id + '.';
        out.confirmed = true;
      } else if (res.ok && res.kind === 'moved') {
        out.reply = reply + ' \u2713 Rescheduled (sample data): ' + res.id + ' moved from ' + res.oldTime + ' to ' + res.slot.time + '.';
        out.confirmed = true;
      } else if (res.kind === 'blocked') {
        out.reply = reply + ' That time (' + res.slot.time + ') is already booked, so double-booking is blocked. Open windows: ' + openList().map(function (s) { return s.time; }).join(', ') + '.';
        out.offerSlots = true;
      } else if (res.kind === 'same') {
        out.reply = reply + ' You are already booked for ' + res.slot.time + '.';
      }
      return out;
    }
    if (action === 'cancel') {
      var c = silentCancel();
      out.reply = c.ok ? reply + ' \u2713 Canceled (sample data): ' + c.id + ' removed; ' + c.oldTime + ' is open again.' : reply;
      return out;
    }
    return out;
  }

  function liveFullSend(text) {
    text = (text || '').trim().slice(0, 500);
    if (!text || liveBusy) return;
    clearGuide();
    appendChat('user', text);
    liveBusy = true;
    var typing = document.createElement('div');
    typing.className = 'msg msg-agent msg-thinking';
    typing.id = 'hvac-thinking';
    typing.innerHTML = '<div class="msg-meta">Buckeye Comfort HVAC · AI Demo Assistant</div><div>Thinking...</div>';
    chatMessages.appendChild(typing);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    callLiveAI(text, 'full').then(function (data) {
      typing.remove(); liveBusy = false; aiOffline = false;
      var res = applyLiveResult(text, data);
      if (res.confirmed) res.reply = res.reply.replace(/\s*(I can|Let me|I'll)\s+(check|see|look)[^.?!]*[.?!]\s*/i, ' ').trim();
      appendChat(res.kind, res.reply, res.offerSlots ? openSlotButtons() : null);
      if (res.confirmed) { var c = chatMessages.querySelector('.msg:last-child'); if (c) c.classList.add('msg-confirmed'); }
      remember('full', text, res.reply);
      window.__lastLiveAI = data;
    }).catch(function () {
      typing.remove(); liveBusy = false; aiOffline = true;
      var badge = document.getElementById('hvac-chat-badge');
      if (badge) badge.textContent = 'Offline mode · Sample data';
      appendChat('agent', 'Offline mode: the live AI service could not be reached, so this reply comes from the built-in sample script.');
      chatMessages.lastChild.classList.add('msg-offline');
      handleHvacInput(text);
    });
  }

  // Hero live chat
  var heroForm = document.getElementById('hero-live-form');
  var heroInput = document.getElementById('hero-live-input');
  var heroBusy = false;
  function heroText(kind, who, text) {
    hdClear();
    var d = document.createElement('div');
    d.className = 'v6-hd-msg ' + kind;
    var w = document.createElement('span'); w.className = 'v6-who'; w.textContent = who;
    d.appendChild(w);
    var b = document.createElement('span'); b.textContent = text;
    d.appendChild(b);
    hdChat.appendChild(d);
    hdChat.scrollTop = hdChat.scrollHeight;
    return d;
  }
  function heroSlotButtons(container) {
    var row = document.createElement('div'); row.className = 'v7-slot-btns';
    openList().forEach(function (s) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'btn-secondary btn-sm';
      btn.textContent = (activeBooking ? 'Move to ' : 'Book ') + s.time.split(' – ')[0];
      btn.addEventListener('click', function () {
        var r = activeBooking ? silentMove(s.id) : silentBook(s.id);
        if (r.ok) {
          var d = heroText('confirm', 'Booking confirmed · sample', (r.kind === 'moved' ? 'Moved to ' : 'Reserved ') + r.slot.time + ' tomorrow. Confirmation ID: ' + r.id + '.');
          d.querySelector('.v6-who').insertAdjacentHTML('afterend', '');
        }
      });
      row.appendChild(btn);
    });
    container.appendChild(row);
  }
  function heroLiveSend(text) {
    text = (text || '').trim().slice(0, 500);
    if (!text || heroBusy || !hdChat) return;
    hdClear();
    if (!hdChat.dataset.live) { hdChat.innerHTML = ''; hdChat.dataset.live = '1'; }
    if (hdChat.children.length > 6) { while (hdChat.children.length > 4) hdChat.removeChild(hdChat.firstChild); }
    heroText('customer', 'You', text);
    var thinking = heroText('thinking', 'AI agent', 'Thinking...');
    heroBusy = true;
    callLiveAI(text, 'hero').then(function (data) {
      thinking.remove(); heroBusy = false;
      var res = applyLiveResult(text, data);
      var kind = res.kind === 'alert' ? (data.action === 'handoff_safety' ? 'alert' : 'handoff') : res.confirmed ? 'confirm' : 'agent';
      if (res.confirmed) res.reply = res.reply.replace(/\s*(I can|Let me|I'll)\s+(check|see|look)[^.?!]*[.?!]\s*/i, ' ').trim();
      var d = heroText(kind, res.confirmed ? 'AI agent · booking confirmed · sample' : 'AI agent · live', res.reply);
      if (res.offerSlots) heroSlotButtons(d);
      if (data.action === 'handoff_safety' || data.action === 'handoff_complex') {
        var h = data.handoff || {};
        var hd = document.createElement('div');
        hd.className = 'v6-hd-msg handoff';
        hd.innerHTML = '<span class="v6-who">Handed to a person · sample summary</span><ul><li><strong>Priority:</strong> ' + escapeHtml(h.priority || (data.action === 'handoff_safety' ? 'Urgent — safety' : 'Complex scope')) + '</li><li><strong>Request:</strong> ' + escapeHtml(h.request || text) + '</li><li><strong>Why a person:</strong> ' + escapeHtml(h.whyHuman || 'Needs a team member') + '</li><li><strong>Next step:</strong> ' + escapeHtml(h.nextStep || 'Team member follows up') + '</li></ul>';
        hdChat.appendChild(hd);
      }
      hdChat.scrollTop = hdChat.scrollHeight;
      remember('hero', text, res.reply);
    }).catch(function () {
      thinking.remove(); heroBusy = false;
      heroText('offline', 'Offline mode', 'The live AI service could not be reached. Please try again shortly, or use the full demo below.');
    });
  }
  if (heroForm && heroInput) {
    heroForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = heroInput.value; heroInput.value = '';
      heroLiveSend(v);
    });
  }

})();
