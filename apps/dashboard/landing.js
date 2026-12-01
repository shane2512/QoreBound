/* global document, window, IntersectionObserver, requestAnimationFrame, setInterval, clearInterval, setTimeout */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const clamp = (n) => Math.max(0, Math.min(1, n));

/* payment simulation */
const recipient = $("#recipient");
const amount = $("#value");
const result = $("#result");
function preview() {
  let reason = "";
  if (recipient.querySelector("input:checked")?.value !== "Electricity Provider")
    reason = "Your permission covers Electricity Provider only.";
  else if (!amount.validity.valid || !(amount.valueAsNumber > 0))
    reason = "Enter a positive amount with up to six decimal places.";
  else if (amount.valueAsNumber > 10) reason = "The amount exceeds the 10 QOR per-payment limit.";
  result.dataset.blocked = String(Boolean(reason));
  result.textContent = reason
    ? "Blocked before signing. " + reason
    : "Eligible for review. The recipient and amount match this example permission.";
}
recipient.addEventListener("change", preview);
amount.addEventListener("input", preview);
preview();
$("#blocked").addEventListener("click", () => {
  recipient.querySelector('input[value="Unknown wallet"]').checked = true;
  preview();
  result.scrollIntoView({ block: "nearest" });
});
$(".terminal").addEventListener("submit", (event) => event.preventDefault());

const setup = $("#setup");
$("#onboard").addEventListener("click", () => setup.showModal());

/* hero tube geometry (one path, several shading strokes) */
for (const pipe of $$(".pipe"))
  pipe.setAttribute(
    "d",
    "M1260 90C1020-40 900 190 1010 250S860 420 560 430S60 560 140 640S520 560 760 510S1130 520 1090 800",
  );

/* marquee content */
const ticker = $(".ticker");
for (let i = 0; i < 2; i++)
  ticker.append(make("span", "", (ticker.dataset.loop + "  ✦  ").repeat(8)));
$$("[data-wall]").forEach((row, r) => {
  const words = ["Get QoreBound", "Set a limit", "Check it", "Sign it"];
  for (let i = 0; i < 10; i++)
    row.append(
      make(
        "span",
        "tile" + ((i + r) % 3 === 0 ? " lean" : ""),
        i % 2 ? words[(i + r) % 4] : words[0],
      ),
    );
});

/* tabs */
const tabs = $$('[role="tab"]');
function selectTab(tab) {
  for (const item of tabs) {
    const on = item === tab;
    item.setAttribute("aria-selected", String(on));
    item.tabIndex = on ? 0 : -1;
    const panel = $("#" + item.getAttribute("aria-controls"));
    panel.hidden = !on;
    if (on && gsapReady())
      window.gsap.from(panel.children, {
        autoAlpha: 0,
        y: 18,
        filter: "blur(6px)",
        duration: 0.7,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "all",
      });
  }
}
tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = tabs[(index + step + tabs.length) % tabs.length];
    selectTab(next);
    next.focus();
  });
});

/* nav */
const header = $("header");
const plus = $(".plus");
let menuOverride = null;
const narrow = window.matchMedia("(max-width: 820px)");
function setMenu(open) {
  header.classList.toggle("closed", !open);
  plus.setAttribute("aria-expanded", String(open));
}
plus.addEventListener("click", () => {
  menuOverride = header.classList.contains("closed");
  setMenu(menuOverride);
});
$$("header nav a").forEach((link, i) => link.style.setProperty("--i", i));

/* security slider */
const slides = $$(".slide");
const dots = $(".dots");
let slide = 0;
slides.forEach((_, i) => {
  const dot = make("button");
  dot.type = "button";
  dot.setAttribute("aria-label", "Slide " + (i + 1));
  dot.addEventListener("click", () => showSlide(i));
  dots.append(dot);
});
function showSlide(next) {
  slide = (next + slides.length) % slides.length;
  slides.forEach((item, i) => item.classList.toggle("on", i === slide));
  [...dots.children].forEach((dot, i) => dot.setAttribute("aria-current", String(i === slide)));
  if (!gsapReady()) return;
  const active = slides[slide];
  window.gsap.fromTo(
    $$("h3 .ch", active),
    { autoAlpha: 0, x: 40 },
    { autoAlpha: 1, x: 0, duration: 0.5, stagger: 0.028, ease: "power3.out", overwrite: true },
  );
  window.gsap.fromTo(
    $$("p, i", active),
    { autoAlpha: 0, y: 28 },
    { autoAlpha: 1, y: 0, duration: 0.7, delay: 0.25, stagger: 0.12, ease: "power3.out" },
  );
}
$(".prev").addEventListener("click", () => showSlide(slide - 1));
$(".next").addEventListener("click", () => showSlide(slide + 1));

