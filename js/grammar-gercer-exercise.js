/* COQ · Lección A1: ejercicio interactivo de verbos en -GER y -CER */
(() => {
  "use strict";

  const moduleRoot = document.getElementById("grammar-gercer-exercise-module");
  const root = document.getElementById("grammar-gercer-exercise");
  if (!moduleRoot || !root) return;

  const VERBS = {
    ger: ["manger","nager","partager","changer","voyager","ranger","déranger","mélanger","déménager","encourager","engager","dégager","corriger","diriger","obliger","loger","plonger","longer","songer","juger","interroger","rédiger","exiger","négliger","charger","décharger","arranger","éponger","émerger","submerger","converger","diverger","abroger","allonger","prolonger","aménager","vendanger","asperger","dévisager","envisager","héberger","recharger","surcharger","démanger","reloger","déloger","immerger","rengager","désengager","déneiger"],
    cer: ["commencer","avancer","placer","lancer","tracer","effacer","exercer","percer","forcer","divorcer","financer","annoncer","prononcer","dénoncer","renoncer","menacer","remplacer","déplacer","balancer","devancer","agacer","grimacer","amorcer","enfoncer","renforcer","foncer","pincer","rincer","bercer","commercer","coincer","froncer","recommencer","relancer","enlacer","lacer","glacer","déglacer","acquiescer","transpercer","influencer","nuancer","cadencer","distancer","saucer","séquencer","replacer","défoncer","repercer","ressourcer"]
  };
  const SUBJECTS = ["je", "tu", "il", "elle", "on", "nous", "vous", "ils", "elles"];
  const ENDINGS = {
    je: "e", tu: "es", il: "e", elle: "e", on: "e",
    nous: "ons", vous: "ez", ils: "ent", elles: "ent"
  };
  const ACCENT_CHARS = ["é", "è", "ê", "à", "ù", "ç", "ë", "ï", "î", "ô", "û"];
  const H_MUET_VERBS = new Set(["héberger"]);
  const QUESTION_COUNT = 20;
  const $ = selector => root.querySelector(selector);

  let activeBank = "ger";
  let questions = [];
  let questionIndex = 0;
  let attempt = 0;
  let results = [];
  let firstAttemptAnswer = "";
  let phase = "answer";
  let transitionTimer = null;

  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function conjugate(verb, subject, bank) {
    const stem = verb.slice(0, -2);
    if (subject === "nous" && bank === "ger") return stem + "eons";
    if (subject === "nous" && bank === "cer") return verb.slice(0, -3) + "çons";
    return stem + ENDINGS[subject];
  }

  // « Je » se convierte en « j’ » delante de vocal o h muda.
  function displaySubject(subject, verb) {
    const startsWithVowel = /^[aeiouyàâäéèêëîïôöùûü]/i.test(verb);
    const startsWithMuteH = H_MUET_VERBS.has(verb);
    return subject === "je" && (startsWithVowel || startsWithMuteH) ? "j’" : subject;
  }

  function createQuestions() {
    const selectedVerbs = shuffle(VERBS[activeBank]).slice(0, QUESTION_COUNT);
    const subjectAssignments = shuffle([
      ...SUBJECTS,
      ...SUBJECTS,
      ...SUBJECTS.slice(0, QUESTION_COUNT - SUBJECTS.length * 2)
    ]);
    return shuffle(selectedVerbs.map((verb, index) => {
      const subject = subjectAssignments[index];
      return { subject, verb, answer: conjugate(verb, subject, activeBank) };
    }));
  }

  function normalizeAnswer(value) {
    return String(value ?? "").normalize("NFC").toLocaleLowerCase("fr-FR").trim();
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function currentQuestion() { return questions[questionIndex]; }

  function updateTabs() {
    moduleRoot.querySelectorAll("[data-bank]").forEach(button => {
      const selected = button.dataset.bank === activeBank;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    root.setAttribute("aria-labelledby", activeBank === "ger" ? "gercer-tab-ger" : "gercer-tab-cer");
    root.setAttribute("aria-label", activeBank === "ger" ? "Ejercicio interactivo de verbos en -GER" : "Ejercicio interactivo de verbos en -CER");
  }

  function renderQuestion() {
    const question = currentQuestion();
    if (!question) { renderResults(); return; }

    const progress = Math.round((questionIndex / QUESTION_COUNT) * 100);
    const retryMessage = phase === "retry"
      ? '<div class="gercer-exercise-feedback is-error" role="status">Cuidado, incorrecto. Inténtalo de nuevo.</div>'
      : phase === "must-correct"
        ? `<div class="gercer-exercise-feedback is-error" role="status">Incorrecto. La respuesta correcta es <strong>${escapeHTML(question.answer)}</strong>.</div>
           <p class="gercer-exercise-required">Para continuar, escribe la respuesta correcta.</p>`
        : '<div class="gercer-exercise-feedback" role="status" aria-live="polite"></div>';

    root.innerHTML = `
      <div class="gercer-exercise-topline">
        <span>Pregunta ${questionIndex + 1} de ${QUESTION_COUNT}</span>
        <span>${results.reduce((sum, item) => sum + item.points, 0).toLocaleString("es-ES", { maximumFractionDigits: 1 })} / 20 puntos</span>
      </div>
      <div class="gercer-exercise-progress" role="progressbar" aria-label="Progreso del ejercicio" aria-valuemin="0" aria-valuemax="20" aria-valuenow="${questionIndex}">
        <span style="width: ${progress}%"></span>
      </div>
      <div class="gercer-exercise-question">
        <div class="gercer-exercise-prompt" aria-label="Conjuga el verbo">
          <div class="gercer-exercise-prompt-item">
            <span class="gercer-exercise-prompt-label">Sujeto</span>
            <strong class="gercer-exercise-subject">${escapeHTML(displaySubject(question.subject, question.verb))}</strong>
          </div>
          <div class="gercer-exercise-prompt-item">
            <span class="gercer-exercise-prompt-label">Verbo en infinitivo</span>
            <strong class="gercer-exercise-verb" lang="fr">${escapeHTML(question.verb)}</strong>
          </div>
        </div>
        <label class="gercer-exercise-input-wrap">
          <span class="sr-only">Escribe la forma conjugada del verbo</span>
          <input class="gercer-exercise-input" type="text" inputmode="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="24" placeholder="Ta réponse…" aria-describedby="gercer-exercise-instruction">
        </label>
        <p class="gercer-exercise-instruction" id="gercer-exercise-instruction">Escribe únicamente el verbo conjugado, sin repetir el sujeto.</p>
        <div class="gercer-exercise-accent-area">
          <span>Caracteres especiales</span>
          <div class="gercer-exercise-accent-keys" aria-label="Insertar caracteres especiales">
            ${ACCENT_CHARS.map(char => `<button type="button" class="gercer-accent-key" data-accent="${char}" aria-label="Insertar ${char}">${char}</button>`).join("")}
          </div>
        </div>
        ${retryMessage}
        <div class="gercer-exercise-actions">
          <button type="button" class="gercer-exercise-check" data-check ${phase === "must-correct" ? "disabled" : ""}>Comprobar respuesta</button>
          <button type="button" class="gercer-exercise-continue" data-continue ${phase !== "must-correct" ? "hidden" : "disabled"}>Continuar</button>
        </div>
      </div>
    `;

    const input = $(".gercer-exercise-input");
    input?.focus({ preventScroll: true });
    if (phase === "must-correct") updateRequiredState();
  }

  function recordAnswer(firstAnswer, secondAnswer, points) {
    const question = currentQuestion();
    results.push({ subject: question.subject, verb: question.verb, firstAnswer, secondAnswer, expected: question.answer, points });
  }

  function advanceQuestion() {
    if (transitionTimer) window.clearTimeout(transitionTimer);
    questionIndex += 1;
    attempt = 0;
    firstAttemptAnswer = "";
    phase = "answer";
    if (questionIndex >= QUESTION_COUNT) renderResults();
    else renderQuestion();
  }

  function showCorrectAndAdvance(firstAnswer, secondAnswer, points) {
    recordAnswer(firstAnswer, secondAnswer, points);
    phase = "success";
    const feedback = $(".gercer-exercise-feedback");
    if (feedback) {
      feedback.className = "gercer-exercise-feedback is-success";
      feedback.textContent = "Correcto.";
    }
    const checkButton = $("[data-check]");
    if (checkButton) checkButton.disabled = true;
    const input = $(".gercer-exercise-input");
    if (input) input.disabled = true;
    transitionTimer = window.setTimeout(advanceQuestion, 650);
  }

  function checkAnswer() {
    if (phase !== "answer" && phase !== "retry") return;
    const input = $(".gercer-exercise-input");
    const answer = input?.value ?? "";
    if (!answer.trim()) {
      input?.focus();
      input?.setAttribute("aria-invalid", "true");
      return;
    }
    input.removeAttribute("aria-invalid");
    const correct = normalizeAnswer(answer) === normalizeAnswer(currentQuestion().answer);

    if (attempt === 0 && correct) { showCorrectAndAdvance(answer, "", 1); return; }
    if (attempt === 0 && !correct) {
      firstAttemptAnswer = answer;
      attempt = 1;
      phase = "retry";
      renderQuestion();
      return;
    }
    if (attempt === 1 && correct) { showCorrectAndAdvance(firstAttemptAnswer, answer, 0.5); return; }

    recordAnswer(firstAttemptAnswer, answer, 0);
    phase = "must-correct";
    renderQuestion();
  }

  function updateRequiredState() {
    const input = $(".gercer-exercise-input");
    const button = $("[data-continue]");
    if (!input || !button) return;
    const matches = normalizeAnswer(input.value) === normalizeAnswer(currentQuestion().answer);
    button.disabled = !matches;
    input.setAttribute("aria-invalid", String(input.value.length > 0 && !matches));
  }

  function renderResults() {
    if (transitionTimer) window.clearTimeout(transitionTimer);
    phase = "finished";
    const total = results.reduce((sum, item) => sum + item.points, 0);
    const firstTry = results.filter(item => item.points === 1).length;
    const secondTry = results.filter(item => item.points === 0.5).length;
    const incorrect = results.filter(item => item.points === 0).length;

    root.innerHTML = `
      <div class="gercer-exercise-results">
        <span class="gercer-exercise-kicker">Sesión completada · ${activeBank.toUpperCase()}</span>
        <h3>¡Ejercicio terminado!</h3>
        <div class="gercer-exercise-final-score">${total.toLocaleString("es-ES", { maximumFractionDigits: 1 })}<span>/ 20</span></div>
        <p class="gercer-exercise-score-caption">Tu puntuación final</p>
        <div class="gercer-exercise-stats">
          <div><strong>${firstTry}</strong><span>Correctas a la primera</span></div>
          <div><strong>${secondTry}</strong><span>Correctas al segundo intento</span></div>
          <div><strong>${incorrect}</strong><span>Incorrectas</span></div>
        </div>
        <div class="gercer-exercise-review">
          <h4>Resumen de tus respuestas</h4>
          <div class="gercer-exercise-review-table-wrap">
            <table class="gercer-exercise-review-table">
              <thead><tr><th>#</th><th>Sujeto</th><th>Infinitivo</th><th>1.er intento</th><th>2.º intento</th><th>Respuesta correcta</th><th>Puntos</th></tr></thead>
              <tbody>
                ${results.map((item, index) => `
                  <tr><td>${index + 1}</td><td><strong>${escapeHTML(displaySubject(item.subject, item.verb))}</strong></td><td lang="fr">${escapeHTML(item.verb)}</td><td>${item.firstAnswer ? escapeHTML(item.firstAnswer) : "—"}</td><td>${item.secondAnswer ? escapeHTML(item.secondAnswer) : "—"}</td><td><strong>${escapeHTML(item.expected)}</strong></td><td>${item.points.toLocaleString("es-ES", { maximumFractionDigits: 1 })}</td></tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <button type="button" class="gercer-exercise-restart" data-restart>Hacer de nuevo el ejercicio</button>
      </div>
    `;
  }

  function startExercise() {
    if (transitionTimer) window.clearTimeout(transitionTimer);
    questions = createQuestions();
    questionIndex = 0;
    attempt = 0;
    firstAttemptAnswer = "";
    results = [];
    phase = "answer";
    renderQuestion();
  }

  moduleRoot.addEventListener("click", event => {
    const tab = event.target.closest("[data-bank]");
    if (tab && tab.dataset.bank !== activeBank) {
      activeBank = tab.dataset.bank;
      updateTabs();
      startExercise();
      return;
    }

    const accentButton = event.target.closest("[data-accent]");
    if (accentButton) {
      const input = $(".gercer-exercise-input");
      if (!input || input.disabled) return;
      const char = accentButton.dataset.accent;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      input.setRangeText(char, start, end, "end");
      input.focus();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (event.target.closest("[data-check]")) { checkAnswer(); return; }
    if (event.target.closest("[data-continue]")) {
      if (phase === "must-correct" && normalizeAnswer($(".gercer-exercise-input")?.value) === normalizeAnswer(currentQuestion().answer)) advanceQuestion();
      return;
    }
    if (event.target.closest("[data-restart]")) startExercise();
  });

  moduleRoot.addEventListener("input", event => {
    if (event.target.matches(".gercer-exercise-input") && phase === "must-correct") updateRequiredState();
  });

  moduleRoot.addEventListener("keydown", event => {
    if (event.target.matches("[data-bank]") && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      const nextBank = activeBank === "ger" ? "cer" : "ger";
      moduleRoot.querySelector(`[data-bank="${nextBank}"]`)?.click();
      moduleRoot.querySelector(`[data-bank="${nextBank}"]`)?.focus();
      return;
    }
    if (event.key !== "Enter" || !event.target.matches(".gercer-exercise-input")) return;
    event.preventDefault();
    if (phase === "must-correct") {
      if (!$("[data-continue]")?.disabled) advanceQuestion();
    } else {
      checkAnswer();
    }
  });

  updateTabs();
  startExercise();
})();
