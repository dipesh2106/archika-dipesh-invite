(() => {
  "use strict";

  const viewport = document.querySelector("[data-stage-viewport]");
  viewport.addEventListener("invite:page-turn", (event) => {
    const { outgoing, incoming } = event.detail;
    outgoing.style.zIndex = "3";
    incoming.style.zIndex = "2";

    const shade = document.createElement("span");
    shade.setAttribute("aria-hidden", "true");
    Object.assign(shade.style, {
      position: "absolute",
      inset: "0",
      zIndex: "800",
      pointerEvents: "none",
      background: "linear-gradient(to right, #45372b66, transparent 35%, #fff9 78%, #624a3977)"
    });
    outgoing.append(shade);
    const options = { duration: 2500, easing: "cubic-bezier(.42, 0, .22, 1)", fill: "forwards" };
    shade.animate([{ opacity: 0 }, { opacity: .8 }], options);

    const animation = outgoing.animate([
      { transformOrigin: "left center", transform: "perspective(1400px) rotateY(0deg)" },
      { transformOrigin: "left center", transform: "perspective(1400px) rotateY(-90deg)" }
    ], options);
    animation.finished.then(() => shade.remove(), () => shade.remove());
    event.detail.animation = animation;
  });
})();
