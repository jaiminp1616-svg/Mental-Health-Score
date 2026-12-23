/**
 * MindScope Frontend Application
 * Connects to existing FastAPI backend at http://127.0.0.1:8000
 */

const API_BASE_URL = "https://mindscope-api-874i.onrender.com";
const PREDICT_ENDPOINT = `${API_BASE_URL}/predict`;
const TOTAL_STEPS = 4;

let currentStep = 1;

// DOM Elements
const form = document.getElementById("assessmentForm");
const assessmentCard = document.getElementById("assessmentCard");
const resultCard = document.getElementById("resultCard");
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");
const submitBtn = document.getElementById("submitBtn");
const btnSpinner = document.getElementById("btnSpinner");
const resetBtn = document.getElementById("resetBtn");
const stepperBar = document.getElementById("stepperBar");
const stepperFill = document.getElementById("stepperFill");
const apiErrorBanner = document.getElementById("apiErrorBanner");
const apiErrorText = document.getElementById("apiErrorText");
const reviewGrid = document.getElementById("reviewGrid");
const resultSummaryGrid = document.getElementById("resultSummaryGrid");
const scoreNumberEl = document.getElementById("scoreNumber");
const gaugeFillEl = document.getElementById("gaugeFill");
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const navLinks = document.getElementById("navLinks");

// Initialize Icons
if (window.lucide) {
  lucide.createIcons();
}

/* ==========================================================================
   Mobile Navigation
   ========================================================================== */
mobileMenuBtn.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
});

navLinks.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    mobileMenuBtn.setAttribute("aria-expanded", "false");
  });
});

/* ==========================================================================
   Sync Range Sliders & Number Inputs
   ========================================================================== */
function bindSliderAndNumber(fieldId, suffix = " hrs") {
  const rangeEl = document.getElementById(`${fieldId}_range`);
  const numberEl = document.getElementById(fieldId);
  const badgeEl = document.getElementById(`val-${fieldId}`);

  if (!rangeEl || !numberEl || !badgeEl) return;

  const updateBadge = (val) => {
    const num = Number(val);
    badgeEl.textContent = Number.isFinite(num) ? `${num.toFixed(1)}${suffix}` : `—`;
  };

  rangeEl.addEventListener("input", () => {
    numberEl.value = rangeEl.value;
    updateBadge(rangeEl.value);
    clearFieldError(fieldId);
  });

  numberEl.addEventListener("input", () => {
    const num = Number(numberEl.value);
    if (Number.isFinite(num)) {
      const clamped = Math.min(Math.max(num, Number(rangeEl.min)), Number(rangeEl.max));
      rangeEl.value = clamped;
      updateBadge(numberEl.value);
    }
    clearFieldError(fieldId);
  });

  updateBadge(numberEl.value);
}

bindSliderAndNumber("avg_daily_usage_hours");
bindSliderAndNumber("study_hours");
bindSliderAndNumber("physical_activity_hours");
bindSliderAndNumber("sleep_hours_per_night");

/* ==========================================================================
   Validation Helpers (Strictly matching main.py Pydantic schema)
   ========================================================================== */
function setFieldError(fieldId, message) {
  const errEl = document.getElementById(`err-${fieldId}`);
  const inputEl = document.getElementById(fieldId);
  if (errEl) errEl.textContent = message;
  if (inputEl) inputEl.classList.add("input-invalid");
}

function clearFieldError(fieldId) {
  const errEl = document.getElementById(`err-${fieldId}`);
  const inputEl = document.getElementById(fieldId);
  if (errEl) errEl.textContent = "";
  if (inputEl) inputEl.classList.remove("input-invalid");
}

