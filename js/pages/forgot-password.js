UI.onSubmit(document.querySelector("form"), async (data) => {
  await API.forgotPassword({ email: data.get("email") });
  UI.toast(CONFIG.USE_MOCK ? "Demo mode: no email is sent." : "If the email is registered, a reset link has been sent.");
});
