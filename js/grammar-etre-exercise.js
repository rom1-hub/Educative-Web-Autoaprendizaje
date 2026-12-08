/* COQ · Lección A1: ejercicio interactivo del verbo ÊTRE */
(() => {
  "use strict";

  const root = document.getElementById("grammar-etre-exercise");
  if (!root) return;

  const SUBJECTS = [
    { subject: "je", answer: "suis" },
    { subject: "tu", answer: "es" },
    { subject: "il", answer: "est" },
    { subject: "elle", answer: "est" },
    { subject: "on", answer: "est" },
    { subject: "nous", answer: "sommes" },
    { subject: "vous", answer: "êtes" },
    { subject: "ils", answer: "sont" },
    { subject: "elles", answer: "sont" }
  ];
  const ACCENT_CHARS = ["é", "è", "ê", "à", "ù", "ç", "ë", "ï", "ô", "û"];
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

  function createQuestions() {
    // Garantiza que los nueve sujetos aparezcan al menos una vez.
    // Las once preguntas restantes se eligen al azar entre todos los sujetos.
    const additional = Array.from({ length: QUESTION_COUNT - SUBJECTS.length }, () =>
      SUBJECTS[Math.floor(Math.random() * SUBJECTS.length)]
    );
    return shuffle([...SUBJECTS, ...additional]);
  }

  function normalizeAnswer(value) {
    // NFC unifica representaciones Unicode, pero conserva y exige los acentos.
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
      ? '<div class="etre-exercise-feedback is-error" role="status">Cuidado, incorrecto. Inténtalo de nuevo.</div>'
      : phase === "must-correct"
        ? `<div class="etre-exercise-feedback is-error" role="status">Incorrecto. La respuesta correcta es <strong>${escapeHTML(question.answer)}</strong>.</div>
           <p class="etre-exercise-required">Para continuar, escribe la respuesta correcta.</p>`
        : '<div class="etre-exercise-feedback" role="status" aria-live="polite"></div>';

    root.innerHTML = `
      <div class="etre-exercise-topline">
        <span>Pregunta ${questionIndex + 1} de ${QUESTION_COUNT}</span>
        <span>${results.reduce((sum, item) => sum + item.points, 0).toLocaleString("es-ES", { maximumFractionDigits: 1 })} / 20 puntos</span>
      </div>
      <div class="etre-exercise-progress" role="progressbar" aria-label="Progreso del ejercicio" aria-valuemin="0" aria-valuemax="20" aria-valuenow="${questionIndex}">
        <span style="width: ${progress}%"></span>
      </div>
      <div class="etre-exercise-question">
        <div class="etre-exercise-answer-row">
          <span class="etre-exercise-subject" aria-label="Pronombre personal">${escapeHTML(question.subject)}</span>
          <label class="etre-exercise-input-wrap">
            <span class="sr-only">Escribe únicamente la forma conjugada del verbo être</span>
            <input
              class="etre-exercise-input"
              type="text"
              inputmode="text"
              autocomplete="off"
              autocapitalize="none"
              spellcheck="false"
              maxlength="12"
              placeholder="Tu réponse…"
              aria-describedby="etre-exercise-instruction"
              ${phase === "must-correct" ? 'data-required-answer="true"' : ""}
            >
          </label>
        </div>
        <p class="etre-exercise-instruction" id="etre-exercise-instruction">Escribe únicamente el verbo conjugado, sin repetir el sujeto.</p>
        <div class="etre-exercise-accent-area">
          <span>Caracteres especiales</span>
          <div class="etre-exercise-accent-keys" aria-label="Insertar caracteres especiales">
            ${ACCENT_CHARS.map(char => `<button type="button" class="etre-accent-key" data-accent="${char}" aria-label="Insertar ${char}">${char}</button>`).join("")}
          </div>
        </div>
        ${retryMessage}
        <div class="etre-exercise-actions">
          <button type="button" class="etre-exercise-check" data-check ${phase === "must-correct" ? "disabled" : ""}>
            Comprobar respuesta
          </button>
          <button type="button" class="etre-exercise-continue" data-continue ${phase !== "must-correct" ? "hidden" : "disabled"}>
            Continuar
          </button>
        </div>
      </div>
    `;

    const input = $(".etre-exercise-input");
    // Mantiene el foco para facilitar la escritura sin desplazar la página.
    input?.focus({ preventScroll: true });
    if (phase === "must-correct") updateRequiredState();
  }

  function recordAnswer(firstAnswer, secondAnswer, points) {
    results.push({
      subject: currentQuestion().subject,
      firstAnswer,
      secondAnswer,
      expected: currentQuestion().answer,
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
    const feedback = $(".etre-exercise-feedback");
    if (feedback) {
      feedback.className = "etre-exercise-feedback is-success";
      feedback.textContent = "Correcto.";
    }
    const checkButton = $("[data-check]");
    if (checkButton) checkButton.disabled = true;
    const input = $(".etre-exercise-input");
    if (input) input.disabled = true;
    transitionTimer = window.setTimeout(advanceQuestion, 650);
  }

  function checkAnswer() {
    if (phase !== "answer" && phase !== "retry") return;
    const input = $(".etre-exercise-input");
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

    // El segundo error vale cero. Se exige escribir la forma correcta para desbloquear.
    recordAnswer(firstAttemptAnswer, answer, 0);
    phase = "must-correct";
    renderQuestion();
  }

  function updateRequiredState() {
    const input = $(".etre-exercise-input");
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
      <div class="etre-exercise-results">
        <span class="etre-exercise-kicker">Sesión completada</span>
        <h3>¡Ejercicio terminado!</h3>
        <div class="etre-exercise-final-score">${total.toLocaleString("es-ES", { maximumFractionDigits: 1 })}<span>/ 20</span></div>
        <p class="etre-exercise-score-caption">Tu puntuación final</p>
        <div class="etre-exercise-stats">
          <div><strong>${firstTry}</strong><span>Correctas a la primera</span></div>
          <div><strong>${secondTry}</strong><span>Correctas al segundo intento</span></div>
          <div><strong>${incorrect}</strong><span>Incorrectas</span></div>
        </div>
        <div class="etre-exercise-review">
          <h4>Resumen de tus respuestas</h4>
          <div class="etre-exercise-review-table-wrap">
            <table class="etre-exercise-review-table">
              <thead><tr><th>#</th><th>Sujeto</th><th>1.er intento</th><th>2.º intento</th><th>Respuesta correcta</th><th>Puntos</th></tr></thead>
              <tbody>
                ${results.map((item, index) => `
                  <tr>
                    <td>${index + 1}</td>
                    <td><strong>${escapeHTML(item.subject)}</strong></td>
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
        <button type="button" class="etre-exercise-restart" data-restart>Hacer de nuevo el ejercicio</button>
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
      const input = $(".etre-exercise-input");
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
      if (phase === "must-correct" && normalizeAnswer($(".etre-exercise-input")?.value) === normalizeAnswer(currentQuestion().answer)) {
        advanceQuestion();
      }
      return;
    }
    if (event.target.closest("[data-restart]")) startExercise();
  });

  root.addEventListener("input", event => {
    if (event.target.matches(".etre-exercise-input") && phase === "must-correct") updateRequiredState();
  });

  root.addEventListener("keydown", event => {
    if (event.key !== "Enter" || !event.target.matches(".etre-exercise-input")) return;
    event.preventDefault();
    if (phase === "must-correct") {
      if (!$("[data-continue]")?.disabled) advanceQuestion();
    } else {
      checkAnswer();
    }
  });

  startExercise();
})();
