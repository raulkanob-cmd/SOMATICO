/* ==========================================================================
   SOMATIC ACT — INTERACCIONES, ANIMACIONES CON SCROLL Y MATERIAL RIPPLE
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  // Cada módulo se inicializa de forma aislada: si uno falla, el resto sigue
  // cargando y la página nunca queda oculta o inutilizable.
  runSafely(initScrollReveal, "initScrollReveal");
  runSafely(initSmoothScrollCue, "initSmoothScrollCue");
  runSafely(initMaterialButtons, "initMaterialButtons");
  runSafely(initScrollParallax, "initScrollParallax");
  runSafely(ensureBackgroundVideoPlays, "ensureBackgroundVideoPlays");
});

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
 * Botón inferior de la portada para desplazarse suavemente hacia la Diapositiva 2.
 */
function initSmoothScrollCue() {
  const btn = document.getElementById("scroll-down-btn");
  if (!btn) return;

  btn.addEventListener("click", () => {
    const selector = btn.getAttribute("data-target") || "#diapositiva-2";
    const target = document.querySelector(selector);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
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
