/* COQ · Lección A1: ejercicio interactivo de verbos regulares en -ER */
(() => {
  "use strict";

  const root = document.getElementById("grammar-er-exercise");
  if (!root) return;

  const SUBJECTS = ["je", "tu", "il", "elle", "on", "nous", "vous", "ils", "elles"];
  const VERBS = [
    "parler", "aimer", "habiter", "travailler", "étudier",
    "regarder", "écouter", "chercher", "trouver", "demander",
    "donner", "penser", "jouer", "chanter", "danser",
    "marcher", "porter", "rester", "tomber", "passer",
    "visiter", "préparer", "présenter", "expliquer", "utiliser",
    "fermer", "montrer", "raconter", "dessiner", "téléphoner",
    "déjeuner", "dîner", "laver", "couper", "voler",
    "gagner", "continuer", "terminer", "décider", "refuser",
    "cuisiner", "apporter", "emprunter", "habiller", "inviter",
    "manquer", "oublier", "quitter", "rencontrer", "souhaiter"
  ];
  const ENDINGS = {
    je: "e",
    tu: "es",
    il: "e",
    elle: "e",
    on: "e",
    nous: "ons",
    vous: "ez",
    ils: "ent",
    elles: "ent"
  };
  const ACCENT_CHARS = ["é", "è", "ê", "à", "ù", "ç", "ë", "ï", "î", "ô", "û"];
  const QUESTION_COUNT = 20;
  const $ = selector => root.querySelector(selector);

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

  function conjugate(verb, subject) {
    return verb.slice(0, -2) + ENDINGS[subject];
  }

  // "Je" se elide ante una vocal o una h muda.
  const H_MUET_VERBS = new Set(["habiter", "habiller"]);

  function displaySubject(subject, verb) {
    const startsWithVowel = /^[aeiouyàâäéèêëîïôöùûü]/i.test(verb);
    const startsWithMuteH = H_MUET_VERBS.has(verb);
    return subject === "je" && (startsWithVowel || startsWithMuteH) ? "j’" : subject;
  }

  function createQuestions() {
    // Cada sesión utiliza 20 verbos diferentes de un banco de 50.
    // Los nueve pronombres aparecen al menos dos veces.
    const selectedVerbs = shuffle(VERBS).slice(0, QUESTION_COUNT);
    const subjectAssignments = shuffle([
      ...SUBJECTS,
      ...SUBJECTS,
      ...SUBJECTS.slice(0, QUESTION_COUNT - SUBJECTS.length * 2)
    ]);

    return shuffle(selectedVerbs.map((verb, index) => {
      const subject = subjectAssignments[index];
      return {
        subject,
        verb,
        answer: conjugate(verb, subject)
      };
    }));
  }

  function normalizeAnswer(value) {
    return String(value ?? "")
      .normalize("NFC")
      .toLocaleLowerCase("fr-FR")
      .trim();
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function currentQuestion() {
    return questions[questionIndex];
  }

  function renderQuestion() {
    const question = currentQuestion();
    if (!question) {
      renderResults();
      return;
    }

    const progress = Math.round((questionIndex / QUESTION_COUNT) * 100);
    const retryMessage = phase === "retry"
      ? '<div class="er-exercise-feedback is-error" role="status">Cuidado, incorrecto. Inténtalo de nuevo.</div>'
      : phase === "must-correct"
        ? `<div class="er-exercise-feedback is-error" role="status">Incorrecto. La respuesta correcta es <strong>${escapeHTML(question.answer)}</strong>.</div>
           <p class="er-exercise-required">Para continuar, escribe la respuesta correcta.</p>`
        : '<div class="er-exercise-feedback" role="status" aria-live="polite"></div>';

    root.innerHTML = `
      <div class="er-exercise-topline">
        <span>Pregunta ${questionIndex + 1} de ${QUESTION_COUNT}</span>
        <span>${results.reduce((sum, item) => sum + item.points, 0).toLocaleString("es-ES", { maximumFractionDigits: 1 })} / 20 puntos</span>
      </div>
      <div class="er-exercise-progress" role="progressbar" aria-label="Progreso del ejercicio" aria-valuemin="0" aria-valuemax="20" aria-valuenow="${questionIndex}">
        <span style="width: ${progress}%"></span>
      </div>
      <div class="er-exercise-question">
        <div class="er-exercise-prompt" aria-label="Conjuga el verbo">
          <div class="er-exercise-prompt-item">
            <span class="er-exercise-prompt-label">Sujeto</span>
            <strong class="er-exercise-subject">${escapeHTML(displaySubject(question.subject, question.verb))}</strong>
          </div>
          <div class="er-exercise-prompt-item">
            <span class="er-exercise-prompt-label">Verbo en infinitivo</span>
            <strong class="er-exercise-verb" lang="fr">${escapeHTML(question.verb)}</strong>
          </div>
        </div>
        <label class="er-exercise-input-wrap">
          <span class="sr-only">Escribe la forma conjugada del verbo</span>
          <input
            class="er-exercise-input"
            type="text"
            inputmode="text"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            maxlength="24"
            placeholder="Ta réponse…"
            aria-describedby="er-exercise-instruction"
            ${phase === "must-correct" ? 'data-required-answer="true"' : ""}
          >
        </label>
        <p class="er-exercise-instruction" id="er-exercise-instruction">Escribe únicamente el verbo conjugado, sin repetir el sujeto.</p>
        <div class="er-exercise-accent-area">
          <span>Caracteres especiales</span>
          <div class="er-exercise-accent-keys" aria-label="Insertar caracteres especiales">
            ${ACCENT_CHARS.map(char => `<button type="button" class="er-accent-key" data-accent="${char}" aria-label="Insertar ${char}">${char}</button>`).join("")}
          </div>
        </div>
        ${retryMessage}
        <div class="er-exercise-actions">
          <button type="button" class="er-exercise-check" data-check ${phase === "must-correct" ? "disabled" : ""}>Comprobar respuesta</button>
          <button type="button" class="er-exercise-continue" data-continue ${phase !== "must-correct" ? "hidden" : "disabled"}>Continuar</button>
        </div>
      </div>
    `;

    const input = $(".er-exercise-input");
    input?.focus({ preventScroll: true });
    if (phase === "must-correct") updateRequiredState();
  }

  function recordAnswer(firstAnswer, secondAnswer, points) {
    const question = currentQuestion();
    results.push({
      subject: question.subject,
      verb: question.verb,
      firstAnswer,
      secondAnswer,
      expected: question.answer,
      points
    });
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
    const feedback = $(".er-exercise-feedback");
    if (feedback) {
      feedback.className = "er-exercise-feedback is-success";
      feedback.textContent = "Correcto.";
    }
    const checkButton = $("[data-check]");
    if (checkButton) checkButton.disabled = true;
    const input = $(".er-exercise-input");
    if (input) input.disabled = true;
    transitionTimer = window.setTimeout(advanceQuestion, 650);
  }

  function checkAnswer() {
    if (phase !== "answer" && phase !== "retry") return;
    const input = $(".er-exercise-input");
    const answer = input?.value ?? "";
    if (!answer.trim()) {
      input?.focus();
      input?.setAttribute("aria-invalid", "true");
      return;
    }
    input.removeAttribute("aria-invalid");

    const correct = normalizeAnswer(answer) === normalizeAnswer(currentQuestion().answer);

    if (attempt === 0 && correct) {
      showCorrectAndAdvance(answer, "", 1);
      return;
    }

    if (attempt === 0 && !correct) {
      firstAttemptAnswer = answer;
      attempt = 1;
      phase = "retry";
      renderQuestion();
      return;
    }

    if (attempt === 1 && correct) {
      showCorrectAndAdvance(firstAttemptAnswer, answer, 0.5);
      return;
    }

    recordAnswer(firstAttemptAnswer, answer, 0);
    phase = "must-correct";
    renderQuestion();
  }

  function updateRequiredState() {
    const input = $(".er-exercise-input");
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
      <div class="er-exercise-results">
        <span class="er-exercise-kicker">Sesión completada</span>
        <h3>¡Ejercicio terminado!</h3>
        <div class="er-exercise-final-score">${total.toLocaleString("es-ES", { maximumFractionDigits: 1 })}<span>/ 20</span></div>
        <p class="er-exercise-score-caption">Tu puntuación final</p>
        <div class="er-exercise-stats">
          <div><strong>${firstTry}</strong><span>Correctas a la primera</span></div>
          <div><strong>${secondTry}</strong><span>Correctas al segundo intento</span></div>
          <div><strong>${incorrect}</strong><span>Incorrectas</span></div>
        </div>
        <div class="er-exercise-review">
          <h4>Resumen de tus respuestas</h4>
          <div class="er-exercise-review-table-wrap">
            <table class="er-exercise-review-table">
              <thead><tr><th>#</th><th>Sujeto</th><th>Infinitivo</th><th>1.er intento</th><th>2.º intento</th><th>Respuesta correcta</th><th>Puntos</th></tr></thead>
              <tbody>
                ${results.map((item, index) => `
                  <tr>
                    <td>${index + 1}</td>
                    <td><strong>${escapeHTML(displaySubject(item.subject, item.verb))}</strong></td>
                    <td lang="fr">${escapeHTML(item.verb)}</td>
                    <td>${item.firstAnswer ? escapeHTML(item.firstAnswer) : "—"}</td>
                    <td>${item.secondAnswer ? escapeHTML(item.secondAnswer) : "—"}</td>
                    <td><strong>${escapeHTML(item.expected)}</strong></td>
                    <td>${item.points.toLocaleString("es-ES", { maximumFractionDigits: 1 })}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <button type="button" class="er-exercise-restart" data-restart>Hacer de nuevo el ejercicio</button>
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

  root.addEventListener("click", event => {
    const accentButton = event.target.closest("[data-accent]");
    if (accentButton) {
      const input = $(".er-exercise-input");
      if (!input || input.disabled) return;
      const char = accentButton.dataset.accent;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      input.setRangeText(char, start, end, "end");
      input.focus();
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }

    if (event.target.closest("[data-check]")) {
      checkAnswer();
      return;
    }
    if (event.target.closest("[data-continue]")) {
      if (phase === "must-correct" && normalizeAnswer($(".er-exercise-input")?.value) === normalizeAnswer(currentQuestion().answer)) {
        advanceQuestion();
      }
      return;
    }
    if (event.target.closest("[data-restart]")) startExercise();
  });

  root.addEventListener("input", event => {
    if (event.target.matches(".er-exercise-input") && phase === "must-correct") updateRequiredState();
  });

  root.addEventListener("keydown", event => {
    if (event.key !== "Enter" || !event.target.matches(".er-exercise-input")) return;
    event.preventDefault();
    if (phase === "must-correct") {
      if (!$("[data-continue]")?.disabled) advanceQuestion();
    } else {
      checkAnswer();
    }
  });

  startExercise();
})();
