Layout.page(async (main) => {
  const { link, empty, toast, actions } = UI;
  const [rooms, pcs] = await Promise.all([API.getRooms(), API.getAssets({ type: "PC" })]);
  const withPcs = rooms.filter((r) => r.total);
  const go = async (value) => {
    const bySerial = pcs.find((p) => p.info.serial && p.info.serial.toLowerCase() === value.trim().toLowerCase());
    const a = bySerial || (await API.getAsset(value));
    location.href = Parts.reportUrl(a.tag);
  };
  main.innerHTML = html`
    <div class="crumbs">Report an issue</div>
    <div><h1>Report a PC issue</h1><p class="sub">First, identify the computer. Then tell us what needs attention.</p></div>
    <div class="steps"><span>1   Identify PC</span><i>────────</i><span class="off">2   Report issue</span></div>
    <section class="half">
      <div class="card"><div class="actions" style="align-items:center"><h2>Scan QR code</h2><span class="badge lav" style="min-width:0">Recommended</span></div><p class="muted">Use the QR label attached to the PC or its workstation.</p>
        <video hidden muted playsinline></video><div class="camera">${icon("camera", 28)}<b>Camera is off</b><span>Allow camera access to start scanning.</span></div>
        <div class="actions" style="align-items:center"><button class="btn purple" data-action="camera">${icon("camera", 16)} Enable camera</button><label class="linkbtn" style="color:var(--purple);cursor:pointer">Or upload a QR image<input type="file" id="qrFile" accept="image/*" hidden></label></div></div>
      <form class="card" id="tagForm"><h2>Enter serial number</h2><p class="muted">No camera? Find the serial number on the PC’s asset label.</p>
        <label class="field">PC serial number<input name="tag" placeholder="Enter the full serial number" required></label><p class="small muted">Use the PC serial number or asset tag, not the monitor’s.</p><div><button class="btn purple">${icon("search", 16)} Find PC</button></div></form>
    </section>
    <section class="card"><div><h2>Find from inventory</h2><p class="muted">Choose a room and workstation if the label is missing or unreadable.</p></div>
      <div style="display:flex;gap:12px;flex-wrap:wrap"><span class="searchbox">${icon("search", 18)}<input id="q" placeholder="Search asset ID or workstation" aria-label="Search"></span>
      <select id="room" aria-label="Room" style="width:180px">${withPcs.map((r) => html`<option value="${r.id}" ${r.id === "830" ? html`selected` : ""}>Room ${r.id}</option>`)}</select></div>
      <div id="results"></div></section>`;

  const q = main.querySelector("#q"), room = main.querySelector("#room"), results = main.querySelector("#results");
  const list = () => {
    const text = q.value.trim().toLowerCase();
    const found = pcs.filter((p) => p.room === room.value && p.lifecycle !== "Disposed" && (p.tag.toLowerCase().includes(text) || String(p.seat) === text));
    results.innerHTML = found.length ? html`<div class="tablewrap"><table><tr><th>Computer</th><th>Location</th><th>Serial number</th><th>Action</th></tr>
      ${found.slice(0, 8).map((p) => html`<tr><td><div class="pcname">${icon("pc", 22)}<div><b>${p.tag}</b><div class="small muted">PC / system unit</div></div></div></td><td>Room ${p.room} · Workstation ${p.seat}</td><td class="muted">${p.info.serial || "Not recorded"}</td><td><button class="btn sm purple" data-action="pick" data-tag="${p.tag}">Report issue</button></td></tr>`)}</table></div>
      <p class="small muted">${found.length} matching PC   ·   Confirm the asset ID and location before reporting.</p>` : empty("No matching PC.");
  };
  q.oninput = list;
  room.onchange = list;
  list();
  UI.onSubmit(main.querySelector("#tagForm"), (data) => go(data.get("tag")));
  main.querySelector("#qrFile").onchange = async (e) => {
    try { if (e.target.files[0]) await go(await QR.image(e.target.files[0])); } catch (err) { toast(err.message, true); }
  };
  actions(main, {
    pick: ({ tag }) => go(tag),
    camera: async () => { await QR.camera(main.querySelector("video"), (tag) => go(tag).catch((e) => toast(e.message, true))); main.querySelector(".camera").hidden = true; },
  });
});
