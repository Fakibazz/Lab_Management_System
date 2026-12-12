Layout.page(async (main, user) => {
  const { link, param } = UI;
  if (!param("asset")) return location.replace(link("pages/issues/identify-pc.html"));
  const a = await API.getAsset(param("asset"));
  const kv = (k, v) => html`<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  const equipment = ["PC / system unit", "Monitor", "Mouse", "Keyboard", "Other"];
  main.innerHTML = html`
    <div class="crumbs">Report an issue   /   Issue details</div>
    <div><h1>Tell us what’s wrong</h1><p class="sub">Describe the issue so the support team can get this PC back on track.</p></div>
    <div class="steps"><span>✓   Identify PC</span><i>────────</i><span>2   Report issue</span></div>
    <section class="cols">
      <form class="card" style="padding:28px;gap:22px"><div><h2>Issue details</h2><p class="muted">Fields marked * are required.</p></div>
        <label class="field">Issue title *<input name="title" required maxlength="120" placeholder="e.g. PC turns on but the screen stays black"></label>
        <div class="fields"><label class="field">Category *<select name="category" required><option value="">Select a category</option>${["Hardware", "Software", "Network", "Peripheral", "Other"].map((c) => html`<option>${c}</option>`)}</select></label>
          <label class="field">Affected equipment *<select name="equipment">${equipment.map((e) => html`<option ${e === a.type ? html`selected` : ""}>${e}</option>`)}</select></label></div>
        <div class="field">How much is this affecting your work? *<div class="choices">${[["Low", "Work can continue"], ["Medium", "Some tasks blocked"], ["High", "Unable to use PC"]].map(([v, d]) => html`<label><input type="radio" name="severity" value="${v}" ${v === "Medium" ? html`checked` : ""}><b>${v}</b><small>${d}</small></label>`)}</div></div>
        <label class="field">Description *<textarea name="description" required style="min-height:142px" placeholder="What happened? Include any error messages, when it started, and what you’ve already tried."></textarea></label>
        <div class="field">Attachments (optional)<label class="upload">${icon("upload", 26)}<div><b>Upload screenshots or photos</b><small id="chosen">PNG, JPG or PDF · Up to 10 MB each</small></div><span class="btn">Browse files</span><input type="file" name="files" multiple accept="image/png,image/jpeg,application/pdf"></label></div>
        <label class="field">Contact email *<input name="email" type="email" required value="${user.email || ""}" placeholder="Enter your email address"></label>
        <p class="muted" style="font-size:13px">The support team will use this email to follow up on your issue.</p>
        <div class="row"><a class="btn" href="${link("pages/issues/identify-pc.html")}">Back</a><button class="btn purple">Submit issue</button></div>
      </form>
      <aside class="stack"><div class="card" style="gap:18px"><span class="green">${icon("check")}PC identified</span>${icon("monitor", 36)}<h3 style="font-size:22px">${a.tag}</h3>
        ${kv("Room", "Room " + a.room)}${kv("Workstation", a.seat)}${kv("PC serial number", a.info.serial || "Not recorded")}
        ${a.openIssues.map((i) => html`<div class="item warn"><span class="small">Already reported</span><b>${i.title}</b></div>`)}
        <div><a class="btn" href="${link("pages/issues/identify-pc.html")}">Change PC</a></div></div>
        <div class="card tips"><h3>A helpful report includes</h3><ul><li>The exact error message you see</li><li>When the problem first appeared</li><li>Steps you’ve already tried</li></ul><b>Never include passwords or other sensitive information.</b></div></aside>
    </section>`;
  const form = main.querySelector("form");
  form.files.onchange = () => { main.querySelector("#chosen").textContent = [...form.files.files].map((f) => f.name).join(", ") || "PNG, JPG or PDF · Up to 10 MB each"; };
  UI.onSubmit(form, async (data) => {
    const files = data.getAll("files").filter((f) => f.name);
    if (files.some((f) => f.size > 10 * 1024 * 1024)) throw new Error("Each file must be 10 MB or smaller.");
    const issue = await API.createIssue({ ...Object.fromEntries(data), tag: a.tag, files });
    form.innerHTML = html`<h2>Issue submitted</h2><p>Your reference is <b>${issue.id}</b>. The lab assistant will verify it.</p><div><a class="btn purple" href="${link("pages/issues/list.html")}">Track it</a></div>`;
  });
});