/* split headings into letters / words, keeping markup and an accessible name */
function split(element, byWord) {
  element.setAttribute("aria-label", element.innerText.replace(/\s+/g, " ").trim());
  const walk = document.createTreeWalker(element, window.NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walk.nextNode()) texts.push(walk.currentNode);
  for (const node of texts) {
    if (node.parentElement.closest(".chip") || !node.textContent.trim()) continue;
    const pieces = node.textContent.split(/(\s+)/).map((word) => {
      if (!word.trim()) return document.createTextNode(word);
      const outer = make("span", byWord ? "word wd" : "word", byWord ? word : "");
      outer.setAttribute("aria-hidden", "true");
      if (!byWord) for (const letter of word) outer.append(make("span", "ch", letter));
      return outer;
    });
    node.replaceWith(...pieces);
  }
}

const still = window.matchMedia("(prefers-reduced-motion: reduce)");
function gsapReady() {
  return Boolean(window.gsap) && !still.matches;
}

$$("[data-letters], .slide h3").forEach((element) => split(element, false));
$$("[data-words]").forEach((element) => split(element, true));
showSlide(0);

/* endless belts: duplicate once, hidden from assistive tech */
function loop(track) {
  for (const child of [...track.children]) {
    const copy = child.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    track.append(copy);
  }
}

if (gsapReady()) {
  const gsap = window.gsap;

  /* intro: wordmark rolls like sliced reels, left to right */
  const wordmark = $(".wordmark");
  const letters = [...wordmark.textContent];
  wordmark.textContent = "";
  // CSS transitions would fight the tweens, so they are off until the intro ends
  document.body.classList.add("booting");
  const intro = gsap.timeline({ onComplete: () => document.body.classList.remove("booting") });
  letters.forEach((letter, i) => {
    const reel = make("span", "reel");
    reel.setAttribute("aria-hidden", "true");
    const strip = make("span");
    strip.append(
      make("b", "", letter),
      make("b", "cut", letter),
      make("b", "cut", letter),
      make("b", "cut", letter),
      make("b", "", letter),
    );
    reel.append(strip);
    wordmark.append(reel);
    intro.fromTo(
      strip,
      { yPercent: 0 },
      { yPercent: -80, duration: 1.15, ease: "power2.inOut" },
      0.15 + i * 0.055,
    );
  });
  intro
    .from(
      ".hero .sticker",
      { scale: 0, rotation: -90, duration: 0.55, stagger: 0.17, ease: "back.out(1.6)" },
      0.45,
    )
    .from(".hero .buttons > *", { autoAlpha: 0, y: 18, duration: 0.45, stagger: 0.1 }, 0.5)
    .from(
      "header > *, header nav a",
      { y: -70, duration: 0.5, stagger: 0.03, ease: "power3.out", clearProps: "transform" },
      0.65,
    )
    .from(
      ".tagline .wd",
      { autoAlpha: 0, y: 36, duration: 0.6, stagger: 0.12, ease: "power3.out" },
      1.15,
    );

  gsap.config({ nullTargetWarn: false });

  /* in-view reveals */
  const seen = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        seen.unobserve(target);
        if (target.matches("[data-letters]")) {
          gsap.to($$(".ch", target), {
            autoAlpha: 1,
            x: 0,
            duration: 0.45,
            stagger: 0.03,
            ease: "power2.out",
          });
          gsap.from($$(".chip", target), {
            scale: 0,
            rotation: -120,
            duration: 0.7,
            delay: 0.3,
            stagger: 0.14,
            ease: "back.out(1.5)",
          });
        } else if (target.matches("[data-words]"))
          gsap.to($$(".wd", target), {
            autoAlpha: 1,
            y: 0,
            duration: 0.7,
            stagger: 0.06,
            ease: "power3.out",
          });
        else
          gsap.to(target.matches("[data-deal]") ? target.children : target, {
            autoAlpha: 1,
            y: 0,
            rotation: 0,
            duration: 0.9,
            stagger: 0.16,
            ease: "power4.out",
            clearProps: "transform",
          });
      }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  $$("[data-letters]").forEach((element) => {
    gsap.set($$(".ch", element), { autoAlpha: 0, x: 26 });
    seen.observe(element);
  });
  $$("[data-words]:not(.tagline)").forEach((element) => {
    gsap.set($$(".wd", element), { autoAlpha: 0, y: 30 });
    seen.observe(element);
  });
  $$("[data-rise], [data-deal]").forEach((element) => {
    gsap.set(element.matches("[data-deal]") ? element.children : element, {
      autoAlpha: 0,
      y: 90,
      rotation: 5,
    });
    seen.observe(element);
  });

  /* belts drift forever; the card belt slows under the pointer */
  const belt = $("[data-belt]");
  loop(belt);
  const drift = gsap.to(belt, { xPercent: -50, duration: 28, ease: "none", repeat: -1 });
  const slow = (speed) => gsap.to(drift, { timeScale: speed, duration: 0.6 });
  belt.addEventListener("pointerenter", () => slow(0.12));
  belt.addEventListener("pointerleave", () => slow(1));
  $$("[data-loop-row]").forEach((row) => {
    loop(row);
    const back = Number(row.dataset.loopRow) > 0;
    gsap.fromTo(
      row,
      { xPercent: back ? -50 : 0 },
      { xPercent: back ? 0 : -50, duration: 24, ease: "none", repeat: -1 },
    );
  });
  const ladder = $(".ladder ul");
  loop(ladder);
  // half the list plus half a gap, so the repeat is seamless
  gsap.to(ladder, {
    y: () => -(ladder.scrollHeight + 12) / 2,
    duration: 16,
    ease: "none",
    repeat: -1,
  });

  /* wall tiles flip one at a time */
  const tiles = $$(".wall .tile");
  setInterval(() => {
    const tile = tiles[Math.floor(Math.random() * tiles.length)];
    tile.classList.add("flip");
    setTimeout(() => {
      tile.classList.remove("flip");
      tile.classList.toggle("lean");
    }, 280);
  }, 320);

  /* security slider autoplay, paused while the reader is on it */
  const slider = $(".slider");
  let timer;
  const play = () => {
    clearInterval(timer);
    timer = setInterval(() => showSlide(slide + 1), 3800);
  };
  const pause = () => clearInterval(timer);
  slider.addEventListener("pointerenter", pause);
  slider.addEventListener("pointerleave", play);
  slider.addEventListener("focusin", pause);
  slider.addEventListener("focusout", play);
  play();

  /* pointer depth on hero stickers */
  $(".hero").addEventListener("pointermove", (event) => {
    const x = event.clientX / window.innerWidth - 0.5;
    const y = event.clientY / window.innerHeight - 0.5;
    for (const item of $$(".hero .sticker"))
      gsap.to(item, {
        x: x * item.dataset.depth,
        y: y * item.dataset.depth,
        duration: 0.8,
        ease: "power3.out",
        overwrite: "auto",
      });
  });
}

