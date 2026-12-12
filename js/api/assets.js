(function () {
  // Status is worked out from the device state first, then from its open issues.
  const statusOf = (db, a) => {
    if (a.lifecycle) return a.lifecycle;
    const open = db.issues.filter((i) => i.tag === a.tag);
    if (open.some((i) => i.status === "In progress")) return "In process";
    if (open.some((i) => i.status === "Awaiting verification")) return "Reported";
    return "Working";
  };
  const view = (db, a) => ({
    ...a, status: statusOf(db, a),
    openIssues: db.issues.filter((i) => i.tag === a.tag && ["Awaiting verification", "In progress"].includes(i.status)),
  });
  const find = (db, tag) => {
    const a = db.assets.find((x) => x.tag.toLowerCase() === String(tag).trim().toLowerCase());
    must(a, "No device found with this tag.");
    return a;
  };
  const record = (db, tag, user, action, note) =>
    db.history.unshift({ tag, at: new Date().toISOString(), by: user.name, action, note: note || "" });
  const freeSeat = (db, roomId, type) => {
    const used = new Set(db.assets.filter((a) => a.room === roomId && a.type === type && a.lifecycle !== "Disposed").map((a) => a.seat));
    let seat = 1;
    while (used.has(seat)) seat++;
    return seat;
  };
  window.assetHelpers = { statusOf, find, record, freeSeat };

  API.getRooms = endpoint("GET", () => "/rooms", (db) => db.rooms.map((r) => {
    const pcs = db.assets.filter((a) => a.room === r.id && a.type === "PC" && a.lifecycle !== "Disposed").map((a) => statusOf(db, a));
    return { ...r, total: pcs.length, usable: pcs.filter((s) => s === "Working" || s === "Reported").length };
  }));
  API.getAssets = endpoint("GET", (f = {}) => "/assets?" + new URLSearchParams(f), (db, _, f = {}) =>
    db.assets.filter((a) => (!f.room || a.room === f.room) && (!f.type || a.type === f.type)).map((a) => view(db, a)));
  API.getAsset = endpoint("GET", (tag) => "/assets/" + encodeURIComponent(tag), (db, _, tag) => view(db, find(db, tag)));
  // What a scanned QR label shows to someone who is not signed in.
  API.getPublicAsset = endpoint("GET", (tag) => "/public/assets/" + encodeURIComponent(tag), (db, _, tag) => view(db, find(db, tag)));
  API.getHistory = endpoint("GET", (tag) => "/history" + (tag ? "?tag=" + encodeURIComponent(tag) : ""), (db, _, tag) =>
    db.history.filter((h) => !tag || h.tag === tag));

  API.addAsset = endpoint("POST", () => "/assets", (db, user, data) => {
    only(user, "assistant");
    const tag = data.tag.trim();
    must(tag, "Enter an asset tag.");
    must(!db.assets.some((a) => a.tag.toLowerCase() === tag.toLowerCase()), "This asset tag already exists. Tags are never reused.");
    const room = db.rooms.find((r) => r.id === data.room);
    must(room && room.active, "Choose an active room.");
    db.assets.push({
      tag, type: data.type, room: data.room, seat: freeSeat(db, data.room, data.type), lifecycle: null, info: data.info || {},
      ...(data.type === "PC" ? { connections: {}, software: [] } : {}),
    });
    record(db, tag, user, "Registered", "Added to room " + data.room);
    return { tag };
  });

  const ACTIONS = {
    maintenance: ["In maintenance", "Sent to maintenance"],
    release: [null, "Released back to service"],
    notWorking: ["Not working", "Marked not working"],
    dispose: ["Disposed", "Removed from service"],
  };
  API.assetAction = endpoint("POST", (tag) => `/assets/${encodeURIComponent(tag)}/actions`, (db, user, tag, { action, note }) => {
    only(user, "assistant");
    const a = find(db, tag);
    must(ACTIONS[action], "Unknown action.");
    must(note && note.trim(), "Write a short note.");
    must(a.lifecycle !== "Disposed", "This device has already been removed.");
    must(a.lifecycle !== "In transit", "This device is being moved. Confirm its arrival first.");
    a.lifecycle = ACTIONS[action][0];
    record(db, a.tag, user, ACTIONS[action][1], note.trim());
  });

  API.updateAsset = endpoint("PATCH", (tag) => "/assets/" + encodeURIComponent(tag), (db, user, tag, { section, info, connections, software }) => {
    only(user, "assistant");
    const a = find(db, tag);
    if (info) a.info = { ...a.info, ...info };
    if (connections) a.connections = { ...a.connections, ...connections };
    if (software) a.software = [...(a.software || []), software];
    record(db, a.tag, user, "Updated " + section, "");
  });
})();
