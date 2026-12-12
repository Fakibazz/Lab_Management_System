Layout.page(async (main, user) => {
  const { badge, when, link, empty, actions, modal, toast, param } = UI;
  const tag = param("asset");
  const staff = user.role === "assistant";
  const SECTIONS = {
    purchase: ["Purchase and assignment", { manufacturer: "Manufacturer", model: "Model", serial: "Serial number", purchaseDate: "Purchase date", vendor: "Supplier / vendor", price: "Purchase price", invoice: "Invoice", warranty: "Warranty expiry" }],
    hardware: ["Hardware specifications", { processor: "Processor", clock: "Clock speed", cores: "CPU cores", ram: "Memory (RAM)", ramType: "RAM type", ramSlots: "RAM slots used", storage: "Storage capacity", storageType: "Storage type", gpu: "Graphics card", motherboard: "Motherboard", psu: "Power supply", ports: "USB / display ports" }],
    os: ["Operating system", { os: "Operating system", edition: "Edition", osVersion: "Version / build", osInstalled: "Installation date", activation: "Activation status", antivirus: "Antivirus" }],
    network: ["Network information", { mac: "MAC address", hostname: "Host name", ip: "IP address", connectionType: "Connection type" }],
    monitor: ["Monitor details", { brand: "Brand", model: "Model", serial: "Serial number", screenSize: "Screen size", resolution: "Native resolution", panel: "Panel type", refreshRate: "Refresh rate", connection: "Connection" }],
  };

  async function draw() {
    const a = await API.getAsset(tag || "");
    const [history, siblings] = await Promise.all([API.getHistory(a.tag), API.getAssets({ room: a.room })]);
    const isPc = a.type === "PC";
    const monitor = isPc && siblings.find((x) => x.type === "Monitor" && x.seat === a.seat && x.lifecycle !== "Disposed");
    // Students see specifications and condition, not purchase or network records.
    const keys = isPc ? ["purchase", "hardware", "os", "network"] : a.type === "Monitor" ? ["purchase", "monitor"] : ["purchase"];
    const visible = keys.filter((k) => user.role !== "student" || !["purchase", "network"].includes(k));
    const specs = (fields, info) => html`<div class="specs">${Object.entries(fields).map(([k, label]) => html`<div><span>${label}</span><b class="${info[k] ? "" : "none"}">${info[k] || "Not recorded"}</b></div>`)}</div>`;

    main.innerHTML = html`
      <a href="${link("pages/labs/room-details.html")}?room=${a.room}">← Back to room ${a.room}</a>
      <div class="head"><div><h1>${isPc ? "Computer details" : a.type + " details"}</h1><p class="muted">Condition, specifications, software and history in one record.</p></div></div>
      <section class="card"><div class="head"><div><h2>${a.tag}</h2><span class="muted">Room ${a.room} · Workstation ${a.seat}</span></div>${badge(a.status)}</div>
        <div class="actions"><a class="btn sm purple" href="${link("pages/issues/report.html")}?asset=${encodeURIComponent(a.tag)}">Report an issue</a>
        ${staff && a.lifecycle !== "Disposed" && a.lifecycle !== "In transit" ? html`
          ${a.lifecycle !== "In maintenance" ? html`<button class="btn sm" data-action="asset" data-do="maintenance" data-title="Send to maintenance">Send to maintenance</button>` : ""}
          ${a.lifecycle ? html`<button class="btn sm" data-action="asset" data-do="release" data-title="Release to service">Release to service</button>` : ""}
          ${a.lifecycle !== "Not working" ? html`<button class="btn sm" data-action="asset" data-do="notWorking" data-title="Mark not working">Mark not working</button>` : ""}
          <button class="btn sm danger" data-action="asset" data-do="dispose" data-title="Remove device">Remove device</button>` : ""}</div></section>
      <section class="card"><h2>Current problems</h2>${a.openIssues.length ? a.openIssues.map((i) => html`<div class="item"><div class="row"><b>${i.category}: ${i.title}</b>${badge(i.status)}</div><span class="small muted">${i.id} · ${i.severity} severity</span></div>`) : empty("No open hardware or software issues.")}</section>
      ${isPc ? html`<section class="card"><div class="head"><h2>Connected devices</h2>${staff ? html`<button class="btn sm" data-action="connections">Update</button>` : ""}</div>
        <div class="stats" style="grid-template-columns:repeat(3,minmax(0,1fr))">${["Monitor", "Mouse", "Keyboard"].map((d) => html`<div class="item"><b>${d}</b>${badge((a.connections || {})[d] || "Not recorded")}${d === "Monitor" && monitor ? Parts.assetLink(monitor.tag) : ""}</div>`)}</div></section>` : ""}
      ${visible.map((k) => html`<section class="card"><div class="head"><h2>${SECTIONS[k][0]}</h2>${staff ? html`<button class="btn sm" data-action="edit" data-key="${k}">Update</button>` : ""}</div>${specs(SECTIONS[k][1], a.info)}</section>`)}
      ${isPc ? html`<section class="card"><div class="head"><h2>Installed software</h2>${staff ? html`<button class="btn sm purple" data-action="software">Add software</button>` : ""}</div>
        ${(a.software || []).length ? html`<div class="table-wrap"><table><tr><th>Application</th><th>Version</th><th>Course / lab</th><th>Licence</th></tr>${a.software.map((s) => html`<tr><td>${s.name}</td><td>${s.version}</td><td>${s.course}</td><td>${s.licence}</td></tr>`)}</table></div>` : empty("No software recorded yet.")}</section>` : ""}
      <section class="card"><h2>Update history</h2>${history.length ? html`<div class="table-wrap"><table><tr><th>Date</th><th>By</th><th>Change</th><th>Note</th></tr>${history.map((h) => html`<tr><td>${when(h.at)}</td><td>${h.by}</td><td>${h.action}</td><td>${h.note}</td></tr>`)}</table></div>` : empty("No history recorded.")}</section>`;

    const save = async (data) => { await API.updateAsset(a.tag, data); toast("Saved."); await draw(); };
    const input = (name, label, value, required) => html`<label class="field">${label}<input name="${name}" value="${value || ""}" ${required ? html`required` : ""}></label>`;
    actions(main, {
      asset: ({ do: action, title }) => Parts.assetModal(a.tag, action, title, draw),
      edit: ({ key }) => modal(SECTIONS[key][0], html`<div class="fields">${Object.entries(SECTIONS[key][1]).map(([k, label]) => input(k, label, a.info[k]))}</div>`, "Save",
        (values) => save({ section: SECTIONS[key][0].toLowerCase(), info: values })),
      connections: () => modal("Connected devices", ["Monitor", "Mouse", "Keyboard"].map((d) => html`<label class="field">${d}<select name="${d}">${["Connected", "Disconnected"].map((s) => html`<option ${(a.connections || {})[d] === s ? html`selected` : ""}>${s}</option>`)}</select></label>`), "Save",
        (values) => save({ section: "connections", connections: values })),
      software: () => modal("Add software", [input("name", "Application", "", true), input("version", "Version"), input("course", "Course / lab"), input("licence", "Licence")], "Add",
        (values) => save({ section: "software list", software: values })),
    });
  }
  await draw();
});
