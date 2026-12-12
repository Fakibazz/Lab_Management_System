// The one-time token arrives after the # so it never appears in server logs.
UI.onSubmit(document.querySelector("form"), async (data) => {
  if (data.get("password") !== data.get("confirm")) throw new Error("Passwords do not match.");
  await API.resetPassword({ token: location.hash.slice(1), password: data.get("password") });
  UI.toast("Password changed. You can log in now.");
  setTimeout(() => (location.href = "index.html"), 1500);
});
