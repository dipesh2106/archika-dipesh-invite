(() => {
  "use strict";

  const stage = document.querySelector("[data-stage]");
  const device = document.querySelector("[data-stage-device]");
  const scenes = [...document.querySelectorAll("[data-scene]")];
  const dots = [...document.querySelectorAll("[data-dot]")];
  const back = document.querySelector("[data-nav-back]");
  const next = document.querySelector("[data-nav-next]");
  const mute = document.querySelector("[data-nav-mute]");
  const audio = document.querySelector("[data-audio-mount] audio");
  const backdrop = document.querySelector("[data-backdrop-layer]");
  const intro = document.querySelector("[data-intro]");
  const viewport = document.querySelector("[data-stage-viewport]");
  const navigation = document.querySelector("[data-nav-mount]");
  const dialog = document.querySelector("#ls-rsvp-dialog");
  const status = document.querySelector(".invite-status");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const sceneLoads = new WeakMap();
  let current = 0;
  let request = 0;
  let fade;
  let arrivalTimer;
  let statusTimer;
  let introOpening = false;

  function announce(message) {
    status.textContent = message;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { status.textContent = ""; }, 5000);
  }

  function layout() {
    const height = window.visualViewport?.height || window.innerHeight;
    const desktop = window.innerWidth >= 700;
    stage.classList.toggle("is-desktop", desktop);
    stage.style.setProperty("--stage-h", `${height}px`);
    if (desktop) {
      const deviceHeight = Math.max(0, height - 48);
      stage.style.setProperty("--device-h", `${deviceHeight}px`);
      stage.style.setProperty("--device-w", `${Math.min(deviceHeight * 9 / 19.5, window.innerWidth - 48)}px`);
    }
    const width = device.clientWidth;
    const deviceHeight = device.clientHeight;
    const scale = width / 1080;
    const y = (deviceHeight - 1920 * scale) / 2;
    for (const scene of scenes) {
      const frame = scene.querySelector(".scene__frame");
      frame.style.setProperty("--fx", "0px");
      frame.style.setProperty("--fy", `${y}px`);
      frame.style.setProperty("--fs", scale);
      scene.classList.toggle("has-void", y > 240 * scale);
    }
  }

  function loadScene(scene) {
    if (sceneLoads.has(scene)) return sceneLoads.get(scene);
    const images = [...scene.querySelectorAll("img[data-src]")];
    const loading = Promise.all(images.map((image) => {
      if (image.getAttribute("src") !== image.dataset.src) image.src = image.dataset.src;
      return image.decode().catch((error) => {
        image.classList.add("is-missing");
        console.error("Could not load invitation artwork:", image.dataset.src, error);
        announce("Some invitation artwork could not be loaded.");
      });
    }));
    sceneLoads.set(scene, loading);
    return loading;
  }

  function clearEffects() {
    if (fade) {
      fade.cancel();
      fade = null;
    }
    clearTimeout(arrivalTimer);
    device.querySelectorAll(".transition-wash, .blessing-petal").forEach((element) => element.remove());
    scenes.forEach((scene, index) => {
      scene.classList.remove("is-arriving", "is-gesturing");
      scene.style.removeProperty("z-index");
      if (index !== current) {
        scene.classList.remove("is-mounted", "is-live");
        scene.setAttribute("aria-hidden", "true");
        scene.inert = true;
      }
    });
  }

  function addWash(kind) {
    const wash = document.createElement("div");
    wash.className = `transition-wash transition-wash--${kind}`;
    wash.setAttribute("aria-hidden", "true");
    device.append(wash);
    wash.addEventListener("animationend", () => wash.remove(), { once: true });
  }

  function showerPetals(scene) {
    const frame = scene.querySelector(".scene__frame");
    for (let i = 0; i < 24; i++) {
      const petal = document.createElement("span");
      petal.className = "blessing-petal";
      petal.setAttribute("aria-hidden", "true");
      petal.style.setProperty("--petal-x", `${235 + (i * 83) % 500}px`);
      petal.style.setProperty("--petal-y", `${1050 + (i * 47) % 260}px`);
      petal.style.setProperty("--petal-size", `${18 + (i % 4) * 5}px`);
      petal.style.setProperty("--petal-delay", `${(i % 8) * 0.12}s`);
      petal.style.setProperty("--petal-drift", `${(i % 5 - 2) * 45}px`);
      frame.append(petal);
    }
  }

  function startGesture(scene) {
    scene.classList.add("is-gesturing");
    switch (scene.dataset.scene) {
      case "cover":
        return 800;
      case "names":
        return 650;
      case "mayra-mehendi":
        return 1800;
      case "cocktail":
        return 650;
      case "haldi":
        addWash("haldi");
        return 1650;
      case "wedding":
        showerPetals(scene);
        return 1800;
      default:
        return 0;
    }
  }

  function updateNavigation(scene) {
    back.hidden = current === 0;
    next.hidden = current === scenes.length - 1;
    stage.classList.toggle("is-tone-dark", scene.dataset.scene === "cocktail");
    const base = scene.querySelector(".layer--base");
    if (base) backdrop.style.backgroundImage = `url("${base.dataset.src}")`;
    dots.forEach((dot, i) => {
      dot.dataset.state = i === current ? "current" : "visited";
      if (i === current) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function goTo(index, withGesture = false) {
    if (index < 0 || index >= scenes.length || index === current) return;
    const token = ++request;
    clearEffects();
    const previous = scenes[current];
    const scene = scenes[index];
    const loading = loadScene(scene);

    if (withGesture && !reducedMotion.matches) {
      const duration = startGesture(previous);
      await wait(duration);
      if (token !== request) return;
      if (previous.dataset.scene === "wedding") addWash("wedding");
    }

    await loading;
    if (token !== request) return;
    previous.inert = true;
    previous.setAttribute("aria-hidden", "true");
    previous.style.zIndex = "1";
    current = index;
    scene.style.zIndex = "2";
    scene.classList.add("is-mounted", "is-live", "is-arriving");
    scene.setAttribute("aria-hidden", "false");
    scene.inert = false;
    updateNavigation(scene);

    if (!reducedMotion.matches) {
      fade = scene.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 850,
        easing: "ease-in-out",
        fill: "forwards"
      });
      try {
        await fade.finished;
      } catch (error) {
        if (error.name !== "AbortError") throw error;
        return;
      }
      if (token !== request) return;
      fade.cancel();
      fade = null;
    }

    previous.classList.remove("is-mounted", "is-live", "is-gesturing");
    previous.style.removeProperty("z-index");
    previous.querySelectorAll(".blessing-petal").forEach((petal) => petal.remove());
    scene.style.removeProperty("z-index");
    arrivalTimer = setTimeout(() => scene.classList.remove("is-arriving"), reducedMotion.matches ? 0 : 1500);
    if (scenes[current + 1]) loadScene(scenes[current + 1]);
  }

  function navigate(index, withGesture = false) {
    goTo(index, withGesture).catch((error) => {
      console.error("Could not change invitation scene:", error);
      announce("The next scene could not be opened. Please try again.");
    });
  }

  function addGesture(slug, label, rect, point) {
    const scene = scenes.find((item) => item.dataset.scene === slug);
    const frame = scene.querySelector(".scene__frame");
    const hit = document.createElement("button");
    hit.type = "button";
    hit.className = "gesture-hit";
    hit.setAttribute("aria-label", label);
    ["x", "y", "w", "h"].forEach((key, index) => hit.style.setProperty(`--${key}`, `${rect[index]}px`));
    hit.addEventListener("click", () => navigate(scenes.indexOf(scene) + 1, true));

    const hint = document.createElement("div");
    hint.className = "fx-hint fx-hint--tap has-label is-on";
    hint.setAttribute("aria-hidden", "true");
    hint.style.setProperty("--fx-x", `${point[0]}px`);
    hint.style.setProperty("--fx-y", `${point[1]}px`);
    for (const [name, index] of [["plate", 0], ["ring", 0], ["ring", 1], ["core", 0]]) {
      const mark = document.createElement("span");
      mark.className = `fx-hint__${name}`;
      mark.style.setProperty("--fx-i", index);
      hint.append(mark);
    }
    const chip = document.createElement("p");
    chip.className = "fx-hint__chip";
    chip.textContent = label;
    chip.style.setProperty("--fx-chip-y", "-210px");
    chip.style.setProperty("--fx-chip-x", `${point[2]}px`);
    hint.append(chip);
    frame.append(hit, hint);
  }

  function toggleMusic() {
    if (!audio.paused) {
      audio.pause();
      mute.setAttribute("aria-pressed", "false");
      mute.setAttribute("aria-label", "Play music");
      return;
    }
    audio.play().then(() => {
      mute.setAttribute("aria-pressed", "true");
      mute.setAttribute("aria-label", "Pause music");
    }).catch(() => {
      announce("Music could not be played. Please try again.");
    });
  }

  async function openIntro() {
    if (introOpening) return;
    introOpening = true;
    intro.classList.add("is-opening");
    await wait(reducedMotion.matches ? 0 : 3100);
    scenes[0].classList.add("is-arriving");
    intro.classList.add("is-dissolving");
    await wait(reducedMotion.matches ? 0 : 1000);
    intro.hidden = true;
    intro.classList.remove("is-opening", "is-dissolving");
    viewport.inert = false;
    navigation.inert = false;
    arrivalTimer = setTimeout(() => scenes[0].classList.remove("is-arriving"), reducedMotion.matches ? 0 : 800);
    document.querySelector("[data-cover-hit]").focus({ preventScroll: true });
    loadScene(scenes[1]);
  }

  layout();
  window.addEventListener("resize", layout);
  window.visualViewport?.addEventListener("resize", layout);
  scenes.forEach((scene, i) => {
    scene.inert = i !== current;
    scene.querySelectorAll(".event-copy > *, .scene-text:not(.ms-text) > *, .ms-text .ms-b")
      .forEach((element, index) => element.style.setProperty("--copy-index", index));
  });
  loadScene(scenes[0]);
  addGesture("mayra-mehendi", "Tap the balloon", [0, 1100, 340, 570], [170, 1340, 100]);
  addGesture("cocktail", "Touch the mirror", [0, 1060, 450, 800], [190, 1320, 300]);
  addGesture("haldi", "Tap to apply the haldi", [240, 1390, 750, 470], [620, 1600, 0]);
  addGesture("wedding", "Tap to shower blessings", [200, 1080, 530, 780], [450, 1280, 0]);
  dots.forEach((dot, i) => {
    dot.disabled = false;
    dot.dataset.state = i === current ? "current" : "visited";
    dot.addEventListener("click", () => navigate(i));
  });
  next.hidden = false;
  viewport.inert = true;
  navigation.inert = true;
  intro.hidden = false;
  intro.addEventListener("click", openIntro);
  back.addEventListener("click", () => navigate(current - 1));
  next.addEventListener("click", () => navigate(current + 1));
  mute.addEventListener("click", toggleMusic);
  document.querySelector("[data-cover-hit]").addEventListener("click", () => navigate(1, true));
  document.querySelector("[data-advance]").addEventListener("click", () => navigate(2, true));
  document.querySelector("[data-replay]").addEventListener("click", () => navigate(0));
  document.querySelector("[data-open-rsvp]").addEventListener("click", () => dialog.showModal());
  dialog.querySelector(".ls-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    dialog.querySelector(".ls-error").textContent = "RSVP delivery is not configured. Please contact the couple directly.";
  });
  document.addEventListener("keydown", (event) => {
    if (!intro.hidden || dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") navigate(current + 1);
    if (event.key === "ArrowLeft") navigate(current - 1);
  });
})();
