Layout.page(async (main) => {
  const { empty, badge, link } = UI;
  const [rooms, assets] = await Promise.all([API.getRooms(), API.getAssets()]);
  const active = rooms.filter((r) => r.active);
  const options = (selected) => active.map((r) => html`<option value="${r.id}" ${r.id === selected ? html`selected` : ""}>Room ${r.id}</option>`);
  const kv = (k, v) => html`<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  main.innerHTML = html`<div><h1>Movement Request</h1><p class="sub">Request to move equipment between lab rooms. Your request will be reviewed before any equipment is moved.</p></div>
    <section class="cols"><form class="stack">
      <div class="card"><h2>Choose the rooms</h2><div class="fields"><label class="field">From room *<select name="from">${options("830")}</select></label><label class="field">To room *<select name="to">${options("802")}</select></label></div><p class="small muted">Equipment will be listed from the source room. Choose a different room as the destination.</p></div>
      <div class="card"><div class="field">Component to move *<div class="choices center solid">${["PC", "Monitor", "Mouse", "Keyboard"].map((t, i) => html`<label><input type="radio" name="component" value="${t}" ${i === 0 ? html`checked` : ""}><span>${t}</span></label>`)}</div></div>
        <div class="row"><h2 id="pick"></h2><b id="count" style="color:var(--purple)"></b></div><span class="searchbox">${icon("search", 18)}<input id="q" placeholder="Search by asset ID or workstation" aria-label="Search equipment"></span><div id="list"></div></div>
      <div class="card"><h2>Add request details</h2><label class="field">Reason for movement *<textarea name="reason" required></textarea></label><div class="fields">
        <label class="field">Preferred movement date *<input type="date" name="date" min="${new Date().toLocaleDateString("en-CA")}" required></label>
        <label class="field">Movement type *<select name="type"><option>Permanent relocation</option><option>Temporary loan</option></select></label></div><p class="small muted">The lab team will confirm the movement schedule after approval.</p></div>
      <div class="row"><a class="btn" href="${link("pages/movements/index.html")}">Cancel</a><button class="btn purple">Submit movement request</button></div>
    </form>
    <aside class="stack"><div class="card" id="summary"></div><div class="card tips"><h3>Before equipment is moved</h3><p>Submit this request for review by the lab team. Do not move any equipment until your request is approved.</p><p class="small">You will be notified when the request status changes.</p></div></aside></section>`;
  const form = main.querySelector("form");
  const picked = new Set();
  const type = () => form.elements.component.value;
  const summary = () => {
    main.querySelector("#count").textContent = picked.size + " selected";
    main.querySelector("#summary").innerHTML = html`<h2>Request summary</h2><div class="routebox"><small>FROM</small><b>Room ${form.from.value}</b><small>↓</small><small>TO</small><b>Room ${form.to.value}</b></div>
      ${kv(type() + "s selected", picked.size)}${kv("Movement type", form.type.value)}${kv("Preferred date", form.date.value || "Not set")}
      <b>Selected equipment</b><div class="muted">${picked.size ? [...picked].map((t) => html`<div>${t}</div>`) : "None yet"}</div>`;
  };
  const list = () => {
    const text = main.querySelector("#q").value.trim().toLowerCase();
    const found = assets.filter((a) => a.room === form.from.value && a.type === type() && a.status === "Working" && (a.tag.toLowerCase().includes(text) || String(a.seat) === text));
    main.querySelector("#pick").textContent = `Select ${type()}s to move`;
    main.querySelector("#list").innerHTML = found.length ? html`<div class="tablewrap" style="max-height:250px;overflow:auto"><table><tr><th><input type="checkbox" id="all" aria-label="Select all listed" ${found.every((a) => picked.has(a.tag)) ? html`checked` : ""}></th><th>${type()} / asset ID</th><th>Workstation</th><th>Status</th></tr>
      ${found.map((a) => html`<tr class="${picked.has(a.tag) ? "picked" : ""}"><td><input type="checkbox" value="${a.tag}" ${picked.has(a.tag) ? html`checked` : ""} aria-label="Select ${a.tag}"></td><td><b>${a.tag}</b></td><td>${a.seat}</td><td style="color:var(--green)">${a.status}</td></tr>`)}</table></div>
      <p class="small muted">Showing ${found.length} from Room ${form.from.value}</p>` : empty("No working equipment of this type in the source room.");
  };
  main.querySelector("#list").onchange = (e) => {
    e.stopPropagation();
    const all = e.target.id === "all";
    const boxes = all ? [...e.currentTarget.querySelectorAll("td input")] : [e.target];
    boxes.forEach((box) => {
      box.checked = e.target.checked;
      box.checked ? picked.add(box.value) : picked.delete(box.value);
      box.closest("tr").classList.toggle("picked", box.checked);
    });
    if (!all) e.currentTarget.querySelector("#all").checked = !e.currentTarget.querySelector("td input:not(:checked)");
    summary();
  };
  form.onchange = (e) => { if (["from", "component"].includes(e.target.name)) { picked.clear(); list(); } summary(); };
  main.querySelector("#q").oninput = list;
  list();
  summary();
  UI.onSubmit(form, async (data) => {
    await API.createMovement({ ...Object.fromEntries(data), tags: [...picked] });
    location.href = link("pages/movements/index.html");
  });
});
