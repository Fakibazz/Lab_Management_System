(function () {
  const form = document.querySelector(".signup-card");
  const registrationFields = form.querySelector("#registrationFields");
  const otpFields = form.querySelector("#otpFields");
  const submit = form.querySelector("#submitBtn");
  const help = form.querySelector("#otpHelp");
  const universitySelect = form.querySelector('[name="universityCode"]');
  let challengeId = null;
  let step = "registration";
  form.elements.otp.required = false;

  API.getUniversities().then((universities) => {
    universitySelect.innerHTML = universities.map((u) => `<option value="${String(u.code).replace(/[&<>"']/g, "")}">${String(u.name).replace(/[&<>"']/g, "")} (${String(u.code).replace(/[&<>"']/g, "")})</option>`).join("");
    if (!universities.length) UI.toast("No active university is configured. Contact the system administrator.", true);
  }).catch((err) => UI.toast(err.message, true));

  form.onsubmit = async (event) => {
    event.preventDefault();
    submit.disabled = true;
    try {
      if (step === "registration") {
        const name = form.elements.name.value.trim();
        const registrationId = form.elements.registrationId.value.trim();
        const password = form.elements.password.value;
        const confirm = form.elements["confirm-password"].value;
        if (!name || !registrationId || !universitySelect.value) throw new Error("Please complete all required fields.");
        if (password.length < 8) throw new Error("Password must contain at least 8 characters.");
        if (password !== confirm) throw new Error("Passwords do not match.");
        if (!form.elements.terms.checked) throw new Error("Please accept the Terms and Conditions.");
        const result = await API.signup({ universityCode: universitySelect.value, registrationId, name, password });
        challengeId = result.challengeId;
        registrationFields.hidden = true;
        [...registrationFields.querySelectorAll("input,select")].forEach(el => el.disabled = true);
        otpFields.hidden = false;
        form.elements.otp.disabled = false;
        form.elements.otp.required = true;
        help.textContent = `A six digit code has been sent to ${result.maskedEmail}. Enter it below to activate your account.`;
        submit.textContent = "Verify and create account";
        step = "otp";
        form.elements.otp.focus();
      } else {
        const result = await API.verifySignup({ challengeId, otp: form.elements.otp.value.trim() });
        Session.set(result.user, result.token);
        UI.toast("Your account has been verified.");
        location.href = Layout.home(result.user.role);
      }
    } catch (err) {
      UI.toast(err.message, true);
    } finally {
      submit.disabled = false;
    }
  };
})();