/* scroll-linked scenes */
const fan = $(".fan");
const phones = $$(".phone");
const deck = $(".deck");
const cards = $$(".deck-track .card");
const walls = $$("[data-wall]");
const arts = $$("[data-parallax]");
const progress = (element) => {
  const box = element.getBoundingClientRect();
  return clamp(-box.top / (box.height - window.innerHeight));
};
const passing = (element) => {
  const box = element.getBoundingClientRect();
  return (window.innerHeight - box.top) / (window.innerHeight + box.height);
};
let queued = false;
function scene() {
  queued = false;
  const y = window.scrollY;
  header.classList.toggle("stuck", y > 26);
  setMenu(menuOverride ?? (y < window.innerHeight * 0.5 && !narrow.matches));
  if (still.matches) return;
  if (y < window.innerHeight) {
    $(".hero .tube").style.transform = `translateY(${y * 0.22}px) rotate(${y * 0.006}deg)`;
    $(".wordmark").style.transform = `translateY(${y * 0.1}px)`;
  }
  /* phones rise upright, fan into a V, then straighten and leave */
  const rise = clamp(passing(fan) * 3.4 - 0.2);
  const p = progress(fan);
  const open = clamp(p / 0.35) * (1 - clamp((p - 0.72) / 0.25));
  phones.forEach((phone, i) => {
    const side = i ? 1 : -1;
    phone.style.transform = `translate(${side * (54 + open * 6)}%, ${(1 - rise) * 60}vh) rotate(${side * open * 15}deg) rotateY(${-side * open * 18}deg)`;
  });
  fan.querySelector(".tube").style.transform = `rotate(${p * 16 - 8}deg) scale(${1 + p * 0.15})`;
  /* deck: each card slides in and tucks the previous one behind it */
  const at = progress(deck) * (cards.length - 1);
  cards.forEach((card, i) => {
    const offset = i - at;
    const x = offset > 0 ? offset * 105 : offset * 14;
    const tuck = clamp(-offset);
    card.style.transform = `translateX(${x}%) rotate(${-tuck * 6}deg) scale(${1 - tuck * 0.08})`;
    card.style.visibility = offset < -1.4 ? "hidden" : "";
  });
  for (const row of walls) {
    const t = passing(row.parentElement);
    const direction = Number(row.dataset.wall);
    row.style.transform = `translateX(${direction < 0 ? -t * 900 : t * 900 - 1100}px)`;
  }
  for (const art of arts) {
    const t = passing(art) - 0.5;
    [...art.children].forEach(
      (child, i) => (child.style.translate = `0 ${t * ((i % 3) + 1) * -50}px`),
    );
  }
}
function schedule() {
  if (!queued) {
    queued = true;
    requestAnimationFrame(scene);
  }
}
window.addEventListener("scroll", schedule, { passive: true });
window.addEventListener("resize", schedule);
still.addEventListener("change", schedule);
schedule();

