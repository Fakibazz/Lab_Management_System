Layout.page(async (main) => {
  const { badge, link, empty } = UI;
  const maintenance = document.body.dataset.nav === "maintenance";
  const disposal = document.body.dataset.nav === "disposal";
  const state = { q: "", room: "", type: maintenance || disposal ? "" : "PC", status: "" };
  const rooms = await API.getRooms();

  async function draw() {
    const [assets, history] = await Promise.all([API.getAssets(), API.getHistory()]);
    const list = assets.filter((a) => (!maintenance || ["In maintenance", "Not working"].includes(a.status)) && (!disposal || ["Not working", "Disposed"].includes(a.status))
      && (!state.room || a.room === state.room) && (!state.type || a.type === state.type) && (!state.status || a.status === state.status)
      && a.tag.toLowerCase().includes(state.q.toLowerCase()));
    const select = (name, label, values) => html`<select data-filter="${name}" aria-label="${label}"><option value="">${label}: all</option>${values.map((v) => html`<option ${state[name] === v ? html`selected` : ""}>${v}</option>`)}</select>`;
    main.innerHTML = html`<div class="head"><div><h1>${maintenance ? "Maintenance" : disposal ? "Disposal" : "Devices"}</h1><p class="sub">${maintenance ? "Devices being repaired or not working." : disposal ? "Devices that are not working or already removed." : "Every device and its current condition."}</p></div>
        <a class="btn primary" href="${link("pages/devices/add.html")}">+ Register device</a></div>
      <section class="card">${maintenance || disposal ? "" : html`<div class="specs"><input data-filter="q" placeholder="Search asset tag" aria-label="Search asset tag" value="${state.q}">
          ${select("room", "Room", rooms.map((r) => r.id))}${select("type", "Type", ["PC", "Monitor", "Mouse", "Keyboard"])}${select("status", "Status", ["Working", "Reported", "In process", "In maintenance", "Not working", "In transit", "Disposed"])}</div>`}
        <div id="table">${list.length ? html`<div class="tablewrap"><table><tr><th>Asset tag</th><th>Type</th><th>Room / seat</th><th>Status</th><th>Problem</th><th>Action</th></tr>
          ${list.slice(0, 100).map((a) => html`<tr><td>${Parts.assetLink(a.tag)}</td><td>${a.type}</td><td>${a.room} / ${a.seat}</td><td>${badge(a.status)}</td>
            <td>${a.openIssues.map((i) => i.category + ": " + i.title).join("; ") || (history.find((h) => h.tag === a.tag && a.lifecycle) || {}).note || "—"}</td>
            <td>${disposal ? (a.lifecycle === "Disposed" ? "—" : html`<button class="btn sm danger" data-action="act" data-do="dispose" data-title="Remove device" data-tag="${a.tag}">Remove</button>`) : a.lifecycle === null ? html`<button class="btn sm" data-action="act" data-do="maintenance" data-title="Send to maintenance" data-tag="${a.tag}">Maintenance</button>`
              : ["In maintenance", "Not working"].includes(a.lifecycle) ? html`<button class="btn sm primary" data-action="act" data-do="release" data-title="Release to service" data-tag="${a.tag}">Release</button>` : ""}</td></tr>`)}</table></div>
          <p class="small muted">Showing ${Math.min(list.length, 100)} of ${list.length}.</p>` : empty(maintenance ? "Nothing is in maintenance." : "No devices match.")}</div></section>`;
    main.querySelectorAll("[data-filter]").forEach((el) => (el.onchange = async () => { state[el.dataset.filter] = el.value; await draw(); }));
    UI.actions(main, { act: ({ tag, do: action, title }) => Parts.assetModal(tag, action, title, draw) });
  }
  await draw();
});
