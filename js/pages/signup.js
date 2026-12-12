(function () {
  const form = document.querySelector(".signup-card");
  UI.onSubmit(form, async (data) => {
    const d = Object.fromEntries(data);
    if (!d.name.trim() || !d.id.trim() || !d.role) throw new Error("Please fill in all fields and select a role.");
    if (d.password.length < 8) throw new Error("Password must contain at least 8 characters.");
    if (d.password !== d["confirm-password"]) throw new Error("Passwords do not match.");
    const result = await API.signup({ name: d.name.trim(), id: d.id.trim(), role: d.role, email: d.email.trim(), password: d.password });
    UI.toast(result && result.pending ? "Account created. It must be approved before you can log in." : "Account created. You can log in now.");
    setTimeout(() => (location.href = "index.html"), result && result.pending ? 3200 : 1200);
  });
})();
