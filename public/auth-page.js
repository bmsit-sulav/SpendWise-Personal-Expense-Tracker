const authTheme = localStorage.getItem("spendwise.theme") === "dark" ? "dark" : "light";
document.documentElement.dataset.theme = authTheme;

const authTabs = [...document.querySelectorAll("[data-auth-mode]")];
const authForms = {
  login: document.querySelector("#login-form"),
  signup: document.querySelector("#signup-form"),
};

function setAuthMode(mode) {
  for (const tab of authTabs) {
    const active = tab.dataset.authMode === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  for (const [formMode, authForm] of Object.entries(authForms)) {
    authForm.hidden = formMode !== mode;
  }
  document.title = mode === "signup" ? "Create account — SpendWise" : "Sign in — SpendWise";
}

for (const tab of authTabs) {
  tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode));
  tab.addEventListener("keydown", (event) => {
    const activeIndex = authTabs.indexOf(tab);
    const nextIndex = event.key === "ArrowRight" || event.key === "ArrowDown"
      ? (activeIndex + 1) % authTabs.length
      : event.key === "ArrowLeft" || event.key === "ArrowUp"
        ? (activeIndex + authTabs.length - 1) % authTabs.length
        : event.key === "Home"
          ? 0
          : event.key === "End"
            ? authTabs.length - 1
            : -1;
    if (nextIndex === -1) return;
    event.preventDefault();
    authTabs[nextIndex].focus();
    setAuthMode(authTabs[nextIndex].dataset.authMode);
  });
}

for (const [mode, authForm] of Object.entries(authForms)) {
  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = document.querySelector(`#${mode}-message`);
    if (mode === "signup" && document.querySelector("#signup-password").value !==
      document.querySelector("#signup-password-confirm").value) {
      message.textContent = "The passwords do not match.";
      return;
    }
    const email = document.querySelector(`#${mode}-email`).value.trim();
    const password = document.querySelector(`#${mode}-password`).value;
    const submitButton = authForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    message.textContent = mode === "signup" ? "Creating your account…" : "Signing in…";
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Authentication failed.");
      if (result.requiresEmailConfirmation) {
        authForm.reset();
        message.textContent = "Check your email to confirm your account. You'll be signed in automatically.";
        return;
      }
      window.location.replace("/");
    } catch (error) {
      message.textContent = error.message || "Authentication failed. Try again.";
    } finally {
      submitButton.disabled = false;
    }
  });
}

const initialMode = new URLSearchParams(window.location.search).get("mode") === "signup"
  ? "signup"
  : "login";
setAuthMode(initialMode);

if (new URLSearchParams(window.location.search).get("confirmation") === "failed") {
  document.querySelector("#login-message").textContent =
    "That confirmation link is invalid or expired. Request a new one, then try again.";
}

async function completeEmailConfirmation() {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");
  if (!accessToken || !refreshToken) {
    if (new URLSearchParams(window.location.search).has("confirmed")) {
      document.querySelector("#login-message").textContent = "Email confirmed. Sign in to continue.";
    }
    return;
  }

  history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
  const message = document.querySelector("#login-message");
  message.textContent = "Confirming your account…";
  try {
    const response = await fetch("/api/auth/session", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: Number(hash.get("expires_in")) || 3600,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not confirm your account.");
    window.location.replace("/");
  } catch (error) {
    message.textContent = error.message || "Could not confirm your account. Try signing in.";
  }
}

completeEmailConfirmation();
