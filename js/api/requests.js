(function () {
  const stamp = () => new Date().toISOString();
  const today = () => new Date().toLocaleDateString("en-CA");
  const overlap = (a, b) => a.room === b.room && a.date === b.date && a.start < b.end && b.start < a.end;

  // ---- Room reservations for lab exams ----
  API.getReservations = endpoint("GET", () => "/reservations", (db) => db.reservations);
  API.createReservation = endpoint("POST", () => "/reservations", (db, user, d) => {
    only(user, "teacher");
    const room = db.rooms.find((r) => r.id === d.room);
    must(room && room.active, "Choose an active room.");
    must(d.course && d.date && d.start && d.end, "Fill in all required fields.");
    must(d.date >= today(), "Choose today or a later date.");
    must(d.start < d.end, "End time must be after start time.");
    must(Number(d.needed) > 0, "Enter how many PCs you need.");
    must(!db.reservations.some((r) => r.status === "Confirmed" && overlap(r, d)), "This room is already reserved at that time.");
    db.reservations.unshift({ ...d, needed: Number(d.needed), id: nextId(db.reservations, "RES-", 4), teacher: user.id, teacherName: user.name, status: "Pending", reason: "" });
  });
  API.reservationAction = endpoint("POST", (id) => `/reservations/${id}/actions`, (db, user, id, { action, reason }) => {
    const r = db.reservations.find((x) => x.id === id);
    must(r, "Reservation not found.");
    if (action === "cancel") {
      must(user.id === r.teacher && ["Pending", "Confirmed"].includes(r.status), "You cannot cancel this reservation.");
      r.status = "Cancelled";
      return;
    }
    only(user, "assistant");
    must(r.status === "Pending", "This request has already been answered.");
    if (action === "confirm") {
      must(!db.reservations.some((x) => x.status === "Confirmed" && overlap(x, r)), "Another confirmed reservation overlaps this time.");
      r.status = "Confirmed";
    } else {
      must(reason && reason.trim(), "Give a reason.");
      r.status = "Rejected";
      r.reason = reason.trim();
    }
  });

  // ---- Moving devices between rooms ----
  API.getMovements = endpoint("GET", () => "/movements", (db, user) => db.movements.filter((m) => user.role === "assistant" || m.by === user.id));
  API.createMovement = endpoint("POST", () => "/movements", (db, user, d) => {
    only(user, "teacher", "assistant");
    must(d.tags && d.tags.length, "Select at least one device.");
    must(d.from !== d.to, "Choose two different rooms.");
    must(d.reason && d.date, "Add a reason and a date.");
    d.tags.forEach((tag) => {
      const a = assetHelpers.find(db, tag);
      must(a.room === d.from && assetHelpers.statusOf(db, a) === "Working", tag + " is not available to move.");
      must(!db.movements.some((m) => ["Pending approval", "In transit"].includes(m.status) && m.tags.includes(tag)), tag + " is already in another request.");
    });
    db.movements.unshift({ ...d, id: nextId(db.movements, `MR-${new Date().getFullYear()}-`, 4), by: user.id, byName: user.name, status: "Pending approval", note: "", createdAt: stamp() });
  });
  API.movementAction = endpoint("POST", (id) => `/movements/${id}/actions`, (db, user, id, { action, note }) => {
    only(user, "assistant");
    const m = db.movements.find((x) => x.id === id);
    must(m, "Request not found.");
    const devices = m.tags.map((t) => assetHelpers.find(db, t));
    if (action === "accept" || action === "decline") {
      must(m.status === "Pending approval", "This request has already been answered.");
      if (action === "decline") { must(note && note.trim(), "Give a reason."); m.status = "Declined"; m.note = note.trim(); return; }
      must(devices.every((a) => assetHelpers.statusOf(db, a) === "Working"), "A selected device is no longer working.");
      m.status = "In transit";
      devices.forEach((a) => (a.lifecycle = "In transit"));
    } else {
      must(m.status === "In transit", "This equipment is not in transit.");
      m.status = "Completed";
      // A PC takes the monitor at its workstation with it.
      devices.forEach((a) => {
        const monitor = a.type === "PC" && db.assets.find((x) => x.type === "Monitor" && x.room === a.room && x.seat === a.seat && x.lifecycle !== "Disposed");
        const seat = assetHelpers.freeSeat(db, m.to, a.type);
        a.lifecycle = null;
        a.room = m.to;
        a.seat = seat;
        if (monitor) Object.assign(monitor, { room: m.to, seat });
        assetHelpers.record(db, a.tag, user, "Moved to room " + m.to, m.id);
      });
    }
  });

  // ---- Upgrade recommendations ----
  API.getRecommendations = endpoint("GET", () => "/recommendations", (db) => db.recommendations);
  API.createRecommendation = endpoint("POST", () => "/recommendations", (db, user, d) => {
    only(user, "student", "teacher", "assistant");
    const a = assetHelpers.find(db, d.tag);
    must(d.part && d.proposed && d.reason, "Choose the part, name the new component and give a reason.");
    db.recommendations.unshift({ ...d, files: (d.files || []).map((f) => f.name || f), tag: a.tag, room: a.room, id: nextId(db.recommendations, "REC-", 4), by: user.id, byName: user.name, status: "Submitted", response: "", supporters: [], createdAt: stamp() });
  });
  API.supportRecommendation = endpoint("POST", (id) => `/recommendations/${id}/support`, (db, user, id) => {
    const r = db.recommendations.find((x) => x.id === id);
    must(r && r.by !== user.id, "You cannot support your own recommendation.");
    if (!r.supporters.includes(user.id)) r.supporters.push(user.id);
  });
  API.reviewRecommendation = endpoint("POST", (id) => `/recommendations/${id}/review`, (db, user, id, { status, response }) => {
    only(user, "assistant");
    const r = db.recommendations.find((x) => x.id === id);
    must(r && ["Endorsed", "Declined"].includes(status), "Recommendation not found.");
    must(response && response.trim(), "Write a reason.");
    Object.assign(r, { status, response: response.trim() });
  });
})();
