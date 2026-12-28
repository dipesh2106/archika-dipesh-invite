(() => {
  "use strict";

  const stage = document.querySelector("[data-stage]");
  const device = document.querySelector("[data-stage-device]");
  const scenes = [...document.querySelectorAll("[data-scene]")];
  const dots = [...document.querySelectorAll("[data-dot]")];
  const back = document.querySelector("[data-nav-back]");
  const next = document.querySelector("[data-nav-next]");
  const mute = document.querySelector("[data-nav-mute]");
  let audio = document.querySelector("[data-audio-mount] audio");
  const volumePanel = document.querySelector("[data-music-volume-panel]");
  const volumeSlider = document.querySelector("[data-music-volume]");
  const volumeValue = document.querySelector("[data-music-volume-value]");
  const volumeMute = document.querySelector("[data-music-mute]");
  const backdrop = document.querySelector("[data-backdrop-layer]");
  const intro = document.querySelector("[data-intro]");
  const viewport = document.querySelector("[data-stage-viewport]");
  const navigation = document.querySelector("[data-nav-mount]");
  const dialog = document.querySelector("#ls-rsvp-dialog");
  const familyDialog = document.querySelector("#family-dialog");
  const shareDialog = document.querySelector("#share-dialog");
  const status = document.querySelector(".invite-status");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const hindi = document.documentElement.lang === "hi";
  const translate = (english, hindiText) => hindi ? hindiText : english;
  const rsvpFormUrl = "https://script.google.com/macros/s/AKfycbw7GOmzQj13cxwe1icsi1TKNI1DTBxVVKfhoKecJoOg5j_rv-cLFABd3n8FzaFm_fY/exec";
  window.addEventListener("message", (event) => {
    if (!/^https:\/\/[a-z0-9-]+\.googleusercontent\.com$/i.test(event.origin) ||
        !event.data || event.data.type !== "wedding-rsvp-height" ||
        !Number.isInteger(event.data.height) || event.data.height < 1 || event.data.height > 100000) return;
    const frame = dialog.querySelector("[data-rsvp-hosted] iframe");
    let source = event.source;
    for (let depth = 0; source && depth < 16; depth++) {
      if (source === frame.contentWindow) {
        frame.style.height = `${event.data.height}px`;
        return;
      }
      if (source === window || source === source.parent) return;
      source = source.parent;
    }
  });
  const sceneLoads = new WeakMap();
  let current = 0;
  let request = 0;
  let fade;
  let arrivalTimer;
  let statusTimer;
  let introOpening = false;
  let musicRequest = 0;
  let musicFade;
  let musicVolume = Number(volumeSlider.value) / 100;
  let previousMusicVolume = musicVolume;
  let musicContext;
  let musicGain;
  let musicVolumeInitialized = false;
  let musicVolumeAvailable = true;
  audio.volume = 0.5;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const nativeVolumeControl = audio.volume === 0.5 && !ios;
  audio.volume = 1;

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
      const deviceHeight = height;
      stage.style.setProperty("--device-h", `${deviceHeight}px`);
      stage.style.setProperty("--device-w", `${Math.min(deviceHeight * 9 / 19.5, window.innerWidth)}px`);
    }
    const { width, height: deviceHeight } = device.getBoundingClientRect();
    const scale = width / 1080;
    stage.style.setProperty("--map-control-size", `${Math.max(112, 44 / scale)}px`);
    const x = (width - 1080 * scale) / 2;
    const y = (deviceHeight - 1920 * scale) / 2;
    for (const scene of scenes) {
      const frame = scene.querySelector(".scene__frame");
      const base = scene.querySelector(".layer--base");
      frame.style.setProperty("--fx", `${x}px`);
      frame.style.setProperty("--fy", `${scene.dataset.scene === "cover" ? Math.max(y, y * 2) : y}px`);
      frame.style.setProperty("--fs", scale);
      scene.style.setProperty("--edge-image", `url("${base.dataset.src}")`);
      scene.style.setProperty("--edge-image-height", `${parseFloat(base.style.getPropertyValue("--h")) * scale}px`);
      scene.style.setProperty("--edge-extent", Math.ceil(deviceHeight / 2));
      if (scene.dataset.scene === "wardrobe") {
        const cardWidth = Math.min(760, Math.max(300, (deviceHeight / scale - 445) * 430 / 786));
        scene.style.setProperty("--wardrobe-card-width", `${cardWidth}px`);
        scene.style.setProperty("--wardrobe-track-padding", `${(1080 - cardWidth) / 2}px`);
        scene.style.setProperty("--wardrobe-control-size", `${Math.max(124, 44 / scale)}px`);
        scene.style.setProperty("--wardrobe-hint-size", `${Math.max(48, 14 / scale)}px`);
      }
      if (scene.dataset.scene === "real-us") {
        const nextStyle = getComputedStyle(next);
        const navigationReserve = parseFloat(nextStyle.bottom) + parseFloat(nextStyle.height) + 16;
        const photoHeight = Math.min(700, Math.max(430, (deviceHeight - y - navigationReserve) / scale - 1110));
        scene.style.setProperty("--real-photo-height", `${photoHeight}px`);
      }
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
        announce(translate("Some invitation artwork could not be loaded.", "निमंत्रण की कुछ तस्वीरें लोड नहीं हो सकीं।"));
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
    device.querySelectorAll(".blessing-petal, .haldi-cloud").forEach((element) => element.remove());
    scenes.forEach((scene, index) => {
      scene.classList.remove("is-arriving", "is-gesturing", "is-haldi-applied");
      scene.style.removeProperty("z-index");
      if (index !== current) {
        scene.classList.remove("is-mounted", "is-live");
        scene.setAttribute("aria-hidden", "true");
        scene.inert = true;
      }
    });
  }

  function showerPetals(scene, floral = false) {
    const frame = scene.querySelector(".scene__frame");
    for (let i = 0; i < (floral ? 32 : 24); i++) {
      const petal = document.createElement("span");
      petal.className = floral ? "blessing-petal blessing-petal--floral" : "blessing-petal";
      petal.setAttribute("aria-hidden", "true");
      petal.style.setProperty("--petal-x", `${floral ? 140 + (i * 83) % 800 : 235 + (i * 83) % 500}px`);
      petal.style.setProperty("--petal-y", `${floral ? 350 + (i * 47) % 240 : 1050 + (i * 47) % 260}px`);
      petal.style.setProperty("--petal-size", `${(floral ? 34 : 18) + (i % 4) * 5}px`);
      petal.style.setProperty("--petal-delay", `${(i % 8) * 0.12}s`);
      petal.style.setProperty("--petal-drift", `${(i % 5 - 2) * 45}px`);
      if (floral) {
        petal.style.setProperty("--flower-color", ["#b52645", "#e7a0b3", "#d2af6b", "#b58ebd"][i % 4]);
        petal.addEventListener("animationend", () => petal.remove(), { once: true });
      }
      frame.append(petal);
    }
  }

  function showHaldiGradient(scene) {
    const frame = scene.querySelector(".scene__frame");
    const cloud = document.createElement("span");
    cloud.className = "haldi-cloud";
    cloud.setAttribute("aria-hidden", "true");
    frame.append(cloud);
  }

  function startGesture(scene) {
    scene.classList.add("is-gesturing");
    switch (scene.dataset.scene) {
      case "cover":
        return 1450;
      case "names":
        return 650;
      case "mayra-mehendi":
        return 1800;
      case "cocktail":
        return 650;
      case "haldi":
        showHaldiGradient(scene);
        return 1800;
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

    if (withGesture) {
      if (!reducedMotion.matches) {
        const duration = startGesture(previous);
        await wait(duration);
        if (token !== request) return;
      }
      if (previous.dataset.scene === "haldi") {
        previous.classList.add("is-haldi-applied");
        await wait(reducedMotion.matches ? 1600 : 2400);
        if (token !== request) return;
      }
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
      const turn = { outgoing: previous, incoming: scene, animation: null };
      if (withGesture && previous.dataset.scene === "names" && scene.dataset.scene === "mayra-mehendi") {
        viewport.dispatchEvent(new CustomEvent("invite:page-turn", { detail: turn }));
      }
      fade = turn.animation || scene.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 1150, easing: "ease-in-out", fill: "forwards"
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

    previous.classList.remove("is-mounted", "is-live", "is-gesturing", "is-haldi-applied");
    previous.style.removeProperty("z-index");
    previous.querySelectorAll(".blessing-petal, .haldi-cloud").forEach((effect) => effect.remove());
    scene.style.removeProperty("z-index");
    arrivalTimer = setTimeout(() => scene.classList.remove("is-arriving"), reducedMotion.matches ? 0 : 1500);
    if (scenes[current + 1]) loadScene(scenes[current + 1]);
  }

  function navigate(index, withGesture = false) {
    goTo(index, withGesture).catch((error) => {
      console.error("Could not change invitation scene:", error);
      announce(translate("The next scene could not be opened. Please try again.", "अगला दृश्य नहीं खुल सका। कृपया फिर से प्रयास करें।"));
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
    hint.append(chip);
    frame.append(hit, hint);
  }

  function updateMusicIcon() {
    mute.dataset.musicAudible = String(!audio.paused && !audio.muted && (musicGain?.gain.value ?? audio.volume) > 0);
  }

  function initializeMusicVolume() {
    if (musicVolumeInitialized) return;
    musicVolumeInitialized = true;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      try {
        const context = new AudioContext();
        const gain = context.createGain();
        gain.connect(context.destination);
        const source = context.createMediaElementSource(audio);
        musicContext = context;
        musicGain = gain;
        source.connect(gain);
        return;
      } catch (error) {
        console.warn("Web Audio volume control could not be initialized:", error);
        if (musicContext) {
          restoreDirectMusic();
          return;
        }
      }
    }
    if (!nativeVolumeControl) {
      musicVolumeAvailable = false;
      volumeSlider.disabled = true;
      volumeMute.disabled = true;
    }
  }

  function setMusicVolume(value) {
    if (musicGain) musicGain.gain.value = value;
    else if (musicVolumeAvailable) audio.volume = value;
    updateMusicIcon();
  }

  function showVolumeUnavailable() {
    announce(translate("Music volume control is unavailable in this browser. Please use your device's volume buttons.", "इस ब्राउज़र में संगीत की आवाज़ नहीं बदली जा सकती। कृपया अपने फ़ोन के वॉल्यूम बटन इस्तेमाल करें।"));
  }

  function watchMusic(element) {
    ["play", "pause", "volumechange"].forEach((event) => element.addEventListener(event, updateMusicIcon));
  }

  function restoreDirectMusic() {
    const previous = audio;
    const position = previous.currentTime;
    const replacement = previous.cloneNode(true);
    previous.pause();
    previous.replaceWith(replacement);
    audio = replacement;
    watchMusic(audio);
    musicContext.close().catch((error) => console.warn("Could not close music audio context:", error));
    musicContext = undefined;
    musicGain = undefined;
    musicVolumeAvailable = false;
    volumeSlider.disabled = true;
    volumeMute.disabled = true;
    musicVolume = 1;
    volumeSlider.value = "100";
    volumeSlider.setAttribute("aria-valuetext", "100%");
    volumeSlider.style.setProperty("--volume-level", "100%");
    volumeValue.textContent = "100%";
    volumeMute.setAttribute("aria-pressed", "false");
    volumeMute.setAttribute("aria-label", translate("Mute music", "संगीत की आवाज़ बंद करें"));
    if (Number.isFinite(position) && position > 0) {
      try {
        audio.currentTime = position;
      } catch (error) {
        console.warn("Could not restore music position:", error);
      }
    }
    audio.play().then(() => {
      updateMusicIcon();
      showVolumeUnavailable();
    }).catch((error) => {
      console.warn("Could not resume direct music playback:", error);
      updateMusicIcon();
      announce(translate("Music could not be played. Please try again.", "संगीत नहीं चल सका। कृपया फिर से प्रयास करें।"));
    });
  }

  function closeVolumePanel(restoreFocus = false) {
    volumePanel.hidden = true;
    mute.setAttribute("aria-expanded", "false");
    mute.setAttribute("aria-label", translate("Adjust music volume", "संगीत की आवाज़ बदलें"));
    if (restoreFocus) mute.focus();
  }

  function changeMusicVolume(value) {
    clearInterval(musicFade);
    if (!nativeVolumeControl && !musicVolumeInitialized) initializeMusicVolume();
    if (!musicVolumeAvailable) {
      volumeSlider.value = String(Math.round(musicVolume * 100));
      showVolumeUnavailable();
      return;
    }
    musicVolume = value;
    if (value > 0) previousMusicVolume = value;
    setMusicVolume(value);
    volumeSlider.value = String(Math.round(value * 100));
    volumeValue.textContent = `${volumeSlider.value}%`;
    volumeSlider.setAttribute("aria-valuetext", `${volumeSlider.value}%`);
    volumeSlider.style.setProperty("--volume-level", `${volumeSlider.value}%`);
    volumeMute.setAttribute("aria-pressed", String(value === 0));
    volumeMute.setAttribute("aria-label", value === 0 ? translate("Unmute music", "संगीत की आवाज़ चालू करें") : translate("Mute music", "संगीत की आवाज़ बंद करें"));
    if ((audio.paused || (musicContext && musicContext.state !== "running")) && value > 0) playMusic();
  }

  function playMusic(fadeIn = false) {
    const token = ++musicRequest;
    clearInterval(musicFade);
    let playback;
    try {
      setMusicVolume(fadeIn && nativeVolumeControl ? 0 : musicVolume);
      playback = audio.play();
      if (musicContext && musicContext.state !== "running") playback = Promise.all([playback, musicContext.resume()]);
    } catch (error) {
      playback = Promise.reject(error);
    }
    playback.then(() => {
      if (token !== musicRequest) return;
      updateMusicIcon();
      if (fadeIn && nativeVolumeControl && !audio.paused && (musicGain?.gain.value ?? audio.volume) === 0 && musicVolume > 0) {
        const start = performance.now();
        musicFade = setInterval(() => {
          if (audio.paused) {
            clearInterval(musicFade);
            setMusicVolume(musicVolume);
            return;
          }
          const progress = Math.min((performance.now() - start) / 5000, 1);
          setMusicVolume(musicVolume * progress * progress * (3 - 2 * progress));
          if (progress === 1) clearInterval(musicFade);
        }, 50);
      }
    }).catch((error) => {
      if (token !== musicRequest) return;
      console.warn("Music playback failed:", error);
      if (musicContext) {
        restoreDirectMusic();
        return;
      }
      setMusicVolume(musicVolume);
      announce(translate("Music could not be played. Please try again.", "संगीत नहीं चल सका। कृपया फिर से प्रयास करें।"));
    });
  }

  async function animateCurtain() {
    const poster = intro.querySelector(".curtain-poster");
    const canvas = intro.querySelector(".curtain-fabric");
    await Promise.all([poster.decode(), loadScene(scenes[0])]);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available.");

    const foldShade = document.createElement("canvas");
    foldShade.width = 512;
    foldShade.height = 1;
    const shadeContext = foldShade.getContext("2d");
    if (!shadeContext) throw new Error("Canvas is not available.");
    const shade = shadeContext.createLinearGradient(0, 0, foldShade.width, 0);
    [
      [0, "rgba(54, 68, 46, .10)"],
      [.09, "rgba(54, 68, 46, .02)"],
      [.18, "rgba(54, 68, 46, .22)"],
      [.25, "rgba(255, 255, 242, .10)"],
      [.39, "rgba(54, 68, 46, .19)"],
      [.47, "rgba(255, 255, 242, .10)"],
      [.63, "rgba(54, 68, 46, .23)"],
      [.71, "rgba(255, 255, 242, .09)"],
      [.86, "rgba(54, 68, 46, .19)"],
      [.94, "rgba(255, 255, 242, .08)"],
      [1, "rgba(54, 68, 46, .10)"],
    ].forEach(([position, color]) => shade.addColorStop(position, color));
    shadeContext.fillStyle = shade;
    shadeContext.fillRect(0, 0, foldShade.width, 1);

    const smooth = (value) => {
      const t = Math.max(0, Math.min(1, value));
      return t * t * (3 - 2 * t);
    };
    const duration = 2200;

    function draw(progress) {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(intro.clientWidth * pixelRatio));
      const height = Math.max(1, Math.round(intro.clientHeight * pixelRatio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.clearRect(0, 0, width, height);
      if (progress === 0) {
        context.drawImage(poster, 0, 0, width, height);
        return;
      }
      const gather = smooth(progress / .72);
      const release = smooth((progress - .38) / .62);
      const half = width / 2;
      const sourceHalf = poster.naturalWidth / 2;
      const tieY = .45;
      const fabricWidth = (y) => {
        const distance = y <= tieY ? (tieY - y) / tieY : (y - tieY) / (1 - tieY);
        const rounded = (Math.hypot(distance, .1) - .1) / (Math.hypot(1, .1) - .1);
        const shape = y <= tieY
          ? .14 + .48 * Math.pow(rounded, .75)
          : .14 + .76 * Math.pow(rounded, .9);
        const delay = y > tieY ? (y - tieY) * .14 : 0;
        const localGather = smooth((progress - delay) / (.72 - delay));
        return half * (1 - localGather * (1 - shape));
      };
      const offset = half * release;
      const step = Math.max(1, Math.ceil(height / 400));
      for (let y = 0; y < height; y += step) {
        const stripHeight = Math.min(step + 1, height - y);
        const sourceY = y / height * poster.naturalHeight;
        const sourceHeight = stripHeight / height * poster.naturalHeight;
        const row = (y + stripHeight / 2) / height;
        const cloth = fabricWidth(row);
        context.drawImage(poster, 0, sourceY, sourceHalf, sourceHeight, -offset, y, cloth, stripHeight);
        context.drawImage(poster, sourceHalf, sourceY, sourceHalf, sourceHeight, width - cloth + offset, y, cloth, stripHeight);
        context.globalAlpha = gather * .4;
        context.fillStyle = "#d1dcc2";
        context.fillRect(-offset, y, cloth, Math.min(step, height - y));
        context.fillRect(width - cloth + offset, y, cloth, Math.min(step, height - y));
        context.globalAlpha = gather * .7;
        context.drawImage(foldShade, 0, 0, foldShade.width, 1, -offset, y, cloth, Math.min(step, height - y));
        context.drawImage(foldShade, 0, 0, foldShade.width, 1, width - cloth + offset, y, cloth, Math.min(step, height - y));
        context.globalAlpha = 1;
      }

      const cloth = fabricWidth(tieY);
      if (cloth > 1 && progress > 0 && release < 1) {
        const y = height * tieY;
        const bandHeight = Math.max(pixelRatio, height * .007);
        const band = context.createLinearGradient(0, y - bandHeight, 0, y + bandHeight);
        band.addColorStop(0, "#a8b69e");
        band.addColorStop(.32, "#dce5d2");
        band.addColorStop(.68, "#c5d2b9");
        band.addColorStop(1, "#9fae96");
        context.save();
        context.globalAlpha = .85 * smooth(progress / .08);
        context.fillStyle = band;
        for (const right of [false, true]) {
          context.save();
          if (right) {
            context.translate(width, 0);
            context.scale(-1, 1);
          }
          context.translate(-offset, 0);
          const bandStart = cloth * (.06 + .72 * (1 - smooth(gather / .45)));
          context.beginPath();
          context.moveTo(bandStart, y - bandHeight * 1.25);
          context.quadraticCurveTo((bandStart + cloth) / 2, y - bandHeight * .7, cloth, y - bandHeight * .25);
          context.lineTo(cloth, y + bandHeight * 1.25);
          context.quadraticCurveTo((bandStart + cloth) / 2, y + bandHeight * .95, bandStart, y + bandHeight * .35);
          context.closePath();
          context.shadowColor = "rgba(55, 70, 48, .3)";
          context.shadowBlur = 2 * pixelRatio;
          context.shadowOffsetY = pixelRatio;
          context.fill();
          context.shadowColor = "transparent";
          context.strokeStyle = "rgba(80, 97, 72, .28)";
          context.lineWidth = .6 * pixelRatio;
          context.stroke();
          context.beginPath();
          context.moveTo(bandStart + (cloth - bandStart) * .06, y - bandHeight * .75);
          context.quadraticCurveTo((bandStart + cloth) / 2, y - bandHeight * .25, cloth * .98, y + bandHeight * .1);
          context.strokeStyle = "rgba(247, 250, 237, .45)";
          context.stroke();
          context.restore();
        }
        context.restore();
      }
    }

    draw(0);
    intro.classList.add("is-opening");
    await new Promise((resolve, reject) => {
      let start;
      function frame(time) {
        try {
          if (start === undefined) start = time;
          const progress = Math.min(1, (time - start) / duration);
          draw(progress);
          if (progress < 1) requestAnimationFrame(frame);
          else resolve();
        } catch (error) {
          reject(error);
        }
      }
      requestAnimationFrame(frame);
    });
  }

  async function openIntro() {
    if (introOpening) return;
    introOpening = true;
    playMusic(true);
    if (!reducedMotion.matches) {
      try {
        await animateCurtain();
      } catch (error) {
        console.error("Could not play the curtain opening animation:", error);
        announce(translate("The curtain animation could not be played.", "पर्दे का दृश्य नहीं चल सका।"));
        intro.classList.add("is-opening");
      }
      await wait(150);
    } else {
      intro.classList.add("is-opening");
    }
    scenes[0].classList.add("is-arriving");
    intro.classList.add("is-dissolving");
    await wait(reducedMotion.matches ? 0 : 700);
    intro.hidden = true;
    intro.classList.remove("is-opening", "is-dissolving");
    viewport.inert = false;
    navigation.inert = false;
    arrivalTimer = setTimeout(() => scenes[0].classList.remove("is-arriving"), reducedMotion.matches ? 0 : 800);
    document.querySelector("[data-cover-hit]").focus({ preventScroll: true });
    loadScene(scenes[1]);
  }

  layout();
  const deviceResizeObserver = new ResizeObserver(layout);
  deviceResizeObserver.observe(device);
  window.addEventListener("resize", layout);
  window.visualViewport?.addEventListener("resize", layout);
  scenes.forEach((scene, i) => {
    scene.inert = i !== current;
    scene.querySelectorAll(".event-copy > *, .scene-text:not(.ms-text) > *, .ms-text .ms-b")
      .forEach((element, index) => element.style.setProperty("--copy-index", index));
  });
  loadScene(scenes[0]);
  addGesture("mayra-mehendi", translate("Tap the balloon", "गुब्बारे को छुएँ"), [0, 1100, 340, 570], [170, 1340]);
  addGesture("cocktail", translate("Touch the mirror", "आईने को छुएँ"), [0, 1060, 450, 800], [190, 1320]);
  addGesture("haldi", translate("Tap to apply the haldi", "हल्दी लगाने के लिए छुएँ"), [240, 1390, 750, 470], [620, 1600]);
  addGesture("wedding", translate("Tap to shower blessings", "आशीर्वाद बरसाने के लिए छुएँ"), [200, 1080, 530, 780], [450, 1280]);

  const wardrobe = document.querySelector("[data-wardrobe]");
  const wardrobeOpen = wardrobe.querySelector("[data-wardrobe-open]");
  const wardrobeEntrance = wardrobe.querySelector("[data-wardrobe-entrance]");
  const wardrobeGallery = wardrobe.querySelector("[data-wardrobe-gallery]");
  const wardrobeTrack = wardrobe.querySelector("[data-wardrobe-track]");
  const wardrobeCards = [...wardrobeTrack.querySelectorAll(".wardrobe-card")];
  const wardrobePrevious = wardrobe.querySelector("[data-wardrobe-prev]");
  const wardrobeNext = wardrobe.querySelector("[data-wardrobe-next]");
  const wardrobeClose = wardrobe.querySelector("[data-wardrobe-close]");
  const wardrobePosition = wardrobe.querySelector("[data-wardrobe-position]");
  const wardrobeScene = wardrobe.closest(".scene");
  let wardrobeIndex = 0;

  function updateWardrobe() {
    const center = wardrobeTrack.scrollLeft + wardrobeTrack.clientWidth / 2;
    wardrobeIndex = wardrobeCards.reduce((closest, card, index) => {
      const distance = Math.abs(card.offsetLeft + card.offsetWidth / 2 - center);
      const closestCard = wardrobeCards[closest];
      return distance < Math.abs(closestCard.offsetLeft + closestCard.offsetWidth / 2 - center) ? index : closest;
    }, 0);
    wardrobePrevious.disabled = wardrobeIndex === 0;
    wardrobeNext.disabled = wardrobeIndex === wardrobeCards.length - 1;
    wardrobePosition.textContent = `${wardrobeIndex + 1} / ${wardrobeCards.length}`;
    const positionLabel = hindi
      ? `${wardrobeCards.length} में से ${wardrobeIndex + 1}`
      : `${wardrobeIndex + 1} of ${wardrobeCards.length}`;
    wardrobePosition.setAttribute("aria-label", `${wardrobeCards[wardrobeIndex].querySelector("h3").textContent}, ${positionLabel}`);
  }

  function showWardrobeCard(index) {
    const card = wardrobeCards[index];
    if (!card) return;
    wardrobeTrack.scrollTo({
      left: card.offsetLeft - (wardrobeTrack.clientWidth - card.offsetWidth) / 2,
      behavior: reducedMotion.matches ? "auto" : "smooth"
    });
  }

  wardrobeOpen.addEventListener("click", async () => {
    wardrobeOpen.disabled = true;
    wardrobeOpen.setAttribute("aria-expanded", "true");
    wardrobe.classList.add("is-opening");
    if (!reducedMotion.matches) await wait(1100);
    wardrobeEntrance.hidden = true;
    wardrobeGallery.hidden = false;
    wardrobe.classList.add("is-open");
    updateWardrobe();
    if (!wardrobeScene.inert) wardrobeTrack.focus({ preventScroll: true });
  });
  wardrobeClose.addEventListener("click", async () => {
    const navigationToken = request;
    wardrobeClose.disabled = true;
    wardrobeTrack.scrollLeft = 0;
    wardrobeGallery.hidden = true;
    wardrobeEntrance.hidden = false;
    wardrobe.classList.remove("is-open", "is-opening");
    wardrobe.classList.add("is-closing");
    if (!reducedMotion.matches) await wait(1350);
    wardrobe.classList.remove("is-closing");
    wardrobeOpen.disabled = false;
    wardrobeOpen.setAttribute("aria-expanded", "false");
    wardrobeClose.disabled = false;
    if (navigationToken === request && scenes[current] === wardrobeScene) {
      navigate(scenes.indexOf(wardrobeScene) + 1);
    }
  });
  wardrobePrevious.addEventListener("click", () => showWardrobeCard(wardrobeIndex - 1));
  wardrobeNext.addEventListener("click", () => showWardrobeCard(wardrobeIndex + 1));
  wardrobeTrack.addEventListener("scroll", updateWardrobe, { passive: true });
  wardrobeGallery.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    event.stopPropagation();
    showWardrobeCard(wardrobeIndex + (event.key === "ArrowRight" ? 1 : -1));
  });
  dots.forEach((dot, i) => {
    dot.setAttribute("aria-label", translate(`Scene ${i + 1} of ${scenes.length}`, `दृश्य ${i + 1}, कुल ${scenes.length}`));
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
  watchMusic(audio);
  mute.addEventListener("click", () => {
    if (!volumePanel.hidden) {
      closeVolumePanel();
      return;
    }
    volumePanel.hidden = false;
    mute.setAttribute("aria-expanded", "true");
    mute.setAttribute("aria-label", translate("Close volume controls", "आवाज़ के विकल्प बंद करें"));
    volumeSlider.focus();
    if (!musicVolumeAvailable) showVolumeUnavailable();
    if ((audio.paused || (musicContext && musicContext.state !== "running")) && musicVolume > 0) playMusic();
  });
  volumeSlider.addEventListener("input", () => {
    changeMusicVolume(Number(volumeSlider.value) / 100);
  });
  volumeMute.addEventListener("click", () => changeMusicVolume(musicVolume > 0 ? 0 : previousMusicVolume));
  document.addEventListener("pointerdown", (event) => {
    if (!volumePanel.hidden && !volumePanel.contains(event.target) && !mute.contains(event.target)) closeVolumePanel();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !volumePanel.hidden) {
      event.preventDefault();
      closeVolumePanel(true);
    }
  });
  document.addEventListener("focusin", (event) => {
    if (!volumePanel.hidden && !volumePanel.contains(event.target) && !mute.contains(event.target)) closeVolumePanel();
  });
  document.querySelector("[data-cover-hit]").addEventListener("click", () => navigate(1, true));
  document.querySelector("[data-advance]").addEventListener("click", () => navigate(2, true));
  document.querySelector("[data-replay]").addEventListener("click", () => navigate(0));
  document.querySelector("[data-open-contacts]").addEventListener("click", () => familyDialog.showModal());
  [familyDialog, shareDialog].forEach((modal) => {
    modal.querySelector("[data-close-dialog]").addEventListener("click", () => modal.close());
    modal.addEventListener("click", (event) => {
      if (event.target === modal) modal.close();
    });
  });

  document.querySelector("[data-save-dates]").addEventListener("click", () => {
    try {
      const escapeText = (text) => text.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, "\\$&");
      const encoder = new TextEncoder();
      const foldLine = (line) => {
        let folded = "";
        let bytes = 0;
        for (const character of line) {
          const length = encoder.encode(character).length;
          if (bytes + length > 75) {
            folded += "\r\n ";
            bytes = 1;
          }
          folded += character;
          bytes += length;
        }
        return folded;
      };
      const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
      const couple = translate("Archika & Dipesh", "अर्चिका संग दिपेश");
      const location = translate(
        "Ridhi Resorts, Mansarovar Extension, Jaipur, Rajasthan",
        "रिद्धि रिसॉर्ट्स, मानसरोवर एक्सटेंशन, जयपुर, राजस्थान"
      );
      const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Archika Dipesh//Wedding Invitation//EN", "CALSCALE:GREGORIAN"];
      document.querySelectorAll("[data-calendar-start]").forEach((event) => {
        lines.push(
          "BEGIN:VEVENT",
          `UID:${event.dataset.calendarId}-2027@archikawedsdipesh.in`,
          `DTSTAMP:${stamp}`,
          `DTSTART:${event.dataset.calendarStart}`,
          `DTEND:${event.dataset.calendarEnd}`,
          `SUMMARY:${escapeText(`${couple} - ${event.dataset.calendarTitle}`)}`,
          `LOCATION:${escapeText(location)}`,
          `DESCRIPTION:${escapeText(translate("Join us for the celebration. Times are in India Standard Time.", "हमारे उत्सव में सम्मिलित हों। सभी समय भारतीय मानक समय के अनुसार हैं।"))}`,
          "END:VEVENT"
        );
      });
      lines.push("END:VCALENDAR");
      const url = URL.createObjectURL(new Blob([lines.map(foldLine).join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `archika-dipesh-dates${hindi ? "-hi" : ""}.ics`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      announce(translate("Open the downloaded calendar file to add all four events.", "चारों कार्यक्रम जोड़ने के लिए डाउनलोड की गई कैलेंडर फ़ाइल खोलें।"));
    } catch (error) {
      console.error("Could not save wedding dates:", error);
      announce(translate("The dates could not be saved. Please try again.", "तिथियाँ सहेजी नहीं जा सकीं। कृपया फिर से प्रयास करें।"));
    }
  });

  const shareUrl = `https://archikawedsdipesh.in/${hindi ? "hindi/" : ""}`;
  document.querySelector("[data-shower-blessings]").addEventListener("click", () => {
    const scene = scenes.find((item) => item.dataset.scene === "real-us");
    scene.querySelectorAll(".blessing-petal").forEach((petal) => petal.remove());
    showerPetals(scene, true);
    announce(translate("Thank you for your love and blessings.", "आपके स्नेह और आशीर्वाद के लिए धन्यवाद।"));
  });
  const shareTitle = translate("Archika & Dipesh's Wedding", "अर्चिका संग दिपेश का विवाह");
  const shareText = translate(
    `With joyful hearts and the blessings of our families,
*Archika & Dipesh*
invite you to celebrate their wedding.

28 – 30 January 2027
Ridhi Resorts, Jaipur

Your presence would make our celebration complete.
View your invitation: ${shareUrl}`,
    `हर्षित मन और अपने परिवारों के आशीर्वाद के साथ,
*अर्चिका संग दिपेश*
आपको अपने विवाह समारोह में सप्रेम आमंत्रित करते हैं।

28 – 30 जनवरी 2027
रिद्धि रिसॉर्ट्स, जयपुर

आपकी उपस्थिति हमारे उत्सव को पूर्ण करेगी।
अपना निमंत्रण देखें: ${shareUrl}`
  );
  const shareLink = shareDialog.querySelector("[data-share-link]");
  const shareStatus = shareDialog.querySelector("[data-share-status]");
  shareLink.value = shareUrl;
  shareDialog.querySelector("[data-share-whatsapp]").href = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  document.querySelector("[data-share-card]").addEventListener("click", async () => {
    shareStatus.textContent = "";
    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText });
        return;
      } catch (error) {
        if (error.name === "AbortError") return;
        console.error("Could not share invitation:", error);
        shareStatus.textContent = translate("Sharing could not be opened. Use the options below instead.", "साझा करने का विकल्प नहीं खुल सका। नीचे दिए विकल्पों का उपयोग करें।");
      }
    }
    shareDialog.showModal();
  });
  shareDialog.querySelector("[data-copy-link]").addEventListener("click", async () => {
    if (!navigator.clipboard?.writeText) {
      shareLink.select();
      shareStatus.textContent = translate("Select and copy the invitation link above.", "ऊपर दिए निमंत्रण लिंक को चुनकर कॉपी करें।");
      return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      shareStatus.textContent = translate("Invitation link copied.", "निमंत्रण लिंक कॉपी हो गया।");
    } catch (error) {
      console.error("Could not copy invitation link:", error);
      shareLink.select();
      shareStatus.textContent = translate("The link could not be copied automatically. Select and copy it above.", "लिंक अपने आप कॉपी नहीं हुआ। ऊपर दिए लिंक को चुनकर कॉपी करें।");
    }
  });
  document.querySelector("[data-open-rsvp]").addEventListener("click", () => {
    if (rsvpFormUrl) {
      const hosted = dialog.querySelector("[data-rsvp-hosted]");
      const frame = hosted.querySelector("iframe");
      const link = hosted.querySelector("a");
      const frameContainer = hosted.querySelector("[data-rsvp-frame]");
      const loading = hosted.querySelector("[data-rsvp-loading]");
      dialog.querySelector("[data-rsvp-legacy]").hidden = true;
      hosted.hidden = false;
      try {
        const url = new URL(rsvpFormUrl);
        if (url.protocol !== "https:" || url.hostname !== "script.google.com" || !url.pathname.endsWith("/exec")) {
          throw new Error("RSVP form URL must be a deployed Google Apps Script URL.");
        }
        url.searchParams.set("lang", hindi ? "hi" : "en");
        link.href = url.href;
        link.hidden = false;
        if (!frame.src) {
          const ring = loading.querySelector(".ls-rsvp-loading__ring");
          let frameLoaded = false;
          let cycleCompleted = reducedMotion.matches;
          const revealForm = () => {
            if (!frameLoaded || !cycleCompleted) return;
            ring.removeEventListener("animationiteration", finishCycle);
            reducedMotion.removeEventListener("change", handleMotionChange);
            loading.hidden = true;
            delete frameContainer.dataset.loading;
            frame.removeAttribute("aria-busy");
          };
          const finishCycle = () => {
            cycleCompleted = true;
            revealForm();
          };
          const handleMotionChange = (event) => {
            if (event.matches) finishCycle();
          };
          loading.hidden = false;
          frameContainer.dataset.loading = "true";
          frame.setAttribute("aria-busy", "true");
          ring.addEventListener("animationiteration", finishCycle, { once: true });
          reducedMotion.addEventListener("change", handleMotionChange);
          frame.addEventListener("load", () => {
            frameLoaded = true;
            revealForm();
          }, { once: true });
          frame.src = url.href;
        }
        frame.hidden = false;
      } catch (error) {
        console.error("Could not open RSVP form:", error);
        hosted.querySelector("[role='alert']").textContent = translate(
          "The RSVP form is not configured correctly. Please contact the family.",
          "उपस्थिति फॉर्म सही ढंग से सेट नहीं है। कृपया परिवार से संपर्क करें।"
        );
      }
    }
    dialog.showModal();
  });
  dialog.querySelector(".ls-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.querySelector("form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = dialog.querySelector(".ls-error");
    const status = dialog.querySelector(".ls-rsvp-status");
    const link = dialog.querySelector(".ls-rsvp-whatsapp");
    error.textContent = "";
    status.textContent = "";
    link.hidden = true;

    const name = form.elements.namedItem("guestName").value.trim();
    const phone = form.elements.namedItem("mobileNumber").value.trim();
    const guests = form.elements.namedItem("familyGuestCount").value;
    const message = form.elements.namedItem("message").value.trim();
    if (!name || !message) {
      error.textContent = translate("Please enter your name and a message.", "कृपया अपना नाम और संदेश लिखें।");
      form.elements.namedItem(!name ? "guestName" : "message").focus();
      return;
    }

    const text = [
      translate("RSVP for Archika & Dipesh's wedding", "अर्चिका एवं दिपेश के विवाह में उपस्थिति की पुष्टि"),
      `${translate("Name", "नाम")}: ${name}`,
      `${translate("Phone", "फोन")}: ${phone}`,
      `${translate("Number of guests", "मेहमानों की संख्या")}: ${guests}`,
      `${translate("Message", "संदेश")}: ${message}`
    ].join("\n");
    link.href = `https://wa.me/918824871870?text=${encodeURIComponent(text)}`;
    link.hidden = false;
    status.textContent = translate(
      "Please send the message in WhatsApp to complete your RSVP. If it did not open, use the link below.",
      "उपस्थिति की पुष्टि के लिए व्हाट्सऐप में संदेश भेजें। यदि वह नहीं खुला, तो नीचे दिए गए लिंक का उपयोग करें।"
    );
    link.click();
  });
  document.addEventListener("keydown", (event) => {
    if (!intro.hidden || !volumePanel.hidden || dialog.open || familyDialog.open || shareDialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") navigate(current + 1);
    if (event.key === "ArrowLeft") navigate(current - 1);
  });
})();