function validateStep(step) {
  let isValid = true;

  if (step === 1) {
    const age = Number(document.getElementById("age").value);
    if (!Number.isInteger(age) || age < 10 || age > 100) {
      setFieldError("age", "Enter a whole number between 10 and 100.");
      isValid = false;
    } else {
      clearFieldError("age");
    }

    ["gender", "country", "academic_level"].forEach((id) => {
      const val = document.getElementById(id).value;
      if (!val) {
        setFieldError(id, "Please select an option.");
        isValid = false;
      } else {
        clearFieldError(id);
      }
    });
  }

  if (step === 2) {
    ["most_used_platform", "purpose_of_use"].forEach((id) => {
      const val = document.getElementById(id).value;
      if (!val) {
        setFieldError(id, "Please select an option.");
        isValid = false;
      } else {
        clearFieldError(id);
      }
    });

    const usage = Number(document.getElementById("avg_daily_usage_hours").value);
    if (!Number.isFinite(usage) || usage < 0 || usage > 24) {
      setFieldError("avg_daily_usage_hours", "Enter a value between 0 and 24 hours.");
      isValid = false;
    } else {
      clearFieldError("avg_daily_usage_hours");
    }

    const unlocksRaw = document.getElementById("daily_unlocks").value;
    const unlocks = Number(unlocksRaw);
    if (unlocksRaw === "" || !Number.isInteger(unlocks) || unlocks < 0) {
      setFieldError("daily_unlocks", "Enter a whole number of 0 or greater.");
      isValid = false;
    } else {
      clearFieldError("daily_unlocks");
    }
  }

  if (step === 3) {
    const study = Number(document.getElementById("study_hours").value);
    if (!Number.isFinite(study) || study < 0 || study > 24) {
      setFieldError("study_hours", "Enter a value between 0 and 24 hours.");
      isValid = false;
    } else {
      clearFieldError("study_hours");
    }

    const activity = Number(document.getElementById("physical_activity_hours").value);
    if (!Number.isFinite(activity) || activity < 0 || activity > 2) {
      setFieldError("physical_activity_hours", "Backend constraint: enter a value between 0 and 2 hours.");
      isValid = false;
    } else {
      clearFieldError("physical_activity_hours");
    }

    const sleep = Number(document.getElementById("sleep_hours_per_night").value);
    if (!Number.isFinite(sleep) || sleep < 0 || sleep > 24) {
      setFieldError("sleep_hours_per_night", "Enter a value between 0 and 24 hours.");
      isValid = false;
    } else {
      clearFieldError("sleep_hours_per_night");
    }
  }

  if (step === 4) {
    const stress = document.querySelector('input[name="stress_level"]:checked');
    if (!stress) {
      setFieldError("stress_level", "Please select your stress level.");
      isValid = false;
    } else {
      clearFieldError("stress_level");
    }
  }

  return isValid;
}

/* ==========================================================================
   Collect Payload (Exact JSON structure required by main.py)
   ========================================================================== */
function getPayload() {
  const stressChecked = document.querySelector('input[name="stress_level"]:checked');
  return {
    age: parseInt(document.getElementById("age").value, 10),
    gender: document.getElementById("gender").value,
    country: document.getElementById("country").value,
    academic_level: document.getElementById("academic_level").value,
    most_used_platform: document.getElementById("most_used_platform").value,
    purpose_of_use: document.getElementById("purpose_of_use").value,
    avg_daily_usage_hours: parseFloat(document.getElementById("avg_daily_usage_hours").value),
    daily_unlocks: parseInt(document.getElementById("daily_unlocks").value, 10),
    study_hours: parseFloat(document.getElementById("study_hours").value),
    physical_activity_hours: parseFloat(document.getElementById("physical_activity_hours").value),
    sleep_hours_per_night: parseFloat(document.getElementById("sleep_hours_per_night").value),
    stress_level: stressChecked ? stressChecked.value : ""
  };
}

function renderSummaryItems(targetEl, data) {
  const entries = [
    ["Age", `${data.age} yrs`],
    ["Gender", data.gender],
    ["Country", data.country],
    ["Academic Level", data.academic_level],
    ["Platform", data.most_used_platform],
    ["Purpose", data.purpose_of_use],
    ["Daily Usage", `${data.avg_daily_usage_hours} hrs`],
    ["Daily Unlocks", data.daily_unlocks],
    ["Study Hours", `${data.study_hours} hrs`],
    ["Physical Activity", `${data.physical_activity_hours} hrs`],
    ["Sleep / Night", `${data.sleep_hours_per_night} hrs`],
    ["Stress Level", data.stress_level]
  ];

  targetEl.innerHTML = entries
    .map(
      ([label, value]) => `
        <div class="review-item">
          <span>${label}</span>
          <strong>${escapeHtml(String(value))}</strong>
        </div>
      `
    )
    .join("");
}

