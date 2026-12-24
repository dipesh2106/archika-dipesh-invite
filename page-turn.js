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
    shade.animate([{ opacity: 0 }, { opacity: .55, offset: .6 }, { opacity: .8 }], {
      duration: 1600, easing: "ease-in-out", fill: "forwards"
    });

    const animation = outgoing.animate([
      { transformOrigin: "left center", transform: "perspective(1400px) rotateY(0deg)" },
      { transformOrigin: "left center", transform: "perspective(1400px) rotateY(-32deg)", offset: .42 },
      { transformOrigin: "left center", transform: "perspective(1400px) rotateY(-90deg)" }
    ], { duration: 1600, easing: "cubic-bezier(.45, 0, .2, 1)", fill: "forwards" });
    animation.finished.then(() => shade.remove(), () => shade.remove());
    event.detail.animation = animation;
  });
})();
