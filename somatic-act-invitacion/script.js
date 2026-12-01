/* ==========================================================================
   SOMATIC ACT — INTERACCIONES, ANIMACIONES CON SCROLL Y MATERIAL RIPPLE
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  // Cada módulo se inicializa de forma aislada: si uno falla, el resto sigue
  // cargando y la página nunca queda oculta o inutilizable.
  runSafely(initScrollReveal, "initScrollReveal");
  runSafely(initSlideSnap, "initSlideSnap");
  runSafely(initSmoothScrollCue, "initSmoothScrollCue");
  runSafely(initCountdown, "initCountdown");
  runSafely(initMaterialButtons, "initMaterialButtons");
  runSafely(initScrollParallax, "initScrollParallax");
  runSafely(ensureBackgroundVideoPlays, "ensureBackgroundVideoPlays");
});

/* Controlador de navegación por diapositivas (una por gesto) */
let slideNav = null;

/**
 * Ejecuta una función de inicialización sin propagar errores.
 */
function runSafely(fn, name) {
  try {
    fn();
  } catch (error) {
    console.warn(`[Somatic Act] ${name} no pudo iniciarse:`, error);
  }
}

/**
 * Inicializa el efecto Ripple oficial de Google Material Components Web
 * con respaldo nativo si la página se abre sin conexión.
 */
function initMaterialButtons() {
  const mdcButtons = document.querySelectorAll(".mdc-button, .mdc-icon-button");

  if (window.mdc && window.mdc.ripple && window.mdc.ripple.MDCRipple) {
    mdcButtons.forEach((el) => {
      const ripple = new window.mdc.ripple.MDCRipple(el);
      if (el.classList.contains("mdc-icon-button")) {
        ripple.unbounded = true;
      }
    });
    return;
  }

  // Fallback táctil si se abre sin acceso al CDN
  mdcButtons.forEach((el) => {
    el.addEventListener("pointerdown", (event) => {
      const rect = el.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      const circle = document.createElement("span");
      circle.className = "md-fallback-ripple";
      circle.style.width = `${size}px`;
      circle.style.height = `${size}px`;
      circle.style.left = `${event.clientX - rect.left - size / 2}px`;
      circle.style.top = `${event.clientY - rect.top - size / 2}px`;
      el.appendChild(circle);
      circle.addEventListener("animationend", () => circle.remove());
    });
  });
}

/**
 * Animación escalonada de entrada conforme el usuario hace scroll hacia abajo.
 */
function initScrollReveal() {
  const targets = Array.from(document.querySelectorAll("[data-reveal]"));
  if (!targets.length) return;

  // Avisa al respaldo del <head> de que las animaciones están bajo control
  window.__somaticRevealReady = true;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const revealEl = (el) => {
    if (el.classList.contains("is-visible") || el.dataset.revealing === "1") return;
    el.dataset.revealing = "1";
    const delay = Number(el.dataset.delay || 0);
    window.setTimeout(() => {
      el.classList.add("is-visible");
    }, delay);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        revealEl(entry.target);
        observer.unobserve(entry.target);
      });
    },
    {
      threshold: 0.05,
      rootMargin: "0px 0px 24px 0px",
    }
  );

  targets.forEach((el) => observer.observe(el));

  // Respaldo al llegar al final de la página para asegurar visibilidad de todo el footer
  window.addEventListener(
    "scroll",
    () => {
      const vh = window.innerHeight || 0;
      targets.forEach((el) => {
        if (el.classList.contains("is-visible")) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < vh + 24) {
          revealEl(el);
          observer.unobserve(el);
        }
      });
    },
    { passive: true }
  );
}

/**
 * Parallax sutil impulsado por el scroll para el medio círculo y paneles de escritorio.
 */
function initScrollParallax() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) return;

  const parallaxEls = Array.from(document.querySelectorAll("[data-parallax]"));
  if (!parallaxEls.length) return;

  let ticking = false;

  const updateParallax = () => {
    const scrollY = window.scrollY || window.pageYOffset;
    const viewportH = window.innerHeight || 1;

    parallaxEls.forEach((el) => {
      const factor = parseFloat(el.dataset.parallax || "0");
      const rect = el.getBoundingClientRect();
      const centerOffset = rect.top + rect.height / 2 - viewportH / 2;
      const offsetY = el.closest(".desktop-side-panel")
        ? scrollY * factor * 0.18
        : centerOffset * factor * -0.35;

      el.style.transform = `translate3d(0, ${offsetY.toFixed(2)}px, 0)`;
    });

    ticking = false;
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        window.requestAnimationFrame(updateParallax);
        ticking = true;
      }
    },
    { passive: true }
  );
}

/**
 * Botones de la portada (flecha inferior y botón de conteo): saltan a su
 * diapositiva destino usando el controlador de navegación.
 */