function escapeHtml(str) {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* ==========================================================================
   Step Navigation
   ========================================================================== */
function updateStepUI() {
  document.querySelectorAll(".form-step").forEach((el) => {
    el.classList.toggle("active", Number(el.dataset.step) === currentStep);
  });

  document.querySelectorAll(".step-item").forEach((el) => {
    const stepNum = Number(el.dataset.step);
    el.classList.toggle("active", stepNum === currentStep);
    el.classList.toggle("completed", stepNum < currentStep);
  });

  const progressPct = ((currentStep - 1) / (TOTAL_STEPS - 1)) * 100;
  stepperFill.style.width = `${progressPct}%`;
  stepperBar.setAttribute("aria-valuenow", String(currentStep));

  prevBtn.disabled = currentStep === 1;
  nextBtn.classList.toggle("hidden", currentStep === TOTAL_STEPS);
  submitBtn.classList.toggle("hidden", currentStep !== TOTAL_STEPS);

  if (currentStep === TOTAL_STEPS) {
    renderSummaryItems(reviewGrid, getPayload());
  }
}

nextBtn.addEventListener("click", () => {
  hideApiError();
  if (validateStep(currentStep)) {
    currentStep = Math.min(currentStep + 1, TOTAL_STEPS);
    updateStepUI();
  }
});

prevBtn.addEventListener("click", () => {
  hideApiError();
  currentStep = Math.max(currentStep - 1, 1);
  updateStepUI();
});

// Update review card live if stress level changes on step 4
document.querySelectorAll('input[name="stress_level"]').forEach((radio) => {
  radio.addEventListener("change", () => {
    clearFieldError("stress_level");
    if (currentStep === TOTAL_STEPS) {
      renderSummaryItems(reviewGrid, getPayload());
    }
  });
});

/* ==========================================================================
   API Error & Loading Helpers
   ========================================================================== */
function showApiError(message) {
  apiErrorText.textContent = message;
  apiErrorBanner.classList.remove("hidden");
  apiErrorBanner.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideApiError() {
  apiErrorBanner.classList.add("hidden");
}

function setLoading(isLoading) {
  submitBtn.disabled = isLoading;
  prevBtn.disabled = isLoading || currentStep === 1;
  btnSpinner.classList.toggle("hidden", !isLoading);
  submitBtn.querySelector(".btn-icon").classList.toggle("hidden", isLoading);
  submitBtn.querySelector(".btn-text").textContent = isLoading
    ? "Predicting..."
    : "Predict Mental Health Score";
}

/* ==========================================================================
   Score Animation & Gauge Display
   ========================================================================== */
function animateScore(targetValue) {
  const duration = 900;
  const startTime = performance.now();

  function tick(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    scoreNumberEl.textContent = (targetValue * eased).toFixed(3);
    if (progress < 1) {
      requestAnimationFrame(tick);
    } else {
      scoreNumberEl.textContent = targetValue.toFixed(3);
    }
  }

  requestAnimationFrame(tick);

  // Neutral visual ring fill scaled cleanly to 0–10 for display continuity
  const circumference = 2 * Math.PI * 82; // ~515.2
  const normalized = Math.max(0, Math.min(targetValue / 10, 1));
  gaugeFillEl.style.strokeDashoffset = String(circumference * (1 - normalized));
}

/* ==========================================================================
   Form Submission -> FastAPI POST /predict
   ========================================================================== */
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideApiError();

  for (let s = 1; s <= TOTAL_STEPS; s++) {
    if (!validateStep(s)) {
      currentStep = s;
      updateStepUI();
      return;
    }
  }

  const payload = getPayload();
  setLoading(true);

  try {
    const response = await fetch(PREDICT_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      let detail = `Server responded with status ${response.status}.`;
      try {
        const errData = await response.json();
        if (errData.detail) {
          detail = Array.isArray(errData.detail)
            ? errData.detail.map((d) => `${d.loc?.slice(-1)[0]}: ${d.msg}`).join(" | ")
            : String(errData.detail);
        }
      } catch {
        // Keep generic HTTP message if body isn't JSON
      }
      throw new Error(detail);
    }

    const result = await response.json();
    const score = Number(result.predicted_mental_health_score);

    if (!Number.isFinite(score)) {
      throw new Error("API returned an unexpected response format.");
    }

    // Show Result Dashboard
    assessmentCard.classList.add("hidden");
    resultCard.classList.remove("hidden");
    renderSummaryItems(resultSummaryGrid, payload);

    // Reset gauge before animating
    gaugeFillEl.style.strokeDashoffset = "515.2";
    requestAnimationFrame(() => animateScore(score));

    resultCard.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    const message =
      err instanceof TypeError
        ? `Could not connect to ${PREDICT_ENDPOINT}. Please ensure your FastAPI server is running.`
        : err.message;
    showApiError(message);
  } finally {
    setLoading(false);
  }
});

/* ==========================================================================
   Reset Assessment
   ========================================================================== */
resetBtn.addEventListener("click", () => {
  resultCard.classList.add("hidden");
  assessmentCard.classList.remove("hidden");
  currentStep = 1;
  hideApiError();
  updateStepUI();
  assessmentCard.scrollIntoView({ behavior: "smooth", block: "start" });
});

// Initial render
updateStepUI();
