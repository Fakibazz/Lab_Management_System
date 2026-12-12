Layout.page(async (main, user) => {
  const { badge, link, empty, actions, param } = UI;
  const id = param("room") || "830";
  let selected = null;

  async function draw() {
    const [rooms, assets, res] = await Promise.all([API.getRooms(), API.getAssets({ room: id }), API.getReservations()]);
    const room = rooms.find((r) => r.id === id);
    if (!room) return void (main.innerHTML = html`<div class="card">${empty("Room not found.")}</div>`);
    const pcs = assets.filter((a) => a.type === "PC" && a.lifecycle !== "Disposed");
    selected = selected || (pcs[0] && pcs[0].tag);
    const pc = pcs.find((p) => p.tag === selected);
    const monitor = pc && assets.find((a) => a.type === "Monitor" && a.seat === pc.seat && a.lifecycle !== "Disposed");
    const today = new Date().toLocaleDateString("en-CA");
    const booked = res.filter((r) => r.room === id && r.status === "Confirmed" && r.date >= today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const spec = (label, value) => html`<div><span>${label}</span><b class="${value ? "" : "none"}">${value || "Not recorded"}</b></div>`;
    const deviceCard = (a, kind) => html`<div class="card"><div class="head"><div><span class="small muted">${kind}</span><h3>${a.tag}</h3></div>${badge(a.status)}</div>
      <div class="specs" style="grid-template-columns:1fr 1fr">${a.type === "PC"
        ? [spec("Processor", a.info.processor), spec("Memory (RAM)", a.info.ram), spec("Storage", a.info.storage), spec("Operating system", a.info.os)]
        : [spec("Brand", a.info.brand), spec("Refresh rate", a.info.refreshRate), spec("Connection", a.info.connection)]}</div>
      ${a.openIssues.map((i) => html`<div class="item warn"><b>${i.category}: ${i.title}</b><span class="small">${i.status}</span></div>`)}
      <div class="actions"><a class="btn sm purple" href="${link("pages/issues/report.html")}?asset=${encodeURIComponent(a.tag)}">Report an issue</a>
        ${user.role === "assistant" ? (a.lifecycle === null
          ? html`<button class="btn sm" data-action="maintenance" data-tag="${a.tag}">Send to maintenance</button>`
          : ["In maintenance", "Not working"].includes(a.lifecycle) ? html`<button class="btn sm" data-action="release" data-tag="${a.tag}">Release to service</button>` : "") : ""}</div></div>`;

    main.innerHTML = html`
      <a href="${link("pages/labs/rooms.html")}">← Lab rooms</a>
      <div class="head"><div><h1>Room ${room.id}</h1><p class="muted">${room.name}. Select a workstation to view its PC and monitor.</p></div>
        <div class="actions">${user.role === "teacher" && room.active ? html`<a class="btn primary" href="${link("pages/reservations/new.html")}?room=${room.id}">Reserve this room</a>` : ""}<span class="badge">${room.active ? room.type : "Inactive"}</span></div></div>
      <section class="stats">
        ${Parts.stat("Total computers", room.total, "In this room")}
        ${Parts.stat("Usable computers", room.total ? Math.round((room.usable / room.total) * 100) + "%" : "0%", `${room.usable} of ${room.total}`)}
        ${Parts.stat("Primary operating system", room.os, "")}
        ${Parts.stat("Best suited for", room.bestFor, "")}
      </section>
      <section class="cols">
        <div class="card"><h2>Computer layout</h2>${Parts.seatMap(pcs, selected)}</div>
        <div class="stack">
          ${pc ? html`<div class="row"><h2>Workstation ${pc.seat}</h2><a class="btn sm purple" href="${link("pages/labs/computer-details.html")}?asset=${encodeURIComponent(pc.tag)}">View full details →</a></div>
            ${deviceCard(pc, "PC / SYSTEM UNIT")}${monitor ? deviceCard(monitor, "MONITOR") : ""}` : ""}
          <div class="card"><h3>Upcoming exam reservations</h3>${booked.length ? booked.map((r) => html`<div class="small"><b>${r.date}, ${r.start}–${r.end}</b><br>${r.course}</div>`) : html`<span class="muted small">None confirmed.</span>`}</div>
          <div class="card"><h3>Lab assistant</h3><span>Md. Sallu Bhai<br><span class="muted">+880 1700-000000</span></span></div>
        </div>
      </section>`;
    actions(main, {
      seat: ({ tag }) => { selected = tag; return draw(); },
      maintenance: ({ tag }) => Parts.assetModal(tag, "maintenance", "Send to maintenance", draw),
      release: ({ tag }) => Parts.assetModal(tag, "release", "Release to service", draw),
    });
  }
  await draw();
});
