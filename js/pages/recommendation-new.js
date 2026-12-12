Layout.page(async (main, user) => {
  const { link, param, toast } = UI;
  const field = (name, label, extra, cls) => html`<label class="field ${cls || ""}">${label}<input name="${name}" ${extra || ""}></label>`;
  const area = (name, label, extra) => html`<label class="field">${label}<textarea name="${name}" ${extra || ""}></textarea></label>`;
  const part = (title, sub, body) => html`<div class="part"><div><h2>${title}</h2><p class="muted">${sub}</p></div>${body}</div>`;
  const chips = ["RAM", "Monitor", "CPU", "Storage", "GPU", "Keyboard / mouse", "Network", "Other"];
  main.innerHTML = html`
    <div class="crumbs">Recommendations   /   Submit recommendation</div>
    <div><h1>Recommend a component upgrade</h1><p class="sub">Identify the hardware first, then tell us what should change, how urgently it is needed and why.</p></div>
    <section class="cols"><form class="card" style="padding:28px;gap:28px">
      ${part("Identify the component or computer", "Scan its QR label to retrieve the component number and inventory details, or look it up manually.", html`
        <div class="strip"><div><b>Start with the QR code</b><div class="muted">Scan the label on the PC, monitor or component.</div></div><a class="btn purple" href="${link("scan.html")}">Scan QR code</a></div>
        <div class="field">Component / asset number *<div style="display:flex;gap:10px"><input name="tag" required placeholder="IICT-PC-A0016_K" value="${param("asset") || ""}" aria-label="Asset number"><button type="button" class="btn" id="find">Find component</button></div></div>
        <p class="small muted">No camera or unreadable QR? Enter the number printed on the asset label.</p><div id="match"></div>`)}
      ${part("Choose the part to upgrade", "Select the installed component this recommendation is about.", html`<div class="choices chips">${chips.map((p, i) => html`<label><input type="radio" name="part" value="${p}" ${i === 0 ? html`checked` : ""}><b>${p}</b></label>`)}</div>`)}
      ${part("Confirm the current component", "Use the inventory details or type the existing component name.", html`${field("current", "Current / previous component name *", html`required`)}
        <div class="fields">${field("componentNo", "Individual component number", html`placeholder="Not recorded — enter if available"`)}${field("maker", "Manufacturer / model", html`placeholder="Not recorded — type if known"`)}</div>${area("currentSpecs", "Current technical specifications")}<p class="small muted">Filled from the identified PC where known. Check the record and correct any missing details before submitting.</p>`)}
      ${part("Describe the proposed upgrade", "Name the new component and provide enough technical detail to assess it.", html`${field("proposed", "New component / model name *", html`required placeholder="Type or select a component, e.g. Kingston 32 GB RAM"`)}
        ${area("specs", "Recommended technical specifications *", html`required placeholder="Include capacity, generation, speed and form factor."`)}
        <div class="fields">${field("quantity", "Quantity needed *", html`required placeholder="e.g. 1 kit / 2 modules"`)}${field("others", "Additional affected PCs (optional)", html`placeholder="e.g. PC-01 to PC-10"`)}</div>
        ${area("compatibility", "Compatibility notes *", html`required placeholder="Motherboard support, available slots, memory limits…"`)}${field("url", "Product / datasheet link (optional)", html`type="url" placeholder="Paste a manufacturer or supplier URL"`)}`)}
      ${part("Rate how urgently it is needed", "How badly is this upgrade needed for lab work? Select one rating.", html`<div class="choices center">${["Low", "Moderate", "Needed", "High", "Critical"].map((l, i) => html`<label><input type="radio" name="urgency" value="${i + 1}" ${i === 3 ? html`checked` : ""}><b>${i + 1}</b><small>${l}</small></label>`)}</div><div class="row small muted"><span>1 · Nice to have</span><span>5 · Essential work is blocked</span></div>`)}
      ${part("Explain the reason and impact", "Give a detailed justification so the lab team can evaluate the recommendation.", html`${area("reason", "Reason / description *", html`required placeholder="The current limitation, when it occurs and why this upgrade is needed."`)}
        ${area("benefit", "Expected improvement & learning benefits *", html`required`)}${field("courses", "Affected software / courses (optional)", html`placeholder="e.g. Android Studio, virtual machines"`)}
        <div class="field">Supporting documents (optional)<label class="upload">${icon("upload", 26)}<div><b>Upload datasheets, benchmarks or photos</b><small id="chosen">PNG, JPG or PDF · Up to 10 MB each</small></div><span class="btn">Browse files</span><input type="file" name="files" multiple accept="image/png,image/jpeg,application/pdf"></label></div>`)}
      <div class="part"><b>Before you submit</b><p class="muted">Check the asset number, current component, proposed upgrade and urgency rating. Your recommendation is linked to your signed-in ${user.role} account.</p>
        <div class="row"><a class="btn" href="${link("pages/recommendations/index.html")}">Cancel</a><button class="btn purple">Submit recommendation</button></div></div>
    </form>
    <aside class="stack"><div class="card"><b style="color:var(--green)">Identification first</b><h2>Your recommendation</h2>
      ${[["1. Identify the asset", "Scan a QR label or enter the component number."], ["2. Compare old and new", "Confirm the current part and describe the proposed upgrade."], ["3. Explain the need", "Rate urgency and give a detailed reason with evidence."]].map(([t, d]) => html`<div>${t}<div class="muted"><b>${d}</b></div></div>`)}</div>
      <div class="card tips"><h3>Check before recommending</h3><ul><li>Confirm the asset and part numbers</li><li>Verify specifications and compatibility</li><li>Attach datasheets or benchmarks</li></ul></div></aside></section>`;

  const form = main.querySelector("form");
  const match = main.querySelector("#match");
  const find = async (quiet) => {
    if (!form.tag.value.trim()) return;
    try {
      const a = await API.getAsset(form.tag.value);
      match.innerHTML = html`<div class="strip"><div><b>✓  Inventory match · ${a.type === "PC" ? "PC / system unit" : a.type}</b><div class="muted">Room ${a.room}  ·  Workstation ${a.seat}</div></div><button type="button" class="btn" id="change">Change asset</button></div>`;
      if (!form.current.value && a.info.ram) { form.current.value = a.info.ram + " RAM"; form.currentSpecs.value = `Installed memory: ${a.info.ram}\nRAM slots used: ${a.info.ramSlots || "not recorded"}`; }
    } catch (err) { match.innerHTML = ""; if (!quiet) toast(err.message, true); }
  };
  main.querySelector("#find").onclick = () => find();
  find(true);
  form.files.onchange = () => { main.querySelector("#chosen").textContent = [...form.files.files].map((f) => f.name).join(", ") || "PNG, JPG or PDF · Up to 10 MB each"; };
  UI.onSubmit(form, async (data) => {
    await API.createRecommendation({ ...Object.fromEntries(data), files: data.getAll("files").filter((f) => f.name) });
    location.href = link("pages/recommendations/index.html");
  });
});
