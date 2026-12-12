Layout.page(async (main) => {
  const { link, empty, toast, actions } = UI;
  const [rooms, pcs] = await Promise.all([API.getRooms(), API.getAssets({ type: "PC" })]);
  const withPcs = rooms.filter((r) => r.total);
  const go = async (tag) => {
    const a = await API.getAsset(tag);
    location.href = link("pages/issues/report.html") + "?asset=" + encodeURIComponent(a.tag);
  };
  main.innerHTML = html`
    <div><h1>Report a PC issue</h1><p class="muted">Step 1 of 2: identify the computer.</p></div>
    <section class="half">
      <div class="card"><h2>Scan QR code</h2><p class="muted">Use the QR label on the PC or its workstation.</p><video hidden muted playsinline></video>
        <div class="actions"><button class="btn purple" data-action="camera">Enable camera</button><label class="btn">Upload a QR image<input type="file" id="qrFile" accept="image/*" hidden></label></div></div>
      <form class="card" id="tagForm"><h2>Enter asset tag</h2><p class="muted">The tag is printed on the label.</p>
        <label class="field">Asset tag<input name="tag" placeholder="IICT-PC-A0016_K" required></label><div><button class="btn purple">Find PC</button></div></form>
    </section>
    <section class="card"><h2>Find from inventory</h2><div class="fields">
      <input id="q" placeholder="Search asset tag or workstation" aria-label="Search">
      <select id="room" aria-label="Room">${withPcs.map((r) => html`<option value="${r.id}" ${r.id === "830" ? html`selected` : ""}>Room ${r.id}</option>`)}</select></div>
      <div id="results"></div></section>`;

  const q = main.querySelector("#q"), room = main.querySelector("#room"), results = main.querySelector("#results");
  const list = () => {
    const text = q.value.trim().toLowerCase();
    const found = pcs.filter((p) => p.room === room.value && p.lifecycle !== "Disposed" && (p.tag.toLowerCase().includes(text) || String(p.seat) === text));
    results.innerHTML = found.length ? html`<div class="table-wrap"><table><tr><th>Computer</th><th>Workstation</th><th>Status</th><th>Action</th></tr>
      ${found.slice(0, 15).map((p) => html`<tr><td>${p.tag}</td><td>${p.seat}</td><td>${UI.badge(p.status)}</td><td><button class="btn sm purple" data-action="pick" data-tag="${p.tag}">Report issue</button></td></tr>`)}</table></div>
      <p class="small muted">Showing ${Math.min(found.length, 15)} of ${found.length}. Search to narrow the list.</p>` : empty("No matching PC.");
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
    camera: () => QR.camera(main.querySelector("video"), (tag) => go(tag).catch((e) => toast(e.message, true))),
  });
});
