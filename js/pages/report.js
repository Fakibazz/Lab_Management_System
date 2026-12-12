Layout.page(async (main, user) => {
  const { link, toast, badge, param } = UI;
  if (!param("asset")) return location.replace(link("pages/issues/identify-pc.html"));
  const a = await API.getAsset(param("asset"));
  main.innerHTML = html`
    <div><h1>Tell us what’s wrong</h1><p class="muted">Step 2 of 2: describe the issue so the lab assistant can fix it.</p></div>
    <section class="cols">
      <form class="card"><h2>Issue details</h2>
        <label class="field">Issue title *<input name="title" required maxlength="120" placeholder="e.g. PC turns on but the screen stays black"></label>
        <label class="field">Request type *<select name="requestType" required><option value="INCIDENT">Problem / Incident</option><option value="SERVICE_REQUEST">Service request / Requirement</option></select></label>
        <label class="field">Category *<select name="category" required><option value="">Select a category</option>${["Hardware", "Software", "Network", "Peripheral", "Installation", "Upgrade", "Other"].map((c) => html`<option>${c}</option>`)}</select></label>
        <label class="field">How much is this affecting your work? *</label>
        <div class="choices">${["Low", "Medium", "High"].map((s) => html`<label><input type="radio" name="severity" value="${s}" ${s === "Medium" ? html`checked` : ""}>${s}</label>`)}</div>
        <label class="field">Description *<textarea name="description" required placeholder="What happened? Include error messages, when it started and what you tried."></textarea></label>
        <label class="field">Photos or screenshots (optional)<input type="file" name="files" multiple accept="image/png,image/jpeg,application/pdf"></label>
        <div class="row"><a class="btn" href="${link("pages/issues/identify-pc.html")}">Back</a><button class="btn purple">Submit issue</button></div>
      </form>
      <aside class="stack"><div class="card"><span class="small ok badge">Device identified</span><h2>${a.tag}</h2><span>Room ${a.room} · Workstation ${a.seat}</span>${badge(a.status)}
        ${a.openIssues.map((i) => html`<div class="item warn"><span class="small">Already reported</span><b>${i.title}</b></div>`)}</div>
        <div class="card"><h3>A helpful report includes</h3><ul style="padding-left:18px"><li>The exact error message</li><li>When it first appeared</li><li>Steps you already tried</li></ul><b class="small">Never include passwords.</b></div></aside>
    </section>`;
  const form = main.querySelector("form");
  UI.onSubmit(form, async (data) => {
    const files = data.getAll("files").filter((f) => f.name);
    if (files.some((f) => f.size > 10 * 1024 * 1024)) throw new Error("Each file must be 10 MB or smaller.");
    const uploadedFiles = files.length ? await API.uploadIssueFiles(files) : [];
    const issue = await API.createIssue({ ...Object.fromEntries(data), tag: a.tag, files: uploadedFiles });
    form.innerHTML = html`<h2>Issue submitted</h2><p>Your reference is <b>${issue.id}</b>. The lab assistant will verify it.</p><div><a class="btn purple" href="${link("pages/issues/list.html")}">Track it</a></div>`;
  });
});
