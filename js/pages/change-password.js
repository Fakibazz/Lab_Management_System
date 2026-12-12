Layout.page(async (main, user) => {
  main.innerHTML = html`<div class="head"><div><h1>Change your password</h1><p class="muted">For security, the initial Main Admin password must be changed before using the system.</p></div></div>
    <form class="card stack" style="max-width:520px">
      <label class="field">Current password<input type="password" name="currentPassword" required autocomplete="current-password"></label>
      <label class="field">New password<input type="password" name="newPassword" minlength="10" required autocomplete="new-password"></label>
      <label class="field">Confirm new password<input type="password" name="confirmPassword" minlength="10" required autocomplete="new-password"></label>
      <div><button class="btn purple">Update password</button></div>
    </form>`;
  UI.onSubmit(main.querySelector("form"), async data => {
    const d = Object.fromEntries(data);
    if (d.newPassword !== d.confirmPassword) throw new Error("New passwords do not match.");
    if (d.newPassword.length < 10) throw new Error("Use at least 10 characters for the new password.");
    await API.changePassword({ currentPassword: d.currentPassword, newPassword: d.newPassword });
    const updated = { ...user, mustChangePassword: false };
    Session.set(updated, Session.token());
    UI.toast("Password changed successfully.");
    location.href = Layout.home(user.role);
  });
});
