/* COQ · Presentación vertical de pronombres sujeto
   Genera las diapositivas clonando la lección original.
   El contenido de la versión tradicional no se modifica. */
(() => {
  const section = document.querySelector("[data-pronoun-reels]");
  const source = document.querySelector(".grammar-lesson-content");
  if (!section || !source) return;

  const track = section.querySelector("[data-reel-track]");
  const viewport = section.querySelector("[data-reel-viewport]");
  const progress = section.querySelector("[data-reel-progress]");
  const counter = section.querySelector("[data-reel-counter]");
  const previous = section.querySelector("[data-reel-previous]");
  const next = section.querySelector("[data-reel-next]");
  if (!track || !viewport || !progress || !counter || !previous || !next) return;

  const slides = [];
  const lessonSections = Array.from(source.querySelectorAll(":scope > .grammar-lesson-section"));

  lessonSections.forEach((lessonSection, sectionIndex) => {
    const elements = Array.from(lessonSection.children);
    let chunk = [];

    const pushSlide = () => {
      if (!chunk.length) return;
      slides.push({
        sectionTitle: lessonSection.querySelector("h2")?.textContent.trim() || "Lección",
        sectionIndex,
        nodes: chunk
      });
      chunk = [];
    };

    elements.forEach((element) => {
      const isHeading = /^H[234]$/.test(element.tagName);
      if (chunk.length && ((isHeading && chunk.length >= 2) || chunk.length >= 4)) pushSlide();
      chunk.push(element);
    });
    pushSlide();
  });

  const originalEnding = source.querySelector(":scope > .grammar-lesson-end");
  if (originalEnding) {
    slides.push({
      sectionTitle: "Final de la lección",
      sectionIndex: lessonSections.length,
      nodes: [originalEnding]
    });
  }

  const total = slides.length;
  const segmentNodes = [];
  progress.replaceChildren();

  slides.forEach((slideData, index) => {
    const slide = document.createElement("article");
    slide.className = "coq-pronoun-reel-slide";
    slide.setAttribute("aria-label", `Diapositiva ${index + 1} de ${total}`);

    const kicker = document.createElement("div");
    kicker.className = "coq-pronoun-reel-kicker";
    kicker.textContent = slideData.sectionTitle;

    const content = document.createElement("div");
    content.className = "coq-pronoun-reel-content";

    slideData.nodes.forEach((node) => {
      const clone = node.cloneNode(true);
      clone.removeAttribute?.("id");
      clone.querySelectorAll?.("[id]").forEach((item) => item.removeAttribute("id"));
      content.appendChild(clone);
    });

    slide.append(kicker, content);
    track.appendChild(slide);

    const segment = document.createElement("span");
    segment.setAttribute("aria-hidden", "true");
    progress.appendChild(segment);
    segmentNodes.push(segment);
  });

  let activeIndex = 0;
  const getSlideTop = (slide) => slide.getBoundingClientRect().top - viewport.getBoundingClientRect().top + viewport.scrollTop;

  const updateNavigation = () => {
    const slideNodes = Array.from(track.children);
    if (!slideNodes.length) return;

    let nearest = 0;
    let nearestDistance = Infinity;
    slideNodes.forEach((slide, index) => {
      const distance = Math.abs(getSlideTop(slide) - viewport.scrollTop);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    });

    activeIndex = nearest;
    counter.textContent = `${activeIndex + 1} / ${total}`;
    segmentNodes.forEach((segment, index) => {
      segment.classList.toggle("is-complete", index <= activeIndex);
    });
    previous.disabled = activeIndex === 0;
    next.disabled = activeIndex === total - 1;
    next.textContent = activeIndex === total - 1 ? "Lección terminada" : "Siguiente ↓";
    next.setAttribute("aria-label", activeIndex === total - 1 ? "Lección terminada" : "Siguiente diapositiva");
  };

  const goTo = (index) => {
    const boundedIndex = Math.max(0, Math.min(total - 1, index));
    const target = track.children[boundedIndex];
    if (!target) return;
    viewport.scrollTo({ top: getSlideTop(target), behavior: "smooth" });
  };

  previous.addEventListener("click", () => goTo(activeIndex - 1));
  next.addEventListener("click", () => goTo(activeIndex + 1));
  viewport.addEventListener("scroll", updateNavigation, { passive: true });
  viewport.addEventListener("keydown", (event) => {
    if (["ArrowDown", "PageDown"].includes(event.key)) {
      event.preventDefault();
      goTo(activeIndex + 1);
    } else if (["ArrowUp", "PageUp"].includes(event.key)) {
      event.preventDefault();
      goTo(activeIndex - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      goTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      goTo(total - 1);
    }
  });

  section.hidden = false;
  updateNavigation();
})();