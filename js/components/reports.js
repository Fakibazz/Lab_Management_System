// CSV downloads.
(function () {
  // A leading apostrophe stops spreadsheet programs from running user text as a formula.
  const cell = (v) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const download = (name, rows) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
    a.download = name;
    a.click();
  };
  window.Reports = {
    inventory: (assets) => download("inventory.csv", [["Asset tag", "Type", "Room", "Workstation", "Status", "Open issues"], ...assets.map((a) => [a.tag, a.type, a.room, a.seat, a.status, a.openIssues.map((i) => i.title).join("; ")])]),
    issues: (list) => download("issues.csv", [["Reference", "Date", "Room", "Asset", "Category", "Severity", "Title", "Status"], ...list.map((i) => [i.id, i.createdAt.slice(0, 10), i.room, i.tag, i.category, i.severity, i.title, i.status])]),
  };
})();
