const HOME_PAGE_URL = "../index.html";
const FALLBACK_HOME_URL = "../home/index.html";

const authForm = document.getElementById("authForm");
const emailInput = document.getElementById("emailInput");
const submitBtn = document.getElementById("submitBtn");
const formFeedback = document.getElementById("formFeedback");
const authTitle = document.getElementById("authTitle");
const authSubtitle = document.getElementById("authSubtitle");
const footerPrompt = document.getElementById("footerPrompt");
const toggleModeBtn = document.getElementById("toggleModeBtn");
const socialButtons = document.querySelectorAll(".social-btn");
const sessionBanner = document.getElementById("sessionBanner");
const sessionBannerText = document.getElementById("sessionBannerText");
const signOutBtn = document.getElementById("signOutBtn");

const sessionApi = window.FunFusionSession || {
  getSession() {
    try {
      const raw = window.localStorage.getItem("FunFusionSession");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setSession(data) {
    try {
      window.localStorage.setItem("FunFusionSession", JSON.stringify(data));
    } catch {
      // Ignore storage errors gracefully.
    }
    return data;
  },
  clearSession() {
    try {
      window.localStorage.removeItem("FunFusionSession");
    } catch {
      // Ignore storage errors gracefully.
    }
  }
};

let isSignUpMode = false;

function renderExistingSession() {
  if (!sessionBanner || !sessionBannerText) return;
  const active = sessionApi.getSession();
  if (active && active.email) {
    sessionBannerText.textContent = `Signed in as ${active.email} (${active.provider || "Email"})`;
    sessionBanner.hidden = false;
  } else {
    sessionBanner.hidden = true;
  }
}

function showFeedback(message, isSuccess = false) {
  formFeedback.textContent = message;
  formFeedback.classList.add("visible");
  formFeedback.classList.toggle("success", isSuccess);
}

function clearFeedback() {
  formFeedback.textContent = "";
  formFeedback.classList.remove("visible", "success");
  emailInput.classList.remove("input-error");
  submitBtn.classList.remove("connected");
}

function setButtonsDisabled(disabled) {
  submitBtn.disabled = disabled;
  socialButtons.forEach((btn) => {
    btn.disabled = disabled;
  });
}

async function resolveHomeUrl() {
  if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
    return HOME_PAGE_URL;
  }
  const candidates = [HOME_PAGE_URL, FALLBACK_HOME_URL];
  for (const url of candidates) {
    try {
      const response = await fetch(url, { method: "HEAD" });
      if (response.ok) return url;
    } catch {
      // Try next candidate URL.
    }
  }
  return null;
}

async function connectUser(emailOrLabel, provider = "Email") {
  clearFeedback();
  setButtonsDisabled(true);
  submitBtn.textContent = "Connecting...";
  showFeedback(`Connecting ${emailOrLabel} to FunFusion...`, true);

  sessionApi.setSession({
    email: emailOrLabel,
    provider,
    mode: isSignUpMode ? "signup" : "signin",
    connectedAt: Date.now(),
  });
  renderExistingSession();

  const targetUrl = await resolveHomeUrl();
  if (targetUrl) {
    window.setTimeout(() => {
      window.location.href = targetUrl;
    }, 300);
    return;
  }

  window.setTimeout(() => {
    setButtonsDisabled(false);
    submitBtn.textContent = "Connected ✓";
    submitBtn.classList.add("connected");

    formFeedback.textContent = `Connected as ${emailOrLabel}. `;
    const homeLink = document.createElement("a");
    homeLink.href = HOME_PAGE_URL;
    homeLink.textContent = "Open Home";
    formFeedback.appendChild(homeLink);
    formFeedback.classList.add("visible", "success");
  }, 350);
}

function updateModeCopy() {
  clearFeedback();
  if (isSignUpMode) {
    authTitle.textContent = "Create Account";
    authSubtitle.textContent = "Join FunFusion today";
    submitBtn.textContent = "Continue";
    footerPrompt.textContent = "Already have an account?";
    toggleModeBtn.textContent = "Sign in";
  } else {
    authTitle.textContent = "Welcome Back";
    authSubtitle.textContent = "Enter your Details";
    submitBtn.textContent = "Continue";
    footerPrompt.textContent = "Don't have an account?";
    toggleModeBtn.textContent = "Sign up";
  }
  emailInput.focus();
}

authForm.addEventListener("submit", (event) => {
  event.preventDefault();
  clearFeedback();

  const email = emailInput.value.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!email) {
    emailInput.classList.add("input-error");
    showFeedback("Please enter your email address.");
    emailInput.focus();
    return;
  }

  if (!emailPattern.test(email)) {
    emailInput.classList.add("input-error");
    showFeedback("Please enter a valid email (e.g. name@example.com).");
    emailInput.focus();
    return;
  }

  connectUser(email, isSignUpMode ? "Email Sign Up" : "Email");
});

emailInput.addEventListener("input", () => {
  if (submitBtn.classList.contains("connected")) {
    submitBtn.textContent = "Continue";
    clearFeedback();
  }
});

toggleModeBtn.addEventListener("click", () => {
  isSignUpMode = !isSignUpMode;
  updateModeCopy();
});

socialButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const provider = button.dataset.provider;
    connectUser(`${provider} Account`, provider);
  });
});

if (signOutBtn) {
  signOutBtn.addEventListener("click", () => {
    sessionApi.clearSession();
    renderExistingSession();
    clearFeedback();
    submitBtn.textContent = "Continue";
    showFeedback("Signed out of your local session.", true);
  });
}

renderExistingSession();
