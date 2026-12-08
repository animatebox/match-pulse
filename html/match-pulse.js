/**
 * AnimateBox.dev — Match Pulse (HTML/JS)
 * https://animatebox.dev
 *
 * Text is found rather than typed, one character at a time — the way an editor
 * highlights every match of a search. Every place a glyph occurs lights up at
 * once (quickly in reading order), then the highlight fades while the letter
 * stays. The most common characters are searched first, so the text fills from
 * scattered e's and t's, faster and faster, until the rare ones complete it.
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

/* Classic script — expects window.gsap / SplitText from vendor/gsap/dist/*.min.js (file:// safe). */
const gsap = globalThis.gsap;
const SplitText = globalThis.SplitText;
if (!gsap) {
  throw new Error(
    "createMatchPulse: window.gsap missing — load ../vendor/gsap/dist/gsap.min.js first",
  );
}
if (!SplitText) {
  throw new Error(
    "createMatchPulse: window.SplitText missing — load ../vendor/gsap/dist/SplitText.min.js after gsap.min.js",
  );
}
gsap.registerPlugin(SplitText);

/** Letters of English, most common first — settles frequency ties. */
const ORDER = "etaoinshrdlucmfwypvbgkjqxz";

const DEFAULTS = {
  /**
   * Pace map: font-size (px) → seconds between two searches.
   * Small type is quicker; large type is slower.
   */
  small: { size: 20, first: 0.09, last: 0.03 },
  big: { size: 80, first: 0.16, last: 0.07 },
  /** Seconds between two matches of one search lighting up (reading order) */
  scan: 0.004,
  /** Seconds a match stays highlighted before its highlight fades */
  hold: 0.06,
  /** Auto-play on create (honors reduced motion → show) */
  autoplay: true,
  /** Replay when the root is clicked */
  replayOnClick: true,
  /** Theme tokens applied as CSS variables */
  color: null,
  matchColor: null,
  matchBg: null,
};

/**
 * @param {HTMLElement} root
 * @param {typeof DEFAULTS} opts
 */
function applyTheme(root, opts) {
  if (opts.color) root.style.setProperty("--ab-mp-color", opts.color);
  if (opts.matchColor) root.style.setProperty("--ab-mp-match", opts.matchColor);
  if (opts.matchBg) root.style.setProperty("--ab-mp-match-bg", opts.matchBg);
}

/**
 * @param {string} key
 */
function rank(key) {
  const i = ORDER.indexOf(key);
  return i === -1 ? ORDER.length : i;
}

/**
 * @param {HTMLElement | string} target
 * @param {Partial<typeof DEFAULTS>} options
 * @returns {{
 *   play: () => void;
 *   reset: () => void;
 *   show: () => void;
 *   refresh: () => void;
 *   setOptions: (next: object) => void;
 *   destroy: () => void;
 * }}
 */
function createMatchPulse(target, options = {}) {
  const root =
    typeof target === "string" ? document.querySelector(target) : target;
  if (!root) throw new Error("createMatchPulse: root element not found");

  const opts = { ...DEFAULTS, ...options };
  // Nested pace objects — shallow merge above leaves them shared; clone them.
  opts.small = { ...DEFAULTS.small, ...(options.small || {}) };
  opts.big = { ...DEFAULTS.big, ...(options.big || {}) };

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  root.classList.add("ab-match-pulse");
  root.dataset.animatebox = "match-pulse";
  root.dataset.abBrand = "AnimateBox.dev";
  applyTheme(root, opts);

  const lineEls = [...root.querySelectorAll("[data-line]")];
  if (!lineEls.length) {
    throw new Error("createMatchPulse: mark each line with [data-line]");
  }

  const plain = lineEls.map((line) => line.textContent.trim()).join(" ");
  const sr = document.createElement("p");
  sr.className = "ab-match-pulse__sr";
  sr.textContent = plain;
  root.before(sr);
  root.setAttribute("aria-hidden", "true");

  /** @type {ReturnType<typeof SplitText.create>[]} */
  const splits = [];
  /** @type {HTMLElement[]} */
  const chars = [];

  lineEls.forEach((lineEl) => {
    const split = SplitText.create(lineEl, {
      type: "words, chars",
      wordsClass: "ab-match-pulse__word",
      charsClass: "ab-match-pulse__char",
    });
    splits.push(split);
    chars.push(...split.chars);
    lineEl.classList.add("is-ready");
  });

  /** Every place each character occurs — capitals grouped with their lowercase. */
  const matches = new Map();
  chars.forEach((char) => {
    const key = char.textContent.toLowerCase();
    if (!matches.has(key)) matches.set(key, []);
    matches.get(key).push(char);
  });

  /** Most common first; on a tie, the more common letter of English. */
  let searches = [...matches.values()].sort((a, b) => {
    const ka = a[0].textContent.toLowerCase();
    const kb = b[0].textContent.toLowerCase();
    return b.length - a.length || rank(ka) - rank(kb);
  });

  /** @type {gsap.core.Timeline | null} */
  let timeline = null;
  let destroyed = false;

  const onClick = () => {
    if (destroyed || reducedMotion) return;
    play();
  };
  if (opts.replayOnClick) root.addEventListener("click", onClick);

  function clearChars() {
    chars.forEach((char) => {
      char.classList.remove("is-match");
      char.style.opacity = "";
    });
  }

  function reset() {
    timeline?.kill();
    timeline = null;
    clearChars();
  }

  function show() {
    timeline?.kill();
    timeline = null;
    chars.forEach((char) => {
      char.classList.remove("is-match");
      char.style.opacity = "1";
    });
  }

  function refresh() {
    /* Frequency map is built once from markup — nothing to remeasure. */
  }

  function pace(key) {
    const { small, big } = opts;
    const em = parseFloat(getComputedStyle(root).fontSize);
    return gsap.utils.mapRange(
      small.size,
      big.size,
      small[key],
      big[key],
      gsap.utils.clamp(small.size, big.size, em),
    );
  }

  function play() {
    if (destroyed) return;
    if (reducedMotion) {
      show();
      return;
    }

    reset();
    timeline = gsap.timeline();

    const first = pace("first");
    const last = pace("last");
    let time = 0;

    searches.forEach((group, index) => {
      group.forEach((char, order) => {
        const at = time + order * opts.scan;
        timeline
          .call(
            () => {
              char.style.opacity = "1";
              char.classList.add("is-match");
            },
            null,
            at,
          )
          .call(
            () => char.classList.remove("is-match"),
            null,
            at + opts.hold,
          );
      });

      const share =
        searches.length > 1 ? index / (searches.length - 1) : 1;
      time += first + (last - first) * share;
    });
  }

  function setOptions(next = {}) {
    Object.assign(opts, next);
    if (next.small) opts.small = { ...opts.small, ...next.small };
    if (next.big) opts.big = { ...opts.big, ...next.big };
    applyTheme(root, opts);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    timeline?.kill();
    timeline = null;
    root.removeEventListener("click", onClick);
    splits.forEach((split) => split.revert());
    splits.length = 0;
    chars.length = 0;
    searches = [];
    sr.remove();
    root.removeAttribute("aria-hidden");
    root.classList.remove("ab-match-pulse");
    delete root.dataset.animatebox;
    delete root.dataset.abBrand;
  }

  if (reducedMotion) {
    show();
  } else if (opts.autoplay) {
    const start = () => play();
    if (document.fonts?.ready) document.fonts.ready.then(start);
    else start();
  } else {
    reset();
  }

  return {
    play,
    reset,
    show,
    refresh,
    setOptions,
    destroy,
  };
}

globalThis.createMatchPulse = createMatchPulse;
