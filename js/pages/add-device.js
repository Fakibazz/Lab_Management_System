Layout.page(async (main) => {
  const rooms = (await API.getRooms()).filter((r) => r.active);
  const input = (name, label, extra) => html`<label class="field">${label}<input name="${name}" ${extra || ""}></label>`;
  main.innerHTML = html`<a href="${UI.link("pages/devices/index.html")}">← Devices</a><div><h1>Register a device</h1><p class="sub">The asset tag is permanent and cannot be changed or reused.</p></div>
    <form class="card"><div class="fields">
      <label class="field">Device type *<select name="type">${["PC", "Monitor", "Mouse", "Keyboard"].map((t) => html`<option>${t}</option>`)}</select></label>
      <label class="field">Room *<select name="room">${rooms.map((r) => html`<option value="${r.id}">Room ${r.id}</option>`)}</select></label>
      ${input("tag", "Asset tag *", html`required placeholder="IICT-PC-A0061_K"`)}${input("serial", "Manufacturer serial number")}
      ${input("manufacturer", "Manufacturer")}${input("model", "Model")}${input("purchaseDate", "Purchase date", html`type="date"`)}${input("vendor", "Supplier / vendor")}
      ${input("warranty", "Warranty expiry", html`type="date"`)}${input("processor", "Processor (PC)")}${input("ram", "RAM (PC)")}${input("storage", "Storage (PC)")}
    </div><div><button class="btn primary">Register device</button></div></form>`;
  UI.onSubmit(main.querySelector("form"), async (data) => {
    const { type, room, tag, ...info } = Object.fromEntries(data);
    let added;
    try { added = await API.addAsset({ type, room, tag, info }); }
    catch (err) {
      // 409: the serial number is already on another device. Ask before saving.
      if (err.status !== 409 || !confirm(err.message + " Save anyway?")) throw err;
      added = await API.addAsset({ type, room, tag, info, confirmDuplicate: true });
    }
    location.href = UI.link("pages/labs/computer-details.html") + "?asset=" + encodeURIComponent(added.tag);
  });
});
