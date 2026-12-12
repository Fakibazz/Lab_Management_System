Layout.page(async (main, user) => {
  const { badge, empty, modal, toast, actions } = UI;

  function parseCSV(text) {
    const rows = [];
    let row = [], value = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '"' && quoted && text[i + 1] === '"') { value += '"'; i++; }
      else if (ch === '"') quoted = !quoted;
      else if (ch === ',' && !quoted) { row.push(value.trim()); value = ""; }
      else if ((ch === '\n' || ch === '\r') && !quoted) {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(value.trim());
        if (row.some(Boolean)) rows.push(row);
        row = []; value = "";
      } else value += ch;
    }
    row.push(value.trim());
    if (row.some(Boolean)) rows.push(row);
    if (rows.length < 2) throw new Error("CSV must contain a header row and at least one data row.");
    const headers = rows.shift().map(x => x.toLowerCase().replace(/\s+/g, ""));
    const required = ["registrationid", "role", "institutionalemail"];
    if (!required.every(x => headers.includes(x))) throw new Error("CSV headers must include registrationId, role and institutionalEmail. displayName is optional.");
    return rows.map(r => Object.fromEntries(headers.map((h, i) => [h, r[i] || ""]))).map(r => ({
      registrationId: r.registrationid,
      role: r.role,
      institutionalEmail: r.institutionalemail,
      displayName: r.displayname || "",
    }));
  }

  async function draw() {
    const [overview, submissions, registrations, rooms, users] = await Promise.all([
      API.getAdminOverview(), API.getAssetSubmissions(), API.getAuthorizedRegistrations(), API.getRooms(), API.getAdminUsers(),
    ]);
    main.innerHTML = html`
      <div class="head"><div><h1>University administration</h1><p class="muted">Manage approved identities, review computer registrations and oversee laboratory operations.</p></div></div>
      <section class="stats">
        ${Parts.stat("Active users", overview.users, "Registered accounts")}
        ${Parts.stat("Laboratory rooms", overview.rooms, "University inventory")}
        ${Parts.stat("Approved assets", overview.assets, "Computers and devices")}
        ${Parts.stat("Pending PC approvals", overview.pendingAssets, "Awaiting your review")}
        ${Parts.stat("Open tickets", overview.openIssues, "Need attention")}
        ${Parts.stat("Pending movements", overview.pendingMovements, "Awaiting approval")}
      </section>
      <section class="card">
        <div class="head"><div><h2>Computer registration approvals</h2><p class="muted">Lab assistants submit equipment records. Only approved records enter the official inventory.</p></div></div>
        ${submissions.length ? submissions.map(s => html`<article class="item">
          <div class="row"><h3>${s.tag}</h3>${badge(s.status)}</div>
          <div class="small muted">${s.type} · Room ${s.room} · Workstation ${s.seat} · Submitted by ${s.submittedByName} · ${new Date(s.createdAt).toLocaleString()}</div>
          <div class="specs"><span>Serial: ${s.serial || "Not provided"}</span><span>Manufacturer: ${s.manufacturer || "Not provided"}</span><span>Model: ${s.model || "Not provided"}</span><span>Processor: ${(s.info || {}).processor || "Not provided"}</span><span>RAM: ${(s.info || {}).ram || "Not provided"}</span><span>Storage: ${(s.info || {}).storage || "Not provided"}</span></div>
          ${s.reviewNote ? html`<p class="small">Review note: ${s.reviewNote}</p>` : ""}
          ${s.status === "PENDING" ? html`<div class="actions"><button class="btn sm purple" data-action="approveAsset" data-id="${s.id}">Approve</button><button class="btn sm danger" data-action="rejectAsset" data-id="${s.id}">Reject</button></div>` : ""}
        </article>`) : empty("No computer registrations are waiting for approval.")}
      </section>
      <section class="cols">
        <div class="card">
          <h2>Authorize a university identity</h2>
          <p class="muted">Add a registration ID, its official email and its approved role. The user will create their own password and verify this email using OTP.</p>
          <form id="authForm" class="stack">
            <label class="field">Registration ID *<input name="registrationId" required placeholder="e.g. 2023831025"></label>
            <label class="field">Role *<select name="role"><option value="student">Student</option><option value="teacher">Teacher</option><option value="assistant">Lab Assistant</option></select></label>
            <label class="field">Institutional email *<input name="institutionalEmail" type="email" required placeholder="official@university.edu"></label>
            <label class="field">Display name (optional)<input name="displayName" placeholder="Name from university record"></label>
            <button class="btn purple">Add authorized registration</button>
          </form>
        </div>
        <div class="card">
          <h2>Bulk import registration IDs</h2>
          <p class="muted">Upload a CSV with these headers: <b>registrationId, role, institutionalEmail, displayName</b>. Roles: student, teacher, assistant.</p>
          <label class="field">Choose CSV file<input id="registrationCsv" type="file" accept=".csv,text/csv"></label>
          <p class="small muted">Duplicate IDs or emails are skipped and shown in the import result.</p>
          <div id="importResult"></div>
        </div>
      </section>
      <section class="cols">
        <div class="card">
          <h2>Register a laboratory room</h2>
          <form id="roomForm" class="stack">
            <label class="field">Room code *<input name="code" required placeholder="e.g. 901"></label>
            <label class="field">Room name *<input name="name" required placeholder="Computer Lab"></label>
            <label class="field">Workstation capacity *<input name="seats" type="number" min="1" required></label>
            <label class="field">Best suited for<input name="bestFor" placeholder="Programming, networking, etc."></label>
            <button class="btn purple">Add room</button>
          </form>
        </div>
        <div class="card">
          <h2>Laboratory rooms</h2>
          ${rooms.length ? html`<div class="table-wrap"><table><tr><th>Room</th><th>Capacity</th><th>PCs</th><th>Status</th><th>Action</th></tr>${rooms.map(r => html`<tr><td>${r.id} · ${r.name}</td><td>${r.seats}</td><td>${r.total}</td><td>${badge(r.active ? "Active" : "Inactive")}</td><td>${r.active ? html`<button class="btn sm danger" data-action="deactivateRoom" data-id="${r.id}">Deactivate</button>` : html`<button class="btn sm" data-action="activateRoom" data-id="${r.id}">Activate</button>`}</td></tr>`)}</table></div>` : empty("No rooms configured.")}
        </div>
      </section>
      <section class="card">
        <div class="row"><div><h2>User accounts</h2><p class="muted">Deactivate access when a student or staff member should no longer use the system. Their history is retained.</p></div><span class="badge">${users.length} accounts</span></div>
        ${users.length ? html`<div class="table-wrap"><table><tr><th>Institutional ID</th><th>Name</th><th>Role</th><th>Email</th><th>Status</th><th>Action</th></tr>${users.map(u => html`<tr><td>${u.institutionalId}</td><td>${u.name}</td><td>${u.role}</td><td>${u.email}</td><td>${badge(u.status)}</td><td>${u.role === "admin" ? "Protected admin" : u.status === "ACTIVE" ? html`<button class="btn sm danger" data-action="deactivateUser" data-id="${u.id}">Deactivate</button>` : html`<button class="btn sm" data-action="activateUser" data-id="${u.id}">Activate</button>`}</td></tr>`)}</table></div>` : empty("No user accounts have registered yet.")}
      </section>
      <section class="card">
        <div class="row"><div><h2>Authorized registration records</h2><p class="muted">These records determine who can register and which role they receive.</p></div><span class="badge">${registrations.length} records</span></div>
        ${registrations.length ? html`<div class="table-wrap"><table><tr><th>Registration ID</th><th>Role</th><th>Institutional email</th><th>Status</th><th>Action</th></tr>
          ${registrations.slice(0, 150).map(r => html`<tr><td>${r.registrationId}</td><td>${r.role}</td><td>${r.institutionalEmail}</td><td>${badge(r.status)}</td><td>${r.status === "AVAILABLE" ? html`<button class="btn sm danger" data-action="disableRegistration" data-id="${r.id}">Disable</button>` : r.status === "DISABLED" ? html`<button class="btn sm" data-action="enableRegistration" data-id="${r.id}">Enable</button>` : "Already registered"}</td></tr>`)}</table></div>` : empty("No authorized identities have been added yet.")}
      </section>`;

    UI.onSubmit(main.querySelector("#authForm"), async data => {
      await API.createAuthorizedRegistration(Object.fromEntries(data));
      toast("Authorized registration added.");
      await draw();
    });
    UI.onSubmit(main.querySelector("#roomForm"), async data => {
      await API.createRoom(Object.fromEntries(data));
      toast("Laboratory room created.");
      await draw();
    });

    main.querySelector("#registrationCsv").onchange = async event => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        const records = parseCSV(await file.text());
        const result = await API.importAuthorizedRegistrations({ records });
        await draw();
        main.querySelector("#importResult").innerHTML = html`<p class="badge ok">Imported: ${result.imported} · Failed: ${result.failed}</p>${result.errors.length ? html`<ul>${result.errors.slice(0, 15).map(e => html`<li class="small">Row ${e.row}: ${e.message}</li>`)}</ul>` : ""}`;
      } catch (err) { toast(err.message, true); }
      event.target.value = "";
    };

    actions(main, {
      approveAsset: async ({ id }) => { await API.reviewAssetSubmission(id, { decision: "APPROVE" }); toast("Computer approved and added to inventory."); await draw(); },
      rejectAsset: ({ id }) => modal("Reject computer registration", html`<label class="field">Reason<textarea name="note" required></textarea></label>`, "Reject", async ({ note }) => { await API.reviewAssetSubmission(id, { decision: "REJECT", note }); toast("Registration rejected."); await draw(); }),
      disableRegistration: async ({ id }) => { await API.setAuthorizedRegistrationStatus(id, { status: "DISABLED" }); toast("Registration disabled."); await draw(); },
      enableRegistration: async ({ id }) => { await API.setAuthorizedRegistrationStatus(id, { status: "AVAILABLE" }); toast("Registration enabled."); await draw(); },
      deactivateRoom: async ({ id }) => { await API.updateRoom(id, { active: false }); toast("Room deactivated."); await draw(); },
      activateRoom: async ({ id }) => { await API.updateRoom(id, { active: true }); toast("Room activated."); await draw(); },
      deactivateUser: async ({ id }) => { await API.setAdminUserStatus(id, { status: "INACTIVE" }); toast("User access deactivated."); await draw(); },
      activateUser: async ({ id }) => { await API.setAdminUserStatus(id, { status: "ACTIVE" }); toast("User access activated."); await draw(); },
    });
  }
  await draw();
});
