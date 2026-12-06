// Connect your teammate's Home page here (e.g. "../home/index.html" or a full URL)
const HOME_PAGE_URL = "../home/index.html";

const authForm = document.getElementById("authForm");
const emailInput = document.getElementById("emailInput");
const submitBtn = document.getElementById("submitBtn");
const formFeedback = document.getElementById("formFeedback");
const authTitle = document.getElementById("authTitle");
const authSubtitle = document.getElementById("authSubtitle");
const footerPrompt = document.getElementById("footerPrompt");
const toggleModeBtn = document.getElementById("toggleModeBtn");
const socialButtons = document.querySelectorAll(".social-btn");

const sessionApi = window.FunFusionSession;
let isSignUpMode = false;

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

async function homePageExists() {
  if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
    return false;
  }
  try {
    const response = await fetch(HOME_PAGE_URL, { method: "HEAD" });
    return response.ok;
  } catch {
    return false;
  }
}

async function connectUser(emailOrLabel, provider = "Email") {
  clearFeedback();
  setButtonsDisabled(true);
  submitBtn.textContent = "Connecting...";
  showFeedback(`Connecting ${emailOrLabel} to FunFusion...`, true);

  sessionApi.setSession({
    email: emailOrLabel,
    provider,
    connectedAt: Date.now(),
  });

  const canAutoRedirect = await homePageExists();
  if (canAutoRedirect) {
    window.location.href = HOME_PAGE_URL;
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
    footerPrompt.textContent = "Don't have account?";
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
