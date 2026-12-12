Layout.page(async (main, user) => {
  const FILTERS = ["All", "Awaiting verification", "In progress", "Resolved", "Closed", "Reopened", "Not accepted", "Withdrawn"];
  let filter = "All";
  async function draw() {
    const issues = await API.getIssues();
    const shown = issues.filter((i) => filter === "All" || i.status === filter);
    main.innerHTML = html`<div class="head"><div><h1>${["assistant", "admin"].includes(user.role) ? "Reported issues" : "My issues"}</h1>
      <p class="muted">${["assistant", "admin"].includes(user.role) ? "Verify each report, then fix and close it." : "Follow what happens to your reports."}</p></div>
      <a class="btn primary" href="${UI.link("pages/issues/identify-pc.html")}">+ Report an issue</a></div>
      <div class="actions">${FILTERS.map((f) => html`<button class="btn sm ${f === filter ? "purple" : ""}" data-action="filter" data-value="${f}">${f} (${issues.filter((i) => f === "All" || i.status === f).length})</button>`)}</div>
      <section class="card">${shown.length ? shown.map((i) => Parts.issueCard(i, user)) : UI.empty("No issues here.")}</section>`;
    UI.actions(main, { ...Parts.issueHandlers(draw), filter: ({ value }) => { filter = value; return draw(); } });
  }
  await draw();
});
