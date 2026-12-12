Layout.page(async (main) => {
  main.innerHTML = html`<div><h1>Reports</h1><p class="sub">Download current records as spreadsheet files.</p></div>
    <section class="half"><div class="card"><h2>Inventory</h2><p class="muted">Every device with its room and condition.</p><div class="actions"><button class="btn primary" data-action="inventory">↓  Download</button><a class="btn" href="${UI.link("pages/devices/index.html")}">View all devices</a></div></div>
    <div class="card"><h2>Issues</h2><p class="muted">All reported issues and where they stand.</p><div><button class="btn primary" data-action="issues">↓  Download</button></div></div></section>`;
  UI.actions(main, {
    inventory: async () => Reports.inventory(await API.getAssets()),
    issues: async () => Reports.issues(await API.getIssues()),
  });
});
