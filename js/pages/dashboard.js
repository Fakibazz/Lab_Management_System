Layout.page(async (main, user) => {
  const { badge, when, link, empty, actions, toast, param } = UI;
  const { stat, issueCard, issueHandlers, seatMap } = Parts;
  const rooms = await API.getRooms();
  let mapRoom = "830";

  async function draw() {
    const [issues, recs] = await Promise.all([API.getIssues(), API.getRecommendations()]);
    const open = issues.filter((i) => ["Awaiting verification", "In progress", "Reopened"].includes(i.status));
    const waiting = issues.filter((i) => i.status === "Awaiting verification");

    if (user.role === "assistant") {
      const [assets, res, mov, history, freshRooms] = await Promise.all([API.getAssets({ type: "PC" }), API.getReservations(), API.getMovements(), API.getHistory(), API.getRooms()]);
      const live = assets.filter((a) => a.lifecycle !== "Disposed");
      const usable = live.filter((a) => ["Working", "Reported"].includes(a.status)).length;
      const attention = [
        [waiting.length, "issues to verify", "pages/issues/list.html", "warn"],
        [res.filter((r) => r.status === "Pending").length, "exam reservations to confirm", "pages/reservations/index.html", "info"],
        [mov.filter((m) => ["Pending approval", "Approved", "In transit"].includes(m.status)).length, "equipment movements open", "pages/movements/index.html", "info"],
        [live.filter((a) => ["In maintenance", "Not working"].includes(a.status)).length, "PCs in maintenance or not working", "pages/devices/maintenance.html", "bad"],
      ];
      main.innerHTML = html`
        <div class="head"><div><h1>Laboratory overview</h1><p class="muted">Your equipment, issues and what needs attention.</p></div>
          <div class="actions"><button class="btn" data-action="export">Export report</button><a class="btn primary" href="${link("pages/devices/add.html")}">+ Register device</a></div></div>
        <section class="stats">
          ${stat("Total computers", live.length, `Across ${freshRooms.filter((r) => r.total).length} rooms`)}
          ${stat("Currently usable", live.length ? Math.round((usable / live.length) * 1000) / 10 + "%" : "0%", `${usable} computers, includes reported ones`)}
          ${stat("Open issues", open.length, `${open.filter((i) => i.severity === "High").length} high severity`)}
          ${stat("Not usable", live.length - usable, "Being fixed, moved or dead")}
        </section>
        <section class="cols">
          <div class="card"><div class="head"><h2>Live seat map</h2>
              <select id="mapRoom" aria-label="Room" style="width:auto">${freshRooms.filter((r) => r.total).map((r) => html`<option value="${r.id}" ${r.id === mapRoom ? html`selected` : ""}>Room ${r.id}</option>`)}</select></div>
            ${seatMap(live.filter((a) => a.room === mapRoom))}</div>
          <div class="card"><h2>Needs your attention</h2>${attention.map(([n, label, path, tone]) => html`<a class="item ${tone}" href="${link(path)}"><b>${n} ${label}</b><span>Open →</span></a>`)}</div>
        </section>
        <section class="half">
          <div class="card"><h2>Your laboratories</h2>${freshRooms.filter((r) => r.total).map((r) => html`<a href="${link("pages/labs/room-details.html")}?room=${r.id}"><div class="row"><b>Room ${r.id} · ${r.name}</b><span class="muted">${r.usable} / ${r.total} usable</span></div><div class="bar"><i style="width:${Math.round((r.usable / r.total) * 100)}%"></i></div></a>`)}</div>
          <div class="card"><h2>Recent activity</h2>${history.length ? history.slice(0, 8).map((h) => html`<div><b>${h.action}</b><div class="small muted">${h.by} · ${h.tag} · ${when(h.at)}</div></div>`) : empty("Nothing yet.")}</div>
        </section>`;
      main.querySelector("#mapRoom").onchange = (e) => { mapRoom = e.target.value; draw(); };
      actions(main, {
        seat: ({ tag }) => { location.href = link("pages/labs/computer-details.html") + "?asset=" + encodeURIComponent(tag); },
        export: () => {
          const rows = [["Asset tag", "Room", "Workstation", "Status", "Open issues"], ...live.map((a) => [a.tag, a.room, a.seat, a.status, a.openIssues.map((i) => i.title).join("; ")])];
          // A leading apostrophe stops spreadsheet programs from running user text as a formula.
          const cell = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
          const a = document.createElement("a");
          a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
          a.download = "lab-report.csv";
          a.click();
          toast("Report downloaded.");
        },
      });
      return;
    }

    const mine = recs.filter((r) => r.by === user.id);
    const teacher = user.role === "teacher";
    const [mov, res] = teacher ? await Promise.all([API.getMovements(), API.getReservations()]) : [[], []];
    const myRes = res.filter((r) => r.teacher === user.id);
    const hour = new Date().getHours();
    main.innerHTML = html`
      <div class="head"><div><h1>Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${user.name.split(" ")[0]}</h1>
        <p class="muted">${teacher ? "Your reservations, issues and requests at a glance." : "Report a problem and keep track of the issues you report."}</p></div>
        <div class="actions">${teacher ? html`<a class="btn" href="${link("pages/reservations/new.html")}">Reserve a room</a>` : ""}<a class="btn primary" href="${link("pages/issues/identify-pc.html")}">+ Report an issue</a></div></div>
      <section class="card banner"><div class="head"><div><h2>At a machine? Start with its label.</h2><p class="muted">Enter the permanent asset tag or scan the QR label.</p></div>
        <form class="actions" id="lookup"><input name="tag" placeholder="Enter asset tag…" aria-label="Asset tag" required style="width:220px"><button class="btn">Find</button><a class="btn primary" href="${link("scan.html")}">Scan QR label</a></form></div></section>
      <section class="stats">
        ${stat("Issues reported", issues.length, `${waiting.length} awaiting verification`)}
        ${teacher ? stat("Room reservations", myRes.length, `${myRes.filter((r) => r.status === "Confirmed").length} confirmed`) : stat("Accepted issues", issues.filter((i) => i.status === "In progress").length, "Being worked on")}
        ${teacher ? stat("Movement requests", mov.length, `${mov.filter((m) => ["Pending approval", "Approved"].includes(m.status)).length} awaiting action`) : stat("Open issues", open.length, `${issues.filter((i) => i.status === "Resolved").length} resolved`)}
        ${stat("Recommendations", mine.length, `${mine.filter((r) => r.status === "Endorsed").length} endorsed`)}
      </section>
      <section class="cols">
        <div class="card"><div class="head"><h2>My issue updates</h2><a href="${link("pages/issues/list.html")}">View all →</a></div>
          ${issues.length ? issues.slice(0, 3).map((i) => issueCard(i, user)) : empty("You have not reported any issue.")}</div>
        <div class="stack">
          ${teacher ? html`<div class="card"><h2>My reservations</h2>${myRes.length ? myRes.slice(0, 4).map((r) => html`<div class="item"><div class="row"><b>Room ${r.room}</b>${badge(r.status)}</div><span class="small muted">${r.course} · ${r.date}, ${r.start}–${r.end}</span></div>`) : empty("No reservations yet.")}</div>` : ""}
          <div class="card"><h2>Lab rooms now</h2>${rooms.filter((r) => r.total).slice(0, 6).map((r) => html`<a class="row" href="${link("pages/labs/room-details.html")}?room=${r.id}"><b>Room ${r.id}</b><span class="muted">${r.usable} / ${r.total} usable</span></a>`)}<a href="${link("pages/labs/rooms.html")}">All lab rooms →</a></div>
        </div>
      </section>`;
    UI.onSubmit(main.querySelector("#lookup"), async (data) => {
      const asset = await API.getAsset(data.get("tag"));
      location.href = link("pages/labs/computer-details.html") + "?asset=" + encodeURIComponent(asset.tag);
    });
    actions(main, issueHandlers(draw));
  }
  await draw();
});
