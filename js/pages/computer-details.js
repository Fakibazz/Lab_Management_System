Layout.page(async (main, user) => {
  const { badge, when, link, empty, actions, modal, toast, param } = UI;
  const tag = param("asset");
  const staff = user.role === "assistant";
  const SECTIONS = {
    purchase: ["Purchase & room assignment", "Procurement, ownership and the computer’s current location.", "Update asset record",
      { manufacturer: "Manufacturer", model: "Model", serial: "PC serial number", purchaseDate: "Purchase date", vendor: "Supplier / vendor", price: "Purchase price & currency", invoice: "Invoice / purchase order", warrantyStart: "Warranty start", warranty: "Warranty expiry", assigned: "Assignment date", custodian: "Department / custodian", batch: "Funding / purchase batch" }],
    hardware: ["Hardware specifications", "Detailed system unit inventory, including upgrade and replacement information.", "Update hardware",
      { processor: "Processor", cpuModel: "CPU model / generation", clock: "Clock speed · unit not recorded", cores: "CPU cores / threads", ram: "Memory (RAM)", ramType: "RAM type / speed", ramSlots: "RAM slots used", ramMax: "Maximum supported RAM", storage: "Storage capacity", storageType: "Storage type / interface", drive: "Drive model / serial number", drives: "Additional drives", gpu: "Graphics card / GPU", vram: "Graphics memory (VRAM)", motherboard: "Motherboard model", chipset: "Chipset", bios: "BIOS / UEFI version", biosDate: "BIOS release date", psu: "Power supply / wattage", chassis: "Chassis / form factor", nic: "Network adapter", wifi: "Wi-Fi / Bluetooth", ports: "USB / display ports", otherHw: "Other installed hardware" }],
    os: ["Operating system", "OS identity, activation and maintenance status.", "Update OS",
      { os: "Operating system", edition: "Edition", osVersion: "Version / build", arch: "Architecture", osInstalled: "Installation date", activation: "Activation / licence status", osUpdate: "Last OS update", patch: "Security patch level", antivirus: "Antivirus / endpoint protection", avDate: "Antivirus last updated", boot: "Boot mode", osNotes: "OS notes" }],
    monitor: ["Monitor details", "The monitor assigned to this computer is tracked as a separate asset.", "Update monitor",
      { brand: "Brand", model: "Model", serial: "Serial number", connection: "Connection interface", refreshRate: "Refresh rate", screenSize: "Screen size", resolution: "Native resolution", panel: "Panel type", aspect: "Aspect ratio", purchaseDate: "Purchase date", vendor: "Supplier / invoice", warranty: "Warranty expiry" }],
    network: ["Network information", "Recorded connectivity and addressing information.", "Update network",
      { mac: "MAC address", hostname: "Host name", ip: "IPv4 / IPv6 address", connectionType: "Connection type", vlan: "Network / VLAN", dhcp: "DHCP / static assignment", subnet: "Subnet / gateway", dns: "DNS servers", netNotes: "Network notes" }],
  };

  async function draw() {
    const a = await API.getAsset(tag || "");
    const [history, siblings, rooms] = await Promise.all([API.getHistory(a.tag), API.getAssets({ room: a.room }), API.getRooms()]);
    const isPc = a.type === "PC";
    const monitor = isPc && siblings.find((x) => x.type === "Monitor" && x.seat === a.seat && x.lifecycle !== "Disposed");
    const hidden = user.role === "student" ? ["purchase", "network"] : [];
    const val = (label, v) => html`<div><span>${label}</span><b class="${v ? "" : "none"}">${v || "Not recorded"}</b></div>`;
    const specs = (fields, info, extra = "") => html`<div class="specs">${extra}${Object.entries(fields).map(([k, label]) => val(label, info[k]))}</div>`;
    const updated = (what) => { const h = history.find((x) => x.action.toLowerCase() === ("updated " + what).toLowerCase()); return html`<div class="updated"><span>Last updated: ${h ? when(h.at) : "Not recorded"}</span><span>Updated by: ${h ? h.by : "Not recorded"}</span></div>`; };
    const head = (title, sub, button, action, key) => html`<div class="head"><div><h2>${title}</h2><p class="muted">${sub}</p></div>${staff && button ? html`<button class="btn" data-action="${action}" data-key="${key || ""}">${button}</button>` : ""}</div>`;
    const section = (key, owner = a) => {
      const [title, sub, button, fields] = SECTIONS[key];
      const extra = key === "purchase" ? [val("Asset ID", a.tag), val("Assigned room", "Room " + a.room), val("Workstation", "Workstation " + a.seat), val("Asset lifecycle status", a.lifecycle)]
        : key === "monitor" ? [val("Monitor asset ID", owner.tag), val("Recorded working status", owner.status)] : "";
      return html`<section class="card">${head(title, sub, button, "edit", key)}
        ${key === "network" && owner.info.mac ? html`<b>Recorded MAC: ${owner.info.mac}</b><div class="item warn">Address format needs verification.</div>` : ""}
        ${specs(fields, owner.info, extra)}
        ${key === "purchase" ? html`<h3 style="font-size:14px">Assignment history</h3><div class="item" style="flex-direction:row;justify-content:space-between"><b>Current assignment</b><span>Room ${a.room}</span><span class="muted">Assigned on: ${a.info.assigned || "Not recorded"}</span></div>` : ""}
        ${updated(title)}</section>`;
    };
    const incomplete = !a.info.manufacturer || !a.info.model || !a.info.serial;

    main.innerHTML = html`
      <div class="crumbs"><a href="${link("pages/labs/room-details.html")}?room=${a.room}" style="color:var(--purple);font-weight:700">←  Back to Room ${a.room}</a><span>/</span><span>${isPc ? "Computer" : a.type} details</span></div>
      <div class="head"><div><h1>${isPc ? "Computer" : a.type} details</h1><p class="sub">Asset lifecycle, connected devices, specifications and course software — all in one record.</p></div><span class="badge lav">Computer lab</span></div>
      <section class="card"><div class="device-head" style="border:0;padding:0">${icon(isPc ? "tower" : "pc", 40)}<div><h3 style="font-size:24px">${a.tag}</h3><span class="muted">Room ${a.room}   ·   Workstation ${a.seat}</span></div>${badge(a.status)}</div>
        <div class="actions"><a class="btn" href="${Parts.reportUrl(a.tag)}">Report an issue</a>
        ${staff && a.lifecycle !== "Disposed" && a.lifecycle !== "In transit" ? html`
          ${a.lifecycle !== "In maintenance" ? html`<button class="btn" data-action="asset" data-do="maintenance" data-title="Send to maintenance">Send to maintenance</button>` : ""}
          ${a.lifecycle ? html`<button class="btn purple" data-action="asset" data-do="release" data-title="Release to service">Release to service</button>` : ""}
          ${a.lifecycle !== "Not working" ? html`<button class="btn" data-action="asset" data-do="notWorking" data-title="Mark not working">Mark not working</button>` : ""}
          <button class="btn danger" data-action="asset" data-do="dispose" data-title="Remove device">Remove device</button>` : ""}</div></section>
      ${incomplete ? html`<div class="strip" style="justify-content:flex-start"><b style="color:var(--purple)">Record incomplete</b><span class="muted">Unknown values are shown as “Not recorded”.</span></div>` : ""}
      ${a.openIssues.length ? html`<section class="card"><h2>Current problems</h2>${a.openIssues.map((i) => html`<div class="item"><div class="row"><b>${i.category}: ${i.title}</b>${badge(i.status)}</div><span class="small muted">${i.id} · ${i.severity} severity</span></div>`)}</section>` : ""}
      ${isPc ? html`<section class="card">${head("Connected devices", "Track connection state only for the mouse and keyboard; no serial numbers are needed.", "Update connections", "connections")}
        <div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${["Monitor", "Mouse", "Keyboard"].map((d) => html`<div class="devbox"><div class="row"><b>${d}</b>${badge((a.connections || {})[d] || "Not recorded")}</div><span class="muted small">${d === "Monitor" && monitor ? Parts.assetLink(monitor.tag) : "Connection status only"}</span></div>`)}</div>
        ${updated("connections")}</section>` : ""}
      ${a.type === "Monitor" ? section("monitor") : html`${hidden.includes("purchase") ? "" : section("purchase")}${isPc ? html`${section("hardware")}${section("os")}${monitor ? section("monitor", monitor) : ""}${hidden.includes("network") ? "" : section("network")}` : ""}`}
      ${isPc ? html`<section class="card">${head("Installed software & course readiness", "Relate installed software and versions to course requirements before assigning a lab.", "Update software inventory", "software")}
        <div class="strip"><div><h3>Course suitability: ${(a.software || []).length ? "Inventory recorded" : "Not assessed"}</h3><span class="muted">${(a.software || []).length ? "Check the list below against the course requirement." : "Software inventory is not recorded. Lab suitability cannot yet be confirmed."}</span></div>${(a.software || []).length ? "" : html`<span class="badge warn">Needs inventory</span>`}</div>
        <div class="tablewrap"><table><tr><th>Software / application</th><th>Version</th><th>Course / lab</th><th>Licence / expiry</th></tr>${(a.software || []).map((s) => html`<tr><td>${s.name}</td><td>${s.version}</td><td>${s.course}</td><td>${s.licence}</td></tr>`)}</table></div>
        ${(a.software || []).length ? "" : html`<div><h3 style="font-size:15px">No software inventory recorded</h3><p class="muted">Record each installed application, its version, licence and the course or lab that needs it.</p>${staff ? html`<button class="btn purple" style="margin-top:10px" data-action="software">Add installed software</button>` : ""}</div>`}
        ${updated("software list")}</section>` : ""}
      <section class="card">${head("Update history", "A record of what changed, when it changed and who updated it.")}<div class="tablewrap"><table><tr><th>Updated on</th><th>Updated by</th><th>Change</th><th>Note</th></tr>${history.map((h) => html`<tr><td>${when(h.at)}</td><td>${h.by}</td><td>${h.action}</td><td>${h.note}</td></tr>`)}</table></div>${history.length ? "" : html`<p class="muted">No update history recorded.</p>`}</section>`;

    const save = async (data, target = a.tag) => { await API.updateAsset(target, data); toast("Saved."); await draw(); };
    const input = (name, label, value, required) => html`<label class="field">${label}<input name="${name}" value="${value || ""}" ${required ? html`required` : ""}></label>`;
    actions(main, {
      asset: ({ do: action, title }) => Parts.assetModal(a.tag, action, title, draw),
      edit: ({ key }) => {
        const owner = key === "monitor" && isPc ? monitor : a;
        modal(SECTIONS[key][0], html`<div class="fields" style="max-height:60vh;overflow:auto">${Object.entries(SECTIONS[key][3]).map(([k, label]) => input(k, label, owner.info[k]))}</div>`, "Save",
          (values) => save({ section: SECTIONS[key][0].toLowerCase(), info: values }, owner.tag));
      },
      connections: () => modal("Connected devices", ["Monitor", "Mouse", "Keyboard"].map((d) => html`<label class="field">${d}<select name="${d}">${["Connected", "Disconnected"].map((s) => html`<option ${(a.connections || {})[d] === s ? html`selected` : ""}>${s}</option>`)}</select></label>`), "Save",
        (values) => save({ section: "connections", connections: values })),
      software: () => modal("Add software", [input("name", "Application", "", true), input("version", "Version"), input("course", "Course / lab"), input("licence", "Licence / expiry")], "Add",
        (values) => save({ section: "software list", software: values })),
    });
  }
  await draw();
});
