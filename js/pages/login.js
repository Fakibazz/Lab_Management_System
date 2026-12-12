(function () {
  const form = document.querySelector(".login-card");
  const id = form.querySelector('[name="user-id"]');
  const password = form.querySelector('[name="password"]');
  const remember = form.querySelector('[name="remember"]');
  try { id.value = localStorage.getItem("lms_remembered_id") || ""; } catch {}
  remember.checked = Boolean(id.value);
  form.querySelector(".toggle-password").onclick = (e) => {
    const hidden = password.type === "password";
    password.type = hidden ? "text" : "password";
    e.currentTarget.setAttribute("aria-label", hidden ? "Hide password" : "Show password");
  };
  document.getElementById("scanQrBtn").onclick = () => (location.href = "scan.html");
  UI.onSubmit(form, async () => {
    const { user, token } = await API.login({ id: id.value.trim(), password: password.value });
    if (remember.checked) localStorage.setItem("lms_remembered_id", id.value.trim());
    else localStorage.removeItem("lms_remembered_id");
    Session.set(user, token);
    if (user.mustChange) return void (location.href = "change-password.html");
    location.href = Layout.home(user.role);
  });
  if (CONFIG.USE_MOCK) document.getElementById("demo").hidden = false;
})();
