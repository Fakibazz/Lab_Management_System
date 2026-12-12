Layout.page(async (main, user) => {
  const { badge, when, link, empty, actions, toast } = UI;
  const { stat, issueSummary } = Parts;
  let mapRoom = "830", scope = "", period = "month";
  const go = (p) => link("pages/" + p + ".html");
  const CODE = { Working: ["ok", "W"], Reported: ["warn", "R"], "In process": ["info", "IP"], "In maintenance": ["mnt", "M"], "Not working": ["bad", "NW"], "In transit": ["info", "T"] };

  async function assistant() {
    const [assets, issues, res, mov, history, rooms] = await Promise.all([API.getAssets({ type: "PC" }), API.getIssues(), API.getReservations(), API.getMovements(), API.getHistory(), API.getRooms()]);
    const live = assets.filter((a) => a.lifecycle !== "Disposed");
    const pcs = live.filter((a) => !scope || a.room === scope);
    const usable = pcs.filter((a) => ["Working", "Reported"].includes(a.status));
    const open = issues.filter((i) => ["Awaiting verification", "In progress"].includes(i.status) && (!scope || i.room === scope));
    const critical = open.filter((i) => i.severity === "High").length;
    const soon = new Date(Date.now() + 90 * 864e5).toLocaleDateString("en-CA");
    const expiring = pcs.filter((a) => a.info.warranty && a.info.warranty <= soon).length;
    const below = pcs.filter((a) => parseInt(a.info.ram, 10) < 16).length;
    const withPcs = rooms.filter((r) => r.total);
    const map = live.filter((a) => a.room === mapRoom).sort((a, b) => a.seat - b.seat);
    const rows = [];
    for (let i = 0; i < map.length; i += 8) rows.push(map.slice(i, i + 8));
    const attention = [
      ["bad", `${critical} critical issue${critical === 1 ? "" : "s"}`, `${open.length} open in total`, "Review issues  →", "issues/list"],
      ["info", `${mov.filter((m) => ["Pending approval", "In transit"].includes(m.status)).length} transfers to review`, "Equipment awaiting approval or arrival", "View transfers  →", "movements/index"],
      ["info", `${res.filter((r) => r.status === "Pending").length} exam reservations`, "Waiting for your confirmation", "Review reservations  →", "reservations/index"],
      ["warn", `${expiring} warranties expiring`, "Within the next 90 days", "Review assets  →", "devices/index"],
    ];
    const waitingOnMe = critical + mov.filter((m) => ["Pending approval", "In transit"].includes(m.status)).length + res.filter((r) => r.status === "Pending").length;
    const month = new Date().toISOString().slice(0, 7);
    const recent = history.filter((h) => period === "all" || h.at.startsWith(month));
    const tone = { bad: "t-red", info: "t-blue", warn: "t-amber" };

    main.innerHTML = html`
      <div class="head"><div style="flex:1"><h1>Laboratory overview</h1><p class="sub">A clear view of your equipment, issues, and what needs attention.</p></div>
        <button class="btn" data-action="export">↓  Export report</button><a class="btn primary" href="${go("devices/add")}">＋  Register asset</a></div>
      <div class="row filters"><select id="scope" aria-label="Laboratory"><option value="">All assigned labs</option>${withPcs.map((r) => html`<option value="${r.id}" ${r.id === scope ? html`selected` : ""}>Room ${r.id}</option>`)}</select>
        <select id="period" aria-label="Activity period"><option value="month">This month</option><option value="all" ${period === "all" ? html`selected` : ""}>All time</option></select>
        <span class="small muted">↻  Updated ${when(new Date().toISOString())}</span></div>
      <section class="stats">
        ${stat("Total machines", pcs.length, scope ? "In room " + scope : `Across ${withPcs.length} laboratories`)}
        ${stat("Currently usable", pcs.length ? Math.round((usable.length / pcs.length) * 1000) / 10 + "%" : "0%", `${usable.length} machines · includes ${usable.filter((a) => a.status === "Reported").length} reported`, "green")}
        ${stat("Open issues", open.length, `${critical} critical issues need attention`, "red")}
        ${stat("Below baseline", below, "Review upgrade recommendations", "amber")}
      </section>
      <section class="cols">
        <div class="card"><div class="row"><h2>Live seat map</h2><select id="mapRoom" aria-label="Seat map room" style="width:auto;font-weight:600">${withPcs.map((r) => html`<option value="${r.id}" ${r.id === mapRoom ? html`selected` : ""}>${r.name} · Room ${r.id}</option>`)}</select></div>
          <div class="legend"><span class="badge ok">Working</span><span class="badge warn">Reported</span><span class="badge info">In process</span><span class="badge mnt">Maintenance</span><span class="badge bad">Not working</span></div>
          <div class="seatrows">${rows.map((row, i) => html`<span>${String.fromCharCode(65 + i)}</span>${row.map((p) => html`<button class="chip ${CODE[p.status][0]}" data-action="seat" data-tag="${p.tag}" aria-label="Seat ${p.seat}, ${p.status}">${String(p.seat).padStart(2, "0")}<small>${CODE[p.status][1]}</small></button>`)}${Array.from({ length: 8 - row.length }, () => html`<i></i>`)}`)}</div>
          <div class="row small"><span class="muted">Front of room · Instructor desk</span><a class="link" href="${go("labs/room-details")}?room=${mapRoom}">${map.filter((a) => ["Working", "Reported"].includes(a.status)).length} / ${map.length} usable  →</a></div></div>
        <div class="card"><div class="row"><h2>Needs your attention</h2>${waitingOnMe ? html`<span class="badge info">${waitingOnMe} new</span>` : ""}</div>${attention.map(([c, title, sub, cta, path]) => html`<a class="item attention ${c}" href="${go(path)}"><b style="color:var(--text)">${title}</b><span>${sub}</span><em class="${tone[c]}">${cta}</em></a>`)}</div>
      </section>
      <section class="half">
        <div class="card"><div class="row"><h2>Your laboratories</h2><a class="link" href="${go("labs/rooms")}">View all  →</a></div>${withPcs.map((r) => { const pct = Math.round((r.usable / r.total) * 100); return html`<a class="labrow" href="${go("labs/room-details")}?room=${r.id}"><div><b>${r.id}</b>${r.name}</div><span>${r.usable} / ${r.total} usable</span><div class="bar"><i style="width:${pct}%"></i></div><strong>${pct}%</strong></a>`; })}</div>
        <div class="card"><h2>Recent activity</h2>${recent.length ? recent.slice(0, 6).map((h) => html`<div><h3 style="font-weight:500;font-size:12px">${h.action}</h3><div class="small muted">${h.by} · ${h.tag.replace("IICT-", "")} · ${when(h.at)}</div></div>`) : empty("Nothing yet.")}</div>
      </section>`;
    main.querySelector("#mapRoom").onchange = (e) => { mapRoom = e.target.value; assistant(); };
    main.querySelector("#period").onchange = (e) => { period = e.target.value; assistant(); };
    main.querySelector("#scope").onchange = (e) => { scope = e.target.value; if (scope) mapRoom = scope; assistant(); };
    actions(main, {
      seat: ({ tag }) => { location.href = Parts.assetUrl(tag); },
      export: () => { Reports.inventory(pcs); toast("Report downloaded."); },
    });
  }

  async function member() {
    const teacher = user.role === "teacher";
    const [issues, recs, mov, res] = await Promise.all([API.getIssues(), API.getRecommendations(), teacher ? API.getMovements() : [], teacher ? API.getReservations() : []]);
    const count = (s) => issues.filter((i) => i.status === s).length;
    const waiting = count("Awaiting verification"), doing = count("In progress"), done = count("Resolved"), open = waiting + doing;
    const mine = recs.filter((r) => r.by === user.id);
    const endorsed = mine.filter((r) => r.status === "Endorsed").length;
    const supporters = mine.reduce((n, r) => n + r.supporters.length, 0);
    const pending = mov.filter((m) => m.status === "Pending approval").length;
    const myRes = res.filter((r) => r.teacher === user.id);
    const hour = new Date().getHours();
    const share = (n) => (issues.length ? (n / issues.length) * 100 : 0);
    const dot = (color, label, n) => html`<div class="dotrow"><i style="background:${color}"></i><span>${label}</span><b>${n}</b></div>`;
    const issueList = issues.length ? issues.slice(0, 2).map(issueSummary) : empty("You have not reported any issue.");

    const middle = teacher ? html`<section class="half">
        <div class="card"><div class="row"><h2>Issues</h2><a class="link" href="${go("issues/list")}">View all  →</a></div>${issueList}<p class="small muted">${open} open issues · ${doing} accepted · ${done} resolved</p></div>
        <div class="card"><div class="row"><h2>Movement requests</h2><a class="link" href="${go("movements/index")}">View all  →</a></div>
          ${mov.length ? mov.slice(0, 2).map((m) => html`<a class="item" href="${go("movements/index")}"><div class="issue-top"><b>${m.id}</b><span>Submitted ${when(m.createdAt)}</span></div><h3>${m.component || "PC"} relocation · ${m.tags.length} asset${m.tags.length > 1 ? "s" : ""}</h3><div class="where"><span>Room ${m.from} → Room ${m.to}</span>${badge(m.status)}</div></a>`) : empty("No movement requests yet.")}
          <p class="small muted">${pending} pending approval · ${mov.filter((m) => m.status === "In transit").length} in transit · ${mov.filter((m) => m.status === "Completed").length} completed</p></div></section>`
      : html`<section class="cols">
        <div class="card spread"><div class="row"><h2>My issue updates</h2><a class="link" href="${go("issues/list")}">View all  →</a></div>${issueList}<p class="small muted">Your lab assistant verifies each report before work begins.</p></div>
        <aside class="card"><h2>Issue status breakdown</h2><p class="muted" style="font-size:12px">Where your ${issues.length} reports stand right now.</p>
          <div class="track-bar" aria-hidden="true"><i style="width:${share(doing)}%;background:var(--blue)"></i><i style="width:${share(done)}%;background:var(--green)"></i></div>
          ${dot("#9a6700", "Awaiting verification", waiting)}${dot("#2563eb", "Accepted · In progress", doing)}${dot("#147d62", "Resolved", done)}${dot("#65758d", "Not accepted", count("Not accepted"))}
          <div class="note"><b>What happens next?</b>Your lab assistant verifies each report before accepting it for repair.</div></aside></section>`;

    main.innerHTML = html`
      <div class="head"><div style="flex:1"><h1>Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${user.name.split(" ")[0]}</h1>
        <p class="sub">${teacher ? "Your issues, recommendations, and asset movements at a glance." : "Report a problem and keep track of the issues you report."}</p></div>
        ${teacher ? html`<a class="btn" href="${go("reservations/new")}">Reserve a room</a>` : ""}<a class="btn primary" href="${go("issues/identify-pc")}">＋  Report an issue</a></div>
      <section class="card banner"><div><h2>${teacher ? "Need to check an asset?" : "At a machine? Start with its label."}</h2><p>${teacher ? "Scan its QR label or enter the asset tag to view its details." : "Scan the QR label or enter the permanent asset tag."}</p></div>
        <form id="lookup"><input name="tag" placeholder="Enter asset tag…" aria-label="Asset tag (press Enter to look it up)" required><a class="btn primary" href="${link("scan.html")}">Scan QR label</a></form></section>
      <section class="stats">
        ${teacher ? html`${stat("Issues reported", issues.length, `${open} open · ${waiting} awaiting verification`, "blue")}
          ${stat("Recommendations", mine.length, `${endorsed} endorsed · ${supporters} supporters`, "amber")}
          ${stat("Movement requests", mov.length, `${pending} pending`, "blue")}
          ${stat("Awaiting review", waiting + pending, `${waiting} issues + ${pending} movements`, "green")}`
        : html`${stat("Issues created", issues.length, "All reports submitted by you", "blue")}
          ${stat("Accepted issues", doing, `${waiting} reports awaiting verification`, "amber")}
          ${stat("Open issues", open, done ? `${done} resolved` : "No issues resolved yet", "blue")}
          ${stat("Recommendations created", mine.length, `${endorsed} endorsed · ${supporters} supporters`, "green")}`}
      </section>
      ${middle}
      <section class="card"><div class="row"><h2>${teacher ? "Recommendations" : "My recommendations"}</h2><a class="btn" href="${go("recommendations/new")}">＋  Suggest an upgrade</a></div>
        ${mine.length ? mine.slice(0, 2).map((r) => html`<div class="item" style="flex-direction:row;align-items:center;gap:16px;flex-wrap:wrap"><div style="flex:1"><h3 style="font-weight:500">${r.title || r.part + ": " + r.proposed}</h3><span class="small muted">Your recommendation · Submitted ${when(r.createdAt)} · ${r.supporters.length} supporters</span></div>${badge(r.status)}<a class="link" href="${go("recommendations/index")}">View recommendation  →</a></div>`) : empty("No recommendations yet.")}
        <div class="actions small"><span class="muted">${mine.length} recommendation created</span><span class="t-green">${endorsed} endorsed</span><span class="t-blue">${supporters} supporters</span></div></section>
      ${teacher ? html`<section class="card"><div class="row"><h2>Exam reservations</h2><a class="link" href="${go("reservations/index")}">View all  →</a></div>${myRes.length ? myRes.slice(0, 3).map((r) => html`<div class="item"><div class="row"><h3>Room ${r.room} · ${r.course}</h3>${badge(r.status)}</div><span class="small muted">${r.date}, ${r.start}–${r.end}</span></div>`) : empty("No reservations yet.")}</section>` : ""}`;
    UI.onSubmit(main.querySelector("#lookup"), async (data) => { location.href = Parts.assetUrl((await API.getAsset(data.get("tag"))).tag); });
  }
  await (user.role === "assistant" ? assistant() : member());
});
