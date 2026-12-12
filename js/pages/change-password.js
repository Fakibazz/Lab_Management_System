if (!Session.get()) location.replace("index.html");
UI.onSubmit(document.querySelector("form"), async (data) => {
  if (data.get("password") !== data.get("confirm")) throw new Error("Passwords do not match.");
  const { user, token } = await API.changePassword({ name: data.get("name"), current: data.get("current"), password: data.get("password") });
  Session.set(user, token);
  location.href = Layout.home(user.role);
});
