const form = document.getElementById("owner-login-form");
const emailInput = document.getElementById("owner-email");
const passwordInput = document.getElementById("owner-password");
const submitButton = document.getElementById("login-submit");
const errorBox = document.getElementById("login-error");

function destination() {
  const candidate = new URLSearchParams(window.location.search).get("next");
  if (candidate && candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.includes("\\") && !candidate.startsWith("/login")) {
    return candidate;
  }
  return "/app/";
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!emailInput || !passwordInput || !submitButton || !errorBox) return;
  submitButton.disabled = true;
  submitButton.textContent = "Signing in…";
  errorBox.textContent = "";
  try {
    const response = await fetch("/api/v1/auth/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ email: emailInput.value, password: passwordInput.value }),
    });
    if (!response.ok) {
      let message = "Sign-in failed. Check your email and password.";
      try {
        const result = await response.json();
        if (response.status === 429) message = result.error?.message || "Too many attempts. Try again later.";
      } catch {}
      errorBox.textContent = message;
      passwordInput.value = "";
      passwordInput.focus();
      return;
    }
    passwordInput.value = "";
    window.location.replace(destination());
  } catch {
    errorBox.textContent = "The Company OS server could not be reached. Check your connection and try again.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Sign in securely";
  }
});
