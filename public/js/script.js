    (() => {
      const frame = document.querySelector(".page-frame");
      const scroller = document.querySelector(".story-scroller");
      const welcome = document.querySelector(".welcome");
      const invitation = document.querySelector(".invitation");
      const envelope = document.querySelector(".envelope-reveal");
      const letter = document.querySelector(".letter-card");
      const letterCta = document.querySelector(".letter-cta");
      const welcomeStatus = welcome.querySelector('[role="status"]');
      const details = document.querySelector(".details-button");
      const scrollTopButton = document.querySelector(".scroll-top-button");
      const motionButton = document.querySelector(
        ".footer-actions button:last-child",
      );
      const audio = document.querySelector("audio");
      const soundButton = document.querySelector(".sound-button");
      const audioStatus = document.querySelector(".audio-status");
      const liveStatus = document.querySelector(".music-status");
      const eventTwo = document.querySelector(".event-two");
      const lightButton = document.querySelector(".light-button");
      const form = document.querySelector(".rsvp-card");
      const formMessage = document.querySelector(".form-message");
      const responseResult = form.querySelector(".response-result");
      const guestScrim = document.querySelector(".guest-scrim");
      const guestForm = guestScrim.querySelector(".guest-form");
      const guestPhone = guestForm.querySelector("#guest-phone");
      const guestDates = guestForm.querySelectorAll('input[name="dates"]');
      const guestDatesError = guestForm.querySelector("#guest-dates-error");
      const guestError = guestForm.querySelector(":scope > .guest-error");
      const guestFallback = guestForm.querySelector(".guest-fallback");
      const preview = document.querySelector(".reply-scrim");
      const previewButton = form.querySelector(".preview-button");
      const detailsScrim = document.querySelector(".event-details-scrim");
      const replyMessages = {
        "With all my heart.": "We can almost hear you at the door. A seat, a second helping, and a story are waiting for you.",
        "With you in spirit.": "We’ll miss your face in the courtyard. We’ll save the stories for when we see you.",
      };

      const trail = invitation.querySelector(".continuous-flower-trail");
      const eventJourney = invitation.querySelector(".event-journey");
      const trailPath = trail.querySelector("path");
      const trailFlowers = trail.querySelector("g");
      const stringLights = eventTwo.querySelectorAll(".string-lights svg");
      const lightWire = eventTwo.querySelector(".light-wire");
      const lightBulbs = eventTwo.querySelector(".light-bulbs");
      const trailSections = [
        document.getElementById("invitation-cover"),
        document.getElementById("family"),
        document.getElementById("event-1"),
        eventTwo,
        document.getElementById("event-3"),
        document.getElementById("event-4"),
      ];

      function updateStringLights(width) {
        if (!width) return;
        const sag = 48;
        const count = Math.max(1, Math.round(width / 21));
        const bulbs = document.createDocumentFragment();
        stringLights.forEach((strand) =>
          strand.setAttribute("viewBox", `0 0 ${width} 85`),
        );
        lightWire.setAttribute("d", `M0 0Q${width / 2} ${sag * 2} ${width} 0`);

        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) / count;
          const x = t * width;
          const y = 4 * sag * t * (1 - t);
          const angle = -Math.atan((4 * sag * (1 - 2 * t)) / width) * 180 / Math.PI;
          const bulb = document.createElementNS("http://www.w3.org/2000/svg", "use");
          bulb.setAttribute("href", "#string-light-bulb");
          bulb.setAttribute("transform", `translate(${x} ${y}) rotate(${angle})`);
          bulbs.appendChild(bulb);
        }
        lightBulbs.replaceChildren(bulbs);
      }

      function updateFlowerTrail() {
        const origin = invitation.getBoundingClientRect();
        const cover = trailSections[0].getBoundingClientRect();
        const first = trailSections[2].getBoundingClientRect();
        const second = trailSections[3].getBoundingClientRect();
        const third = trailSections[4].getBoundingClientRect();
        const fourth = trailSections[5].getBoundingClientRect();
        const dawnHeight = trailSections[4].querySelector(".scene-transition").getBoundingClientRect().height;
        const duskHeight = trailSections[5].querySelector(".scene-transition").getBoundingClientRect().height;
        const thirdTop = third.top - second.top;
        const fourthTop = fourth.top - second.top;
        const dayEnd = Math.max(thirdTop + dawnHeight, fourthTop - 320);
        const duskSpan = fourthTop + duskHeight - dayEnd;
        const gradientStops = {
          "--sangeet-14": second.height * 0.14,
          "--sangeet-32": second.height * 0.32,
          "--sangeet-48": second.height * 0.48,
          "--sangeet-79": second.height * 0.79,
          "--dawn-middle": thirdTop + dawnHeight * 0.35,
          "--dawn-late": thirdTop + dawnHeight * 0.75,
          "--dawn-end": thirdTop + dawnHeight,
          "--day-end": dayEnd,
          "--dusk-warm": dayEnd + duskSpan * 0.15,
          "--dusk-middle": dayEnd + duskSpan * 0.3,
          "--dusk-rose": dayEnd + duskSpan * 0.45,
          "--dusk-late": dayEnd + duskSpan * 0.6,
          "--dusk-blue": dayEnd + duskSpan * 0.75,
          "--dusk-deep": dayEnd + duskSpan * 0.9,
          "--dusk-end": fourthTop + duskHeight,
          "--night-end": Math.max(fourthTop + duskHeight, fourth.bottom - second.top - 320),
        };
        Object.entries(gradientStops).forEach(([name, value]) => {
          eventJourney.style.setProperty(name, `${value}px`);
        });
        const coverWidth = invitation
          .querySelector(".cover-flower-trail")
          .getBoundingClientRect().width;
        const coverBottom = cover.bottom - origin.top;
        const firstTurn = first.bottom - origin.top - 250;
        const secondTop = second.top - origin.top;
        const lastTurn = fourth.bottom - origin.top - 330;
        const left = 21;
        const right = origin.width - 21;
        const span = right - left;
        const coverX = (x) => 13 + (x * coverWidth) / 180;

        trailPath.setAttribute(
          "d",
          [
            `M${coverX(175)} ${coverBottom - 165}`,
            `C${coverX(158)} ${coverBottom - 144} ${coverX(45)} ${coverBottom - 135} ${coverX(18)} ${coverBottom - 89}`,
            `C${coverX(10)} ${coverBottom - 79} ${left} ${coverBottom - 70} ${left} ${coverBottom - 60}`,
            `L${left} ${firstTurn}`,
            `C${left} ${firstTurn + 90} ${left + span * 0.365} ${firstTurn + 155} ${left + span * 0.65} ${secondTop}`,
            `C${left + span * 0.8} ${secondTop + 45} ${right} ${secondTop + 130} ${right} ${secondTop + 210}`,
            `L${right} ${lastTurn}`,
            `C${right} ${lastTurn + 95} ${right - 37} ${lastTurn + 150} ${right - 107} ${lastTurn + 220}`,
          ].join(" "),
        );

        const flowers = document.createDocumentFragment();
        const length = trailPath.getTotalLength();
        for (let distance = 0; distance <= length; distance += 23) {
          const point = trailPath.getPointAtLength(distance);
          const flower = document.createElementNS(
            "http://www.w3.org/2000/svg",
            "use",
          );
          flower.setAttribute("href", "#family-trail-flower");
          flower.setAttribute("x", point.x);
          flower.setAttribute("y", point.y);
          flowers.appendChild(flower);
        }
        trailFlowers.replaceChildren(flowers);
        invitation.classList.add("has-continuous-trail");
        updateStringLights(second.width);
      }

      let trailUpdate;
      function scheduleFlowerTrailUpdate() {
        cancelAnimationFrame(trailUpdate);
        trailUpdate = requestAnimationFrame(updateFlowerTrail);
      }
      if ("ResizeObserver" in window) {
        const trailObserver = new ResizeObserver(scheduleFlowerTrailUpdate);
        trailSections.forEach((section) =>
          trailObserver.observe(section, { box: "border-box" }),
        );
      }
      window.addEventListener("resize", scheduleFlowerTrailUpdate);
      window.addEventListener("load", scheduleFlowerTrailUpdate);
      scheduleFlowerTrailUpdate();

      invitation.inert = true;
      let invitationTransition;
      if ("scrollRestoration" in history)
        history.scrollRestoration = "manual";
      if (location.hash) {
        history.replaceState(
          history.state,
          "",
          location.href.slice(0, location.href.indexOf("#")),
        );
      }
      window.addEventListener("pageshow", () => {
        cancelAnimationFrame(invitationTransition);
        letterCta.disabled = false;
        welcome.hidden = false;
        welcome.classList.remove("is-opening", "is-open");
        welcome.classList.add("is-closed");
        letter.hidden = true;
        envelope.hidden = false;
        envelope.disabled = false;
        envelope.setAttribute("aria-hidden", "false");
        welcomeStatus.textContent = "";
        scroller.classList.add("is-locked");
        invitation.inert = true;
        scroller.style.scrollBehavior = "auto";
        scroller.scrollTop = 0;
        scroller.style.removeProperty("scroll-behavior");
        updateDetails();
      });

      function scrollToSection(id) {
        if (scroller.classList.contains("is-locked")) return;
        const target = document.getElementById(id);
        const top =
          scroller.scrollTop +
          target.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top;
        scroller.scrollTo({
          top,
          behavior: frame.classList.contains("reduced-motion")
            ? "auto"
            : "smooth",
        });
      }

      window.addEventListener(
        "wheel",
        (event) => {
          if (
            event.defaultPrevented ||
            event.ctrlKey ||
            !event.deltaY ||
            scroller.classList.contains("is-locked") ||
            scroller.contains(event.target)
          )
            return;
          const unit =
            event.deltaMode === WheelEvent.DOM_DELTA_LINE
              ? 16
              : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
                ? scroller.clientHeight
                : 1;
          event.preventDefault();
          scroller.scrollBy({
            top: event.deltaY * unit,
            behavior: "instant",
          });
        },
        { passive: false },
      );

      function revealLetter() {
        envelope.hidden = true;
        welcome.classList.remove("is-opening");
        welcome.classList.add("is-open");
        welcomeStatus.textContent = "";
        letter.hidden = false;
        document
          .getElementById("letter-title")
          .focus({ preventScroll: true });
      }

      envelope.addEventListener("click", () => {
        envelope.disabled = true;
        envelope.setAttribute("aria-hidden", "true");
        welcomeStatus.textContent = "Opening the letter";
        welcome.classList.remove("is-closed");
        welcome.classList.add("is-opening");
      });
      envelope.addEventListener("animationend", (event) => {
        if (
          event.target === envelope &&
          event.animationName === "envelope-open"
        ) {
          revealLetter();
        }
      });

      document
        .querySelector(".open-letter")
        .addEventListener("click", () => envelope.click());
      letterCta.addEventListener("click", () => {
        letterCta.disabled = true;
        const start = scroller.scrollTop;
        const startTime = performance.now();
        const reducedMotion =
          frame.classList.contains("reduced-motion") ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        function finishTransition() {
          welcome.hidden = true;
          scroller.scrollTo({ top: 0, behavior: "instant" });
          scroller.classList.remove("is-locked");
          invitation.inert = false;
          letterCta.disabled = false;
          updateDetails();
          scheduleRevealUpdate();
          document
            .querySelector(".brand-mark")
            .focus({ preventScroll: true });
        }

        if (reducedMotion) {
          finishTransition();
          return;
        }

        function animateTransition(now) {
          const progress = Math.min((now - startTime) / 1200, 1);
          const eased = progress < 0.5
            ? 4 * progress * progress * progress
            : 1 - Math.pow(-2 * progress + 2, 3) / 2;
          const target =
            scroller.scrollTop +
            invitation.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top;
          scroller.scrollTo({
            top: start + (target - start) * eased,
            behavior: "instant",
          });
          if (progress < 1) {
            invitationTransition = requestAnimationFrame(animateTransition);
          } else {
            finishTransition();
          }
        }

        invitationTransition = requestAnimationFrame(animateTransition);
      });
      let detailsOpener;
      let detailsCloseTimer;
      let detailsOpenFrame;
      function openEventDetails(event) {
        clearTimeout(detailsCloseTimer);
        cancelAnimationFrame(detailsOpenFrame);
        detailsOpener = event.currentTarget;
        detailsScrim.hidden = false;
        detailsScrim.querySelector(".event-details").scrollTop = 0;
        detailsScrim.getBoundingClientRect();
        detailsOpenFrame = requestAnimationFrame(() => {
          if (!detailsScrim.hidden) detailsScrim.classList.add("is-visible");
        });
        detailsScrim.querySelector(".details-close").focus();
      }

      document.querySelector(".header-link").addEventListener("click", openEventDetails);
      document
        .querySelector(".door-link")
        .addEventListener("click", () => scrollToSection("family"));
      details.addEventListener("click", openEventDetails);
      scrollTopButton.addEventListener("click", () => {
        document.querySelector(".brand-mark").focus({ preventScroll: true });
        const reduced = frame.classList.contains("reduced-motion") ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scroller.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
      });
      document
        .querySelector(".brand-mark")
        .addEventListener("click", (event) => {
          event.preventDefault();
          scrollToSection("invitation-cover");
        });

      function updateDetails() {
        const locked = scroller.classList.contains("is-locked");
        details.hidden = locked || scroller.scrollTop <= scroller.clientHeight * 1.35;
        scrollTopButton.hidden = locked || scroller.scrollTop <= scroller.clientHeight * 0.5;
      }
      scroller.addEventListener("scroll", updateDetails, { passive: true });
      updateDetails();

      const reveals = scroller.querySelectorAll(".reveal");
      const pendingReveals = new Set(reveals);
      let revealUpdate;
      function updateReveals() {
        const bounds = scroller.getBoundingClientRect();
        const bottom = bounds.bottom - bounds.height * 0.05;
        pendingReveals.forEach((element) => {
          const rect = element.getBoundingClientRect();
          if (rect.top < bottom && rect.bottom > bounds.top) {
            element.classList.add("is-visible");
            pendingReveals.delete(element);
          }
        });
      }

      function scheduleRevealUpdate() {
        cancelAnimationFrame(revealUpdate);
        revealUpdate = requestAnimationFrame(updateReveals);
      }

      scroller.addEventListener("scroll", scheduleRevealUpdate, { passive: true });
      window.addEventListener("resize", scheduleRevealUpdate);
      frame.classList.add("has-reveal-animations");
      scheduleRevealUpdate();

      function toggleMotion() {
        const reduced = frame.classList.toggle("reduced-motion");
        motionButton.textContent = reduced ? "Use motion" : "Use less motion";
        if (reduced) {
          reveals.forEach((element) => element.classList.add("is-visible"));
          pendingReveals.clear();
        }
      }
      if (motionButton) motionButton.addEventListener("click", toggleMotion);

      function updateSound(playing) {
        soundButton.classList.toggle("is-playing", playing);
        soundButton.setAttribute("aria-pressed", String(playing));
        soundButton.setAttribute(
          "aria-label",
          playing ? "Pause invitation music" : "Play invitation music",
        );
        liveStatus.textContent = playing ? "Invitation music playing" : "";
      }
      soundButton.addEventListener("click", async () => {
        if (!audio.paused) {
          audio.pause();
          return;
        }
        try {
          await audio.play();
          audioStatus.hidden = true;
        } catch (error) {
          console.error("Could not play invitation audio.", error);
          audioStatus.hidden = false;
        }
      });
      audio.addEventListener("play", () => updateSound(true));
      audio.addEventListener("pause", () => updateSound(false));
      audio.addEventListener("ended", () => updateSound(false));

      lightButton.addEventListener("click", () => {
        const lit = eventTwo.classList.toggle("lights-on");
        lightButton.setAttribute("aria-pressed", String(lit));
        lightButton.querySelector("span").textContent = lit
          ? "The evening is lit"
          : "Light up the night.";
      });

      form.addEventListener("change", () => {
        formMessage.hidden = true;
        const selected = form.querySelector('input[name="reply"]:checked');
        form.querySelectorAll(".reply-option").forEach((option) => {
          option.classList.toggle("is-selected", option.contains(selected));
        });
        responseResult.textContent = selected ? replyMessages[selected.value] : "";
      });
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const selected = form.querySelector('input[name="reply"]:checked');
        if (!selected) {
          formMessage.hidden = false;
          return;
        }
        formMessage.hidden = true;
        guestError.hidden = true;
        guestDatesError.hidden = true;
        guestDates[0].removeAttribute("aria-invalid");
        guestScrim.hidden = false;
        guestForm.querySelector("#guest-name").focus();
      });

      function closeGuestForm() {
        guestScrim.hidden = true;
        previewButton.focus();
      }

      function showReplyConfirmation() {
        guestScrim.hidden = true;
        preview.hidden = false;
        preview.querySelector(".preview-close").focus();
      }

      function validateGuestPhone() {
        const phone = guestPhone.value.trim();
        const digits = phone.replace(/\D/g, "");
        const valid = /^\+?[0-9 ()-]+$/.test(phone) &&
          digits.length >= 7 && digits.length <= 15;
        guestPhone.setCustomValidity(
          !phone || valid ? "" : "Enter a valid mobile number with 7 to 15 digits.",
        );
      }

      guestPhone.addEventListener("input", validateGuestPhone);
      guestDates.forEach((date) => date.addEventListener("change", () => {
        guestDatesError.hidden = true;
        guestDates[0].removeAttribute("aria-invalid");
      }));
      guestForm.addEventListener("input", () => {
        guestError.hidden = true;
        guestFallback.removeAttribute("href");
      });
      guestForm.addEventListener("change", () => {
        guestError.hidden = true;
        guestFallback.removeAttribute("href");
      });
      guestForm.addEventListener("submit", (event) => {
        event.preventDefault();
        validateGuestPhone();
        if (!guestForm.reportValidity()) return;

        const selected = form.querySelector('input[name="reply"]:checked');
        if (!selected) {
          closeGuestForm();
          formMessage.hidden = false;
          return;
        }

        const fields = new FormData(guestForm);
        const dates = fields.getAll("dates");
        if (selected.value === "With all my heart." && dates.length === 0) {
          guestDatesError.hidden = false;
          guestDates[0].setAttribute("aria-invalid", "true");
          guestDates[0].focus();
          return;
        }
        const message = [
          "Hello Archika & Dipesh!",
          `RSVP: ${selected.value}`,
          `Name: ${fields.get("name").trim()}`,
          `Mobile: ${fields.get("phone").trim()}`,
          `Number of guests: ${Number(fields.get("guests"))}`,
          `Dates: ${dates.length ? dates.join(" and ") : "Not attending"}`,
        ].join("\n");
        const url = `https://wa.me/918824871870?text=${encodeURIComponent(message)}`;
        const whatsapp = window.open(url, "_blank");
        if (!whatsapp) {
          guestFallback.href = url;
          guestError.hidden = false;
          guestFallback.focus();
          return;
        }
        whatsapp.opener = null;
        guestError.hidden = true;
        showReplyConfirmation();
      });
      guestFallback.addEventListener("click", showReplyConfirmation);
      guestScrim.querySelector(".guest-close").addEventListener("click", closeGuestForm);
      guestScrim.addEventListener("mousedown", (event) => {
        if (event.target === guestScrim) closeGuestForm();
      });
      guestScrim.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeGuestForm();
        if (event.key === "Tab") {
          const controls = guestScrim.querySelectorAll("button:not(:disabled), input:not(:disabled), a[href]");
          const visible = Array.from(controls).filter((control) => control.getClientRects().length);
          const first = visible[0];
          const last = visible[visible.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      });

      function closePreview() {
        preview.hidden = true;
        previewButton.focus();
      }
      preview
        .querySelector(".preview-close")
        .addEventListener("click", closePreview);
      preview.addEventListener("mousedown", (event) => {
        if (event.target === preview) closePreview();
      });
      preview.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closePreview();
        if (event.key === "Tab") {
          event.preventDefault();
          preview.querySelector(".preview-close").focus();
        }
      });
      
      function closeEventDetails() {
        cancelAnimationFrame(detailsOpenFrame);
        detailsScrim.classList.remove("is-visible");
        const reduced = frame.classList.contains("reduced-motion") ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        clearTimeout(detailsCloseTimer);
        detailsCloseTimer = setTimeout(() => {
          detailsScrim.hidden = true;
          if (detailsOpener) detailsOpener.focus();
        }, reduced ? 0 : 320);
      }
      detailsScrim.querySelector(".details-close").addEventListener("click", closeEventDetails);
      detailsScrim.addEventListener("mousedown", (event) => {
        if (event.target === detailsScrim) closeEventDetails();
      });
      detailsScrim.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeEventDetails();
        if (event.key === "Tab") {
          const controls = detailsScrim.querySelectorAll("button:not(:disabled), a[href]");
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      });
    })();