/* inertial wheel scrolling (what Lenis does, for mouse wheels only) */
let target = window.scrollY;
let gliding = false;
function glide() {
  const now = window.scrollY;
  const next = now + (target - now) * 0.11;
  window.scrollTo(
    0,
    Math.abs(target - now) < 1.5 ? target : Math.round(next + Math.sign(target - now) * 0.5),
  );
  if (Math.abs(target - window.scrollY) > 1) requestAnimationFrame(glide);
  else gliding = false;
}
window.addEventListener(
  "wheel",
  (event) => {
    if (still.matches || event.ctrlKey || setup.open || document.body.classList.contains("warping"))
      return;
    // trackpads already glide; only take over notched wheels
    if (event.deltaMode === 0 && Math.abs(event.deltaY) < 50) return;
    event.preventDefault();
    if (!gliding) target = window.scrollY;
    const limit = document.documentElement.scrollHeight - window.innerHeight;
    const delta = event.deltaY * (event.deltaMode === 1 ? 32 : 1);
    target = Math.max(0, Math.min(limit, target + delta));
    if (!gliding) {
      gliding = true;
      requestAnimationFrame(glide);
    }
  },
  { passive: false },
);

/* menu jumps: page shrinks to a card, the carousel turns, the destination zooms in */
const main = $("main");
const warp = $(".warp");
const panels = $$(".warp i");
function jump(element) {
  window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY);
  target = window.scrollY;
  scene();
}
function travel(element) {
  const gsap = window.gsap;
  const top = window.scrollY - main.offsetTop;
  const bottom = main.offsetHeight - top - window.innerHeight;
  document.body.classList.add("warping");
  gliding = false;
  target = window.scrollY;
  gsap.set(main, {
    transformOrigin: `50% ${top + window.innerHeight / 2}px`,
    clipPath: `inset(${top}px 0px ${bottom}px 0px round 0px)`,
  });
  gsap.set(warp, { autoAlpha: 1, backgroundColor: "#1e1e1e" });
  gsap.set(panels, {
    scale: 0.42,
    xPercent: (i) => [-48, 48, 96][i],
    rotationY: (i) => [34, -34, -34][i],
  });
  gsap
    .timeline({
      onComplete: () => {
        document.body.classList.remove("warping");
        element.setAttribute("tabindex", "-1");
        element.focus({ preventScroll: true });
      },
    })
    .to(main, {
      scale: 0.42,
      clipPath: `inset(${top}px 0px ${bottom}px 0px round 60px)`,
      duration: 0.55,
      ease: "power3.inOut",
    })
    .to(main, {
      x: () => -window.innerWidth * 0.52,
      rotationY: 30,
      autoAlpha: 0,
      duration: 0.55,
      ease: "power2.inOut",
    })
    .to(
      panels,
      {
        xPercent: (i) => [-96, 0, 48][i],
        rotationY: (i) => [34, 0, -34][i],
        duration: 0.55,
        ease: "power2.inOut",
      },
      "<",
    )
    .add(() => {
      gsap.set(main, { clearProps: "all" });
      jump(element);
    })
    .to(panels[1], { scale: 1, borderRadius: 0, duration: 0.6, ease: "power3.inOut" }, "+=0.1")
    .to(
      [panels[0], panels[2]],
      { xPercent: (i) => (i ? 140 : -160), duration: 0.5, ease: "power3.in" },
      "<",
    )
    .to(warp, { autoAlpha: 0, duration: 0.35 })
    .add(() => {
      gsap.set(panels, { clearProps: "borderRadius" });
      gsap.from($$(".ch, .wd", element), { autoAlpha: 0, y: 24, duration: 0.5, stagger: 0.025 });
    }, "<");
}
$$('a[href^="#"]').forEach((link) =>
  link.addEventListener("click", (event) => {
    const hash = link.getAttribute("href");
    if (hash === "#main") return;
    event.preventDefault();
    if (hash === "#welcome" && !link.closest("footer")) return setup.showModal();
    const element = $(hash);
    menuOverride = null;
    window.history.pushState(null, "", hash);
    if (gsapReady() && !document.body.classList.contains("warping")) travel(element);
    else jump(element);
  }),
);
