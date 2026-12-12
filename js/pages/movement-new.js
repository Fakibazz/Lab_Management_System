Layout.page(async (main) => {
  const { empty, badge } = UI;
  const [rooms, assets] = await Promise.all([API.getRooms(), API.getAssets()]);
  const active = rooms.filter((r) => r.active);
  const options = (selected) => active.map((r) => html`<option value="${r.id}" ${r.id === selected ? html`selected` : ""}>Room ${r.id}</option>`);
  main.innerHTML = html`<div><h1>Movement request</h1><p class="muted">The request is reviewed before any equipment is moved.</p></div>
    <form class="stack">
      <section class="card"><h2>Choose the rooms</h2><div class="fields"><label class="field">From room *<select name="from">${options("830")}</select></label><label class="field">To room *<select name="to">${options("802")}</select></label></div></section>
      <section class="card"><h2>Equipment to move</h2><div class="choices">${["PC", "Monitor", "Mouse", "Keyboard"].map((t, i) => html`<label><input type="radio" name="component" value="${t}" ${i === 0 ? html`checked` : ""}>${t}</label>`)}</div><div id="list"></div></section>
      <section class="card"><h2>Request details</h2><label class="field">Reason for movement *<textarea name="reason" required></textarea></label><div class="fields">
        <label class="field">Preferred date *<input type="date" name="date" min="${new Date().toLocaleDateString("en-CA")}" required></label>
        <label class="field">Movement type *<select name="type"><option>Permanent relocation</option></select></label></div>
        <div><button class="btn purple">Submit movement request</button></div></section>
    </form>`;
  const form = main.querySelector("form");
  const list = () => {
    const found = assets.filter((a) => a.room === form.from.value && a.type === form.elements.component.value && a.status === "Working");
    main.querySelector("#list").innerHTML = found.length ? html`<div class="table-wrap" style="max-height:320px;overflow:auto"><table><tr><th></th><th>Asset tag</th><th>Workstation</th><th>Status</th></tr>
      ${found.map((a) => html`<tr><td><input type="checkbox" name="tags" value="${a.tag}" aria-label="Select ${a.tag}"></td><td>${a.tag}</td><td>${a.seat}</td><td>${badge(a.status)}</td></tr>`)}</table></div>` : empty("No working equipment of this type in the source room.");
  };
  form.from.onchange = list;
  form.querySelectorAll("[name=component]").forEach((r) => (r.onchange = list));
  list();
  UI.onSubmit(form, async (data) => {
    await API.createMovement({ ...Object.fromEntries(data), tags: data.getAll("tags") });
    location.href = UI.link("pages/movements/index.html");
  });
});
