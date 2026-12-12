(function () {
  const form = document.querySelector(".login-card");
  const id = form.querySelector('[name="user-id"]');
  const password = form.querySelector('[name="password"]');
  const remember = form.querySelector('[name="remember"]');
  const universitySelect = form.querySelector('[name="universityCode"]');
  API.getUniversities().then((universities) => {
    universitySelect.innerHTML = universities.map((u) => `<option value="${String(u.code).replace(/[&<>"']/g, "")}">${String(u.name).replace(/[&<>"']/g, "")} (${String(u.code).replace(/[&<>"']/g, "")})</option>`).join("");
  }).catch((err) => UI.toast(err.message, true));
  try { id.value = localStorage.getItem("lms_remembered_id") || ""; } catch {}
  remember.checked = Boolean(id.value);
  form.querySelector(".toggle-password").onclick = (e) => {
    const hidden = password.type === "password";
    password.type = hidden ? "text" : "password";
    e.currentTarget.setAttribute("aria-label", hidden ? "Hide password" : "Show password");
  };
  document.getElementById("scanQrBtn").onclick = () => (location.href = "scan.html");
  UI.onSubmit(form, async () => {
    const { user, token } = await API.login({ id: id.value.trim(), password: password.value, universityCode: universitySelect.value });
    if (remember.checked) localStorage.setItem("lms_remembered_id", id.value.trim());
    else localStorage.removeItem("lms_remembered_id");
    Session.set(user, token);
    location.href = user.mustChangePassword ? UI.link("pages/account/change-password.html") : Layout.home(user.role);
  });
  if (CONFIG.USE_MOCK) document.getElementById("demo").hidden = false;
})();
