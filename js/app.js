(function () {
  "use strict";

  /* =========================================================
     1. Scenario Data (Genuine Everyday Human Speech)
  ========================================================= */
  const SCENARIOS = {
    slack: {
      context: "in #design-eng",
      durationSec: 7,
      durationLabel: "0:07",
      spokenHtml:
        'Hey Sam, <span class="spoken-cut">uh,</span> quick update on <span class="spoken-cut">the billing flow—actually wait, make that</span> the checkout page. I pushed the fix for the Safari scroll bug, <span class="spoken-cut">and yeah,</span> we can ship it tomorrow morning once Hannah signs off.',
      outputs: {
        verbatim:
          "Hey Sam, quick update on the billing flow—actually wait, make that the checkout page. I pushed the fix for the Safari scroll bug, and we can ship it tomorrow morning once Hannah signs off.",
        natural:
          "Hey Sam, quick update on the checkout page. I pushed the fix for the Safari scroll bug — we can ship it tomorrow morning once Hannah signs off.",
        concise:
          "Quick checkout update: pushed the Safari scroll fix. Ready to ship tomorrow morning once Hannah signs off."
      }
    },
    mail: {
      context: "in Mail · Re: Vendor agreement",
      durationSec: 9,
      durationLabel: "0:09",
      spokenHtml:
        'Hi Claire, thanks for sending over the revised agreement. <span class="spoken-cut">Um,</span> our legal team looked through section four and everything looks good, <span class="spoken-cut">except, sorry,</span> we just need the renewal notice bumped from thirty days to sixty days. Let me know once that\'s updated and I\'ll sign today.',
      outputs: {
        verbatim:
          "Hi Claire, thanks for sending over the revised agreement. Our legal team looked through section 4 and everything looks good, except we just need the renewal notice bumped from 30 days to 60 days. Let me know once that's updated and I'll sign today.",
        natural:
          "Hi Claire,\n\nThanks for sending over the revised agreement. Legal reviewed section 4 and everything looks good — we just need the renewal notice extended from 30 to 60 days.\n\nLet me know once that's updated and I'll sign today.",
        concise:
          "Hi Claire,\n\nLegal cleared the agreement pending one edit in section 4: please extend the renewal notice from 30 to 60 days. Happy to sign once updated."
      }
    },
    linear: {
      context: "in Linear · ENG-418",
      durationSec: 8,
      durationLabel: "0:08",
      spokenHtml:
        'I reproduced the stale sidebar count on mobile Safari. <span class="spoken-cut">Basically</span> when a workspace switches, <span class="spoken-cut">uh,</span> the local cache key isn\'t scoped to <span class="spoken-cut">the org ID, wait no,</span> the team ID. I\'ll open a patch to key it by team ID and add a regression check before Friday.',
      outputs: {
        verbatim:
          "I reproduced the stale sidebar count on mobile Safari. Basically when a workspace switches, the local cache key isn't scoped to the org ID—wait no, the team ID. I'll open a patch to key it by team ID and add a regression check before Friday.",
        natural:
          "Reproduced the stale sidebar count on mobile Safari. When switching workspaces, the local cache key isn't scoped to the team ID. Opening a patch to key it by team ID with a regression check before Friday.",
        concise:
          "Root cause: local cache key isn't scoped by team ID on workspace switch (reproduced on mobile Safari). Patch and regression check incoming before Friday."
      }
    }
  };

  /* =========================================================
     2. Client-Side Speech Cleanup Engine (Natural, Zero AI Slop)
  ========================================================= */
  function cleanSpeech(raw, mode) {
    let text = (raw || "").trim();
    if (!text) return "";

    if (mode === "verbatim") {
      text = text.replace(/\s+/g, " ");
      text = text.charAt(0).toUpperCase() + text.slice(1);
      if (!/[.!?]$/.test(text)) text += ".";
      return text;
    }

    // Handle natural self-corrections like "Tuesday wait no Thursday" or "X actually make that Y"
    text = text.replace(
      /\b(\S+)\s*[,\-—]?\s*(?:actually\s+wait|wait\s+no|actually|sorry|I\s+mean)[,\s]+(?:make\s+that\s+)?/gi,
      ""
    );

    // Strip pure spoken fillers without altering vocabulary or tone
    text = text.replace(/\b(?:uh+|um+|erm+|hmm+|you know|like,?|basically,?|and yeah,?)\b/gi, "");

    // Normalize whitespace & punctuation spacing
    text = text
      .replace(/\s+,/g, ",")
      .replace(/,\s*,+/g, ",")
      .replace(/\s{2,}/g, " ")
      .replace(/^[,.\s]+/, "")
      .trim();

    if (mode === "concise") {
      text = text
        .replace(/\bI just wanted to say that\s+/gi, "")
        .replace(/\bI think we can probably\s+/gi, "We can ")
        .replace(/\bjust\s+/gi, "");
    }

    if (text) {
      text = text.charAt(0).toUpperCase() + text.slice(1);
      if (!/[.!?]$/.test(text)) text += ".";
    }
    return text;
  }

  /* =========================================================
     3. Hero Mail Live Dictation Replay
  ========================================================= */
  const heroHudBtn = document.getElementById("heroHudBtn");
  const heroHudLabel = document.getElementById("heroHudLabel");
  const heroHudWave = document.getElementById("heroHudWave");
  const heroMailBody = document.getElementById("heroMailBody");

  const HERO_PARAGRAPHS = [
    "Hi Maya,",
    "Just walked through the latest floor plan with Daniel. Let's keep the north wall open so morning light reaches the reading table, and move the acoustic panels behind the desk instead.",
    "Does Thursday at 2:30 still work to review the wood samples?"
  ];

  let heroWaveTimer = null;
  let heroStreamTimer = null;

  function animateWaveBars(container, active) {
    if (!container) return;
    const bars = container.querySelectorAll("span");
    bars.forEach((bar, i) => {
      const base = active ? 6 + Math.round(Math.random() * 13) : [5, 11, 16, 9, 14, 18, 12, 7, 15, 10, 6][i % 11];
      bar.style.setProperty("--h", base + "px");
    });
  }

  function startHeroReplay() {
    if (!heroHudBtn || !heroMailBody) return;
    if (heroStreamTimer) {
      clearInterval(heroStreamTimer);
      clearInterval(heroWaveTimer);
      heroStreamTimer = null;
    }

    heroHudBtn.classList.add("is-streaming");
    heroHudLabel.textContent = "Dictating · Mail";

    const fullText = HERO_PARAGRAPHS.join("\n\n");
    const words = fullText.split(" ");
    let idx = 0;

    heroWaveTimer = setInterval(() => animateWaveBars(heroHudWave, true), 110);

    heroStreamTimer = setInterval(() => {
      idx += 2;
      const slice = words.slice(0, idx).join(" ");
      const parts = slice.split("\n\n");
      heroMailBody.innerHTML = parts
        .map((p, i) =>
          i === parts.length - 1
            ? `<p>${escapeHtml(p)}<span class="mac-caret"></span></p>`
            : `<p>${escapeHtml(p)}</p>`
        )
        .join("");

      if (idx >= words.length) {
        clearInterval(heroStreamTimer);
        clearInterval(heroWaveTimer);
        heroStreamTimer = null;
        heroHudBtn.classList.remove("is-streaming");
        heroHudLabel.textContent = "Listening · Mail";
        animateWaveBars(heroHudWave, false);
      }
    }, 65);
  }

  if (heroHudBtn) {
    heroHudBtn.addEventListener("click", startHeroReplay);
  }

  /* =========================================================
     4. Features Interactive Studio
  ========================================================= */
  const appTabs = document.querySelectorAll(".app-tab");
  const toneBtns = document.querySelectorAll(".tone-btn");
  const studioSpokenText = document.getElementById("studioSpokenText");
  const studioOutputText = document.getElementById("studioOutputText");
  const studioContextLabel = document.getElementById("studioContextLabel");
  const studioTime = document.getElementById("studioTime");
  const studioScrubFill = document.getElementById("studioScrubFill");
  const studioPlayBtn = document.getElementById("studioPlayBtn");
  const studioPlayText = document.getElementById("studioPlayText");
  const studioCopyBtn = document.getElementById("studioCopyBtn");
  const studioMicBtn = document.getElementById("studioMicBtn");
  const studioMicLabel = document.getElementById("studioMicLabel");
  const studioRecDot = document.getElementById("studioRecDot");
  const liveMicComposer = document.getElementById("liveMicComposer");
  const liveMicInput = document.getElementById("liveMicInput");
  const liveMicReset = document.getElementById("liveMicReset");

  let currentScenario = "slack";
  let currentTone = "natural";
  let isCustomMode = false;
  let playTimer = null;
  let recognition = null;
  let isRecording = false;

  function renderStudio() {
    if (!studioOutputText) return;
    if (isCustomMode) {
      const raw = liveMicInput.value.trim();
      studioSpokenText.textContent = raw || "Listening... speak naturally or type a messy sentence below.";
      studioOutputText.textContent = raw
        ? cleanSpeech(raw, currentTone)
        : "Your cleaned text will appear here — still sounding like you.";
      studioContextLabel.textContent = "Live test";
      return;
    }

    const data = SCENARIOS[currentScenario];
    studioSpokenText.innerHTML = data.spokenHtml;
    studioOutputText.textContent = data.outputs[currentTone];
    studioContextLabel.textContent = data.context;
    studioTime.textContent = data.durationLabel;
    studioScrubFill.style.width = "100%";
  }

  function stopPlayback() {
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
    if (studioPlayText) studioPlayText.textContent = "Replay";
    if (studioRecDot) studioRecDot.classList.remove("pulsing");
  }

  function startPlayback() {
    if (!studioOutputText) return;
    if (playTimer) {
      stopPlayback();
      renderStudio();
      return;
    }

    isCustomMode = false;
    if (liveMicComposer) liveMicComposer.classList.remove("visible");

    const data = SCENARIOS[currentScenario];
    const targetText = data.outputs[currentTone];
    const words = targetText.split(" ");
    const totalSteps = words.length;
    let step = 0;

    studioPlayText.textContent = "Stop";
    studioRecDot.classList.add("pulsing");
    studioScrubFill.style.width = "0%";
    studioOutputText.textContent = "";

    playTimer = setInterval(() => {
      step += 1;
      const pct = Math.min(100, Math.round((step / totalSteps) * 100));
      studioScrubFill.style.width = pct + "%";
      const elapsed = Math.min(data.durationSec, Math.round((step / totalSteps) * data.durationSec));
      studioTime.textContent = "0:0" + elapsed;
      studioOutputText.textContent = words.slice(0, step).join(" ");

      if (step >= totalSteps) {
        stopPlayback();
        studioOutputText.textContent = targetText;
        studioTime.textContent = data.durationLabel;
      }
    }, 95);
  }

  appTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      stopPlayback();
      stopMic();
      isCustomMode = false;
      if (liveMicComposer) liveMicComposer.classList.remove("visible");

      currentScenario = tab.dataset.scenario;
      appTabs.forEach((t) => {
        t.classList.toggle("active", t === tab);
        t.setAttribute("aria-selected", t === tab ? "true" : "false");
      });
      renderStudio();
    });
  });

  toneBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      stopPlayback();
      currentTone = btn.dataset.tone;
      toneBtns.forEach((b) => b.classList.toggle("active", b === btn));
      renderStudio();
    });
  });

  if (studioPlayBtn) {
    studioPlayBtn.addEventListener("click", startPlayback);
  }

  if (studioCopyBtn) {
    studioCopyBtn.addEventListener("click", () => {
      const text = studioOutputText ? studioOutputText.textContent : "";
      if (navigator.clipboard && text) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      studioCopyBtn.textContent = "Copied";
      setTimeout(() => {
        studioCopyBtn.textContent = "Copy";
      }, 1400);
    });
  }

  function stopMic() {
    isRecording = false;
    if (recognition) {
      try {
        recognition.stop();
      } catch (_) {}
      recognition = null;
    }
    if (studioMicBtn) studioMicBtn.classList.remove("recording");
    if (studioMicLabel) studioMicLabel.textContent = "Try your mic";
    if (studioRecDot) studioRecDot.classList.remove("pulsing");
  }

  if (studioMicBtn) {
    studioMicBtn.addEventListener("click", () => {
      stopPlayback();
      if (isRecording) {
        stopMic();
        return;
      }

      isCustomMode = true;
      liveMicComposer.classList.add("visible");
      liveMicInput.focus();

      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          recognition = new SpeechRec();
          recognition.lang = "en-US";
          recognition.interimResults = true;
          recognition.continuous = true;
          isRecording = true;
          studioMicBtn.classList.add("recording");
          studioMicLabel.textContent = "Listening...";
          studioRecDot.classList.add("pulsing");

          recognition.onresult = (event) => {
            let transcript = "";
            for (let i = 0; i < event.results.length; i++) {
              transcript += event.results[i][0].transcript;
            }
            liveMicInput.value = transcript;
            renderStudio();
          };
          recognition.onerror = () => stopMic();
          recognition.onend = () => stopMic();
          recognition.start();
        } catch (_) {
          stopMic();
        }
      }
      renderStudio();
    });
  }

  if (liveMicInput) {
    liveMicInput.addEventListener("input", renderStudio);
  }

  if (liveMicReset) {
    liveMicReset.addEventListener("click", () => {
      stopMic();
      isCustomMode = false;
      liveMicComposer.classList.remove("visible");
      renderStudio();
    });
  }

  /* =========================================================
     5. Pricing Billing Toggle & FAQ Accordion
  ========================================================= */
  const billingBtns = document.querySelectorAll(".billing-btn");
  const priceNodes = document.querySelectorAll("[data-price-annual]");
  const billedNodes = document.querySelectorAll("[data-billed-annual]");

  billingBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.billing;
      billingBtns.forEach((b) => b.classList.toggle("active", b === btn));
      priceNodes.forEach((node) => {
        node.textContent = mode === "monthly" ? node.dataset.priceMonthly : node.dataset.priceAnnual;
      });
      billedNodes.forEach((node) => {
        node.textContent = mode === "monthly" ? node.dataset.billedMonthly : node.dataset.billedAnnual;
      });
    });
  });

  document.querySelectorAll(".faq-q").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = btn.closest(".faq-item");
      const isOpen = item.classList.toggle("open");
      btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
  });

  /* =========================================================
     6. Download Modal
  ========================================================= */
  const modal = document.getElementById("downloadModal");
  const modalTitle = document.getElementById("modalTitle");
  const modalSub = document.getElementById("modalSub");
  const modalConfirm = document.getElementById("modalConfirmDownload");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const modalTryDemo = document.getElementById("modalTryDemo");
  const modalMeta = document.getElementById("modalMeta");

  function openModal(plan) {
    if (!modal) return;
    if (plan === "Team") {
      modalTitle.textContent = "Reed for Teams";
      modalSub.textContent =
        "Deploy Reed across your company with shared glossaries and zero cloud audio. Write to us at hello@reed.app and we will set up a pilot.";
      modalConfirm.textContent = "Copy hello@reed.app";
      modalConfirm.dataset.mode = "team";
    } else if (plan === "Pro") {
      modalTitle.textContent = "Start your 14-day Pro trial";
      modalSub.textContent =
        "Download Reed 1.4.2 for macOS (Apple Silicon). Your 14-day Pro trial starts inside the app — no credit card required.";
      modalConfirm.textContent = "Download Reed-1.4.2.dmg (42 MB)";
      modalConfirm.dataset.mode = "dmg";
    } else {
      modalTitle.textContent = "Download Reed for Mac";
      modalSub.textContent =
        "Version 1.4.2 · Apple Silicon native (M1–M4). Runs completely offline with zero account required.";
      modalConfirm.textContent = "Download Reed-1.4.2.dmg (42 MB)";
      modalConfirm.dataset.mode = "dmg";
    }
    modalMeta.textContent = "Requires macOS 14 Sonoma or later · Signed & notarized by Apple";
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }

  document.querySelectorAll("[data-open-download]").forEach((trigger) => {
    trigger.addEventListener("click", () => openModal(trigger.dataset.plan || ""));
  });

  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeModal);
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  if (modalConfirm) {
    modalConfirm.addEventListener("click", () => {
      if (modalConfirm.dataset.mode === "team") {
        if (navigator.clipboard) navigator.clipboard.writeText("hello@reed.app").catch(() => {});
        modalConfirm.textContent = "Copied hello@reed.app";
        modalMeta.textContent = "We reply to every team inquiry within one business day.";
        return;
      }
      modalConfirm.textContent = "Installer ready · Reed-1.4.2.dmg";
      modalMeta.textContent = "SHA-256 verified · Drag Reed into Applications to begin.";
    });
  }

  if (modalTryDemo && modalTryDemo.tagName === "BUTTON") {
    modalTryDemo.addEventListener("click", () => {
      closeModal();
      const target = document.getElementById("features");
      if (target) target.scrollIntoView({ behavior: "smooth" });
    });
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
})();