function initSmoothScrollCue() {
  const buttons = document.querySelectorAll("#scroll-down-btn, #hero-countdown-btn");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-target");
      if (slideNav && target) {
        slideNav.goToSelector(target);
      } else if (target) {
        const el = document.querySelector(target);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
}

/**
 * Conteo regresivo en vivo (Horas, Minutos, Segundos) para el 1 DIC 2026 a las 16:15.
 */
function initCountdown() {
  const targetTime = new Date("2026-12-01T16:15:00-06:00").getTime();
  const heroText = document.getElementById("hero-countdown-text");
  const hrsEl = document.getElementById("cd-hours");
  const minsEl = document.getElementById("cd-mins");
  const secsEl = document.getElementById("cd-secs");

  if (!heroText && !hrsEl) return;

  const pad = (n) => String(n).padStart(2, "0");

  const update = () => {
    const diff = Math.max(0, targetTime - Date.now());
    const totalSecs = Math.floor(diff / 1000);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;

    const hStr = pad(hrs);
    const mStr = pad(mins);
    const sStr = pad(secs);

    if (heroText) {
      heroText.textContent = diff === 0 ? "¡Hoy · 16:15!" : `${hStr}:${mStr}:${sStr}`;
    }
    if (hrsEl) hrsEl.textContent = hStr;
    if (minsEl) minsEl.textContent = mStr;
    if (secsEl) secsEl.textContent = sStr;
  };

  update();
  window.setInterval(update, 1000);
}

/* ==========================================================================
   NAVEGACIÓN POR DIAPOSITIVAS — UNA DIAPOSITIVA POR GESTO
   - Rueda del ratón / trackpad, deslizar con el dedo y teclado avanzan
     exactamente un paso cada vez (nunca se desplaza libremente).
   - Animación de scroll rápida (450 ms, salida suave).
   - Sin JavaScript la página scrollea con normalidad.
   ========================================================================== */
function initSlideSnap() {
  const sections = Array.from(
    document.querySelectorAll(".invitation-shell > .slide, .site-footer")
  );
  if (sections.length < 2) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const ANIM_MS = 450; // duración de la animación de scroll (rápida)
  const SETTLE_MS = 220; // reajuste fino si cambia la altura de la pantalla
  const WHEEL_STEP = 40; // px acumulados que equivalen a un "notch" de rueda
  const TOUCH_STEP = 48; // px de deslizamiento que equivalen a un paso

  let stops = []; // posiciones exactas a las que se puede detener la página
  let current = 0; // índice de la diapositiva actual
  let animating = false;
  let lockUntil = 0; // ignora gestos mientras está bloqueado
  let animToken = 0;

  // Nuestro animador trabaja fotograma a fotograma: desactivamos el scroll
  // suave del CSS para que no compita con él.
  document.documentElement.style.scrollBehavior = "auto";

  function maxScroll() {
    return Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
  }

  /** Calcula cada punto de paro: inicio de cada diapositiva (+ su final si es más alta que la pantalla). */
  function computeStops() {
    const vh = window.innerHeight;
    const max = maxScroll();
    const raw = [];

    sections.forEach((section) => {
      const top = section.getBoundingClientRect().top + window.scrollY;
      raw.push(Math.round(top));
      if (section.offsetHeight > vh + 60) {
        raw.push(Math.round(top + section.offsetHeight - vh));
      }
    });
    raw.push(Math.round(max)); // pie de página

    const merged = [];
    raw
      .filter((value) => value >= 0 && value <= max)
      .sort((a, b) => a - b)
      .forEach((value) => {
        if (!merged.length || value - merged[merged.length - 1] >= 40) {
          merged.push(value);
        }
      });

    stops = merged.length ? merged : [0];
  }

  function nearestIndex(y) {
    let index = 0;
    let best = Infinity;
    stops.forEach((stop, i) => {
      const distance = Math.abs(stop - y);
      if (distance < best) {
        best = distance;
        index = i;
      }
    });
    return index;
  }

  function isLocked() {
    return animating || performance.now() < lockUntil;
  }

  function animateTo(target, duration, onDone) {
    const start = window.scrollY;
    const token = ++animToken;

    if (Math.abs(target - start) < 1) {
      if (onDone) onDone();
      return;
    }

    if (prefersReduced) {
      window.scrollTo(0, target);
      if (onDone) onDone();
      return;
    }

    animating = true;
    const startedAt = performance.now();

    const frame = (now) => {
      if (token !== animToken) return;
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3); // rápido al inicio, frena al final
      window.scrollTo(0, start + (target - start) * eased);

      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        animating = false;
        if (onDone) onDone();
      }
    };

    requestAnimationFrame(frame);
  }

  /** Tras el salto, reajusta si la barra de direcciones móvil cambió la altura. */
  function settle() {
    window.setTimeout(() => {
      if (animating) return;
      computeStops();
      current = nearestIndex(window.scrollY);
      const target = stops[current];
      if (Math.abs(window.scrollY - target) > 24) {
        animateTo(target, SETTLE_MS);
      }
    }, 90);
  }

  function goTo(index, lockMs) {
    if (animating) return;
    const targetIndex = Math.max(0, Math.min(stops.length - 1, index));
    if (targetIndex === current && Math.abs(window.scrollY - stops[targetIndex]) < 1) {
      return;
    }
    current = targetIndex;
    lockUntil = performance.now() + (lockMs || 600);
    animateTo(stops[targetIndex], ANIM_MS, settle);
  }

  function goToSelector(selector) {
    const element = selector ? document.querySelector(selector) : null;
    if (!element) {
      goTo(current + 1);
      return;
    }
    const top = Math.round(element.getBoundingClientRect().top + window.scrollY);
    let index = stops.findIndex((stop) => Math.abs(stop - top) <= 2);
    if (index < 0) index = nearestIndex(top);
    goTo(index);
  }

  function isInteractive(target) {
    if (!target || !target.closest) return false;
    return Boolean(
      target.closest("button, a, input, select, textarea, [role='button']")
    );
  }

  computeStops();
  current = nearestIndex(window.scrollY);

  /* ── Rueda / trackpad ─────────────────────────────────────────── */
  let wheelAccumulator = 0;
  window.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || event.metaKey) return; // deja funcionar el zoom
      if (Math.abs(event.deltaY) < 1) return;
      event.preventDefault();

      if (isLocked()) {
        wheelAccumulator = 0; // el momentum no debe sumar para otro paso
        return;
      }

      wheelAccumulator += event.deltaY;
      if (Math.abs(wheelAccumulator) >= WHEEL_STEP) {
        const direction = wheelAccumulator > 0 ? 1 : -1;
        wheelAccumulator = 0;
        goTo(current + direction, 900);
      }
    },
    { passive: false }
  );

  /* ── Deslizar con el dedo (móvil) ─────────────────────────────── */
  let touchStartY = null;

  window.addEventListener(
    "touchstart",
    (event) => {
      touchStartY =
        event.touches.length === 1 ? event.touches[0].clientY : null;
    },
    { passive: true }
  );

  window.addEventListener(
    "touchmove",
    (event) => {
      if (event.touches.length > 1) return; // permite el zoom con dos dedos
      if (touchStartY !== null) event.preventDefault(); // sin scroll libre
    },
    { passive: false }
  );

  window.addEventListener(
    "touchend",
    (event) => {
      if (touchStartY === null || !event.changedTouches.length) return;
      const delta = touchStartY - event.changedTouches[0].clientY;
      touchStartY = null;

      if (isLocked() || Math.abs(delta) < TOUCH_STEP) return;
      goTo(current + (delta > 0 ? 1 : -1), 600);
    },
    { passive: true }
  );

  window.addEventListener(
    "touchcancel",
    () => {
      touchStartY = null;
    },
    { passive: true }
  );

  /* ── Teclado ──────────────────────────────────────────────────── */
  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (isInteractive(event.target) && (event.key === " " || event.key === "Spacebar")) {
      return; // el espacio activa el botón/enlace enfocado
    }

    let direction = 0;
    switch (event.key) {
      case "ArrowDown":
      case "PageDown":
        direction = 1;
        break;
      case "ArrowUp":
      case "PageUp":
        direction = -1;
        break;
      case " ":
      case "Spacebar":
        direction = 1;
        break;
      case "Home":
        event.preventDefault();
        goTo(0, 400);
        return;
      case "End":
        event.preventDefault();
        goTo(stops.length - 1, 400);
        return;
      default:
        return;
    }

    event.preventDefault();
    if (isLocked()) return;
    goTo(current + direction, 400);
  });

  /* ── Mantener sincronizados los puntos de paro ────────────────── */
  window.addEventListener(
    "scroll",
    () => {
      if (!animating) current = nearestIndex(window.scrollY);
    },
    { passive: true }
  );

  let resizeTimer = 0;
  window.addEventListener(
    "resize",
    () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        computeStops();
        if (!animating) current = nearestIndex(window.scrollY);
      }, 150);
    },
    { passive: true }
  );

  slideNav = {
    goTo: (index) => goTo(index, 600),
    goToSelector,
    next: () => goTo(current + 1, 600),
    prev: () => goTo(current - 1, 600),
    currentIndex: () => current,
    count: () => stops.length,
  };
}

/**
 * Asegura la reproducción automática en bucle del video de fondo.
 */
function ensureBackgroundVideoPlays() {
  const video = document.getElementById("bg-video");
  if (!video) return;

  // Accesibilidad: si el usuario pide movimiento reducido, no se reproduce
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) {
    video.removeAttribute("autoplay");
    video.pause();
    return;
  }

  video.muted = true;
  video.defaultMuted = true;

  const tryPlay = () => {
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Reintenta en la primera interacción si el navegador restringe autoplay
        const resume = () => {
          video.play().catch(() => {});
          window.removeEventListener("touchstart", resume);
          window.removeEventListener("click", resume);
        };
        window.addEventListener("touchstart", resume, { once: true, passive: true });
        window.addEventListener("click", resume, { once: true });
      });
    }
  };

  if (video.readyState >= 2) {
    tryPlay();
  } else {
    video.addEventListener("loadeddata", tryPlay, { once: true });
  }
}
