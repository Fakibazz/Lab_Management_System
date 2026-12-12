Layout.page(async (main, user) => {
  const { badge, link, empty, actions, param, modal, toast } = UI;
  const id = param("room") || "830";
  const staff = user.role === "assistant";
  let selected = null;
  let wanted = Number(param("seat")) || 0;
  const pad = (n) => String(n).padStart(2, "0");

  async function draw() {
    const [rooms, assets, res, mov] = await Promise.all([API.getRooms(), API.getAssets({ room: id }), API.getReservations(), API.getMovements()]);
    const room = rooms.find((r) => r.id === id);
    if (!room) return void (main.innerHTML = html`<div class="card">${empty("Room not found.")}</div>`);
    const pcs = assets.filter((a) => a.type === "PC" && a.lifecycle !== "Disposed").sort((a, b) => a.seat - b.seat);
    if (wanted) { selected = (pcs.find((p) => p.seat === wanted) || {}).tag; wanted = 0; }
    const pc = pcs.find((p) => p.tag === selected);
    const monitor = pc && assets.find((a) => a.type === "Monitor" && a.seat === pc.seat && a.lifecycle !== "Disposed");
    const moving = new Set(mov.filter((m) => ["Pending approval", "In transit"].includes(m.status)).flatMap((m) => m.tags));
    const today = new Date().toLocaleDateString("en-CA");
    const booked = res.filter((r) => r.room === id && r.status === "Confirmed" && r.date >= today).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const flag = (p) => p.status === "In maintenance" ? "fix" : moving.has(p.tag) ? "trolley" : p.openIssues.length ? "alert" : "";
    const dim = (p) => ["Not working", "In maintenance"].includes(p.status);
    const spec = (label, value) => html`<div><span>${label}</span><b class="${value ? "" : "none"}">${value || "Not recorded"}</b></div>`;
    const statusBadge = (a) => a.type === "PC" && a.status === "Working" ? html`<span class="badge lav">Working</span>` : badge(a.status);
    const deviceCard = (a) => {
      const isPc = a.type === "PC";
      return html`<div class="card device ${isPc ? "" : "mon"}"><div class="device-head">${icon(isPc ? "tower" : "pc", 36)}<div><small>${isPc ? "PC / SYSTEM UNIT" : "MONITOR"}</small><h3>${a.tag}</h3></div>${statusBadge(a)}</div>
        <div class="specs">${isPc
          ? [spec("Processor", a.info.processor), spec("Clock speed · unit not recorded", a.info.clock), spec("Memory (RAM)", a.info.ram), spec("RAM slots used", a.info.ramSlots), spec("Storage", a.info.storage), spec("Operating system", a.info.os)]
          : [spec("Brand", a.info.brand), spec("Refresh rate", a.info.refreshRate), spec("Connection", a.info.connection)]}</div>
        ${isPc && a.info.mac && user.role !== "student" ? html`<div><div class="small muted">Recorded MAC: ${a.info.mac}</div><div class="warning">Address format needs verification.</div></div>` : ""}
        ${a.openIssues.map((i) => html`<div class="item warn"><b>${i.category}: ${i.title}</b><span class="small">${i.status}</span></div>`)}
        <div class="actions">${staff ? html`<a class="btn purple" href="${Parts.assetUrl(a.tag)}">Update details</a>` : ""}<a class="btn" style="${staff ? "" : "grid-column:1/-1"}" href="${Parts.reportUrl(a.tag)}">Report an issue</a>
          ${staff && a.lifecycle === null ? html`<button class="btn" style="grid-column:1/-1" data-action="asset" data-do="maintenance" data-title="Send to maintenance" data-tag="${a.tag}">Send to maintenance</button>` : ""}
          ${staff && ["In maintenance", "Not working"].includes(a.lifecycle) ? html`<button class="btn" style="grid-column:1/-1" data-action="asset" data-do="release" data-title="Release to service" data-tag="${a.tag}">Release to service</button>` : ""}</div></div>`;
    };
    const share = room.total ? Math.round((room.usable / room.total) * 100) : 0;
    const pct = share + "%";
    const helper = room.assistant || (CONFIG.USE_MOCK ? { name: "Md. Sallu Bhai", phone: "+880 1700-000000" } : { name: "Not assigned", phone: "" });
    const contact = html`<div class="card contact"><h2>Lab Assistant</h2><div class="person"><span class="face">${icon("user", 30)}</span><div><b>${helper.name}</b><span class="muted">${helper.phone}</span></div></div><div class="foot muted">Contact for room assistance</div></div>`;
    const summary = html`<div class="card summary"><h2>Operational summary</h2><div><span class="muted">Working computers</span><strong>${pct}</strong></div>
        <div class="meter"><i style="width:${pct}"></i></div>
        <div><b>${room.usable} of ${room.total} computers working</b><p class="small muted">Based on the recorded status of each computer.</p></div>
        <div class="foot row"><span class="muted">Remaining computers</span><b class="big">${room.total - room.usable}</b></div></div>`;
    const stat = (label, value, cls) => html`<article class="card ${cls || ""}">${label}<strong>${value}</strong></article>`;

    main.innerHTML = html`
      <div class="crumbs"><a class="back" href="${link("pages/labs/rooms.html")}" aria-label="Back to lab rooms">${icon("back", 18)}</a><span>Lab rooms  /</span><b>Room details</b></div>
      <div class="head"><div><h1>Room ${room.label || room.id}</h1><p class="sub">${pc ? "Select a workstation to view its PC and monitor." : "Lab room details"}</p></div>
        <div class="actions">${user.role === "teacher" && room.active ? html`<a class="btn purple" href="${link("pages/reservations/new.html")}?room=${room.id}">Reserve this room</a>` : ""}<span class="badge lav" style="align-self:center">${room.active ? room.type : "Inactive"}</span></div></div>
      <section class="stats roomstats ${pc ? "" : "overview"}">${stat("Total computers", room.total)}${stat("Working computers", pct, "accent")}${stat("Primary operating system", room.os)}${stat("Best suited for", room.bestFor)}</section>
      <section class="layout">
        <div class="card map"><div><h2>Computer layout</h2><p class="muted">${pcs.length} workstations · select any numbered cell</p></div>
          <div class="front">FRONT OF ROOM</div>
          ${pcs.length ? html`<div class="grid10">${pcs.map((p) => html`<button class="ws ${p.tag === selected ? "selected" : ""} ${dim(p) ? "dim" : ""}" data-action="seat" data-tag="${p.tag}" aria-label="Workstation ${p.seat}, ${p.status}">${icon("pc", 28)}${pad(p.seat)}${flag(p) ? html`<span class="flag">${icon(flag(p), 16)}</span>` : ""}</button>`)}</div>` : empty("No computers in this room yet.")}
          <div class="keys"><span class="key"><i></i>Selected</span><span class="key"><span class="flag">${icon("alert", 16)}</span>Existing issue</span><span class="key"><span class="dimmed">${icon("pc", 20)}</span>Not working</span>
            <span class="key"><span class="flag">${icon("fix", 16)}</span>In maintenance</span><span class="key"><span class="flag">${icon("trolley", 16)}</span>Movement request</span>
            <span style="flex-basis:100%">Red = selected workstation · Gray PC icon = not working</span></div></div>
        <div class="stack" style="gap:16px">
          ${pc ? html`<div><div class="row"><h2>Workstation ${pc.seat}</h2><span class="badge" style="background:var(--red-bg);color:var(--red)">Selected</span></div><p class="muted">PC and monitor are tracked separately.</p></div>
            <a class="btn purple wide" href="${Parts.assetUrl(pc.tag)}">View full details →</a>${deviceCard(pc)}${monitor ? deviceCard(monitor) : ""}` : html`${contact}${summary}`}
          <div class="card"><h3>Upcoming exam reservations</h3>${booked.length ? booked.map((r) => html`<div><b>${r.date}, ${r.start}–${r.end}</b><br>${r.course}</div>`) : html`<span class="muted">None confirmed.</span>`}</div>
          ${pc ? contact : ""}
        </div>
      </section>`;
    actions(main, {
      seat: ({ tag }) => { selected = tag === selected ? null : tag; return draw(); },
      asset: ({ tag, do: action, title }) => Parts.assetModal(tag, action, title, draw),
    });
  }
  await draw();
});
