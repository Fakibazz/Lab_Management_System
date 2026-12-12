// Sample data only. Not used when CONFIG.USE_MOCK is false.
window.seedData = function () {
  const day = (n) => { const d = new Date(Date.now() + n * 864e5); return d.toLocaleDateString("en-CA"); };
  const room = (id, name, seats, bestFor, extra = {}) =>
    ({ id, name, seats, bestFor, type: "Computer lab", os: "Windows", active: true, special: false, ...extra });
  const rooms = [
    room("130", "Computer Lab", 20, "Programming"), room("201", "Computer Lab", 30, "Web Lab"),
    room("203", "General Computing Lab", 40, "Programming"), room("229", "Networking Lab", 40, "Networking"),
    room("802", "Computer Lab", 24, "Database Lab"), room("830", "Programming Lab", 60, "DS Lab"),
    room("831", "Computer Lab", 0, "Not assigned", { active: false }),
    room("132-A", "Junior CP Lab", 30, "Competitive programming", { special: true }),
    room("132-B", "Senior CP Lab", 30, "Competitive programming", { special: true }),
    room("832", "Thesis Lab", 12, "Thesis and research", { special: true }),
  ];

  const assets = [];
  const letters = { 830: "K", 130: "A", 201: "B", 203: "C", 229: "D", 802: "E", "132-A": "F", "132-B": "G", 832: "H" };
  rooms.forEach((r) => {
    for (let seat = 1; seat <= r.seats; seat++) {
      const code = "A" + String(seat).padStart(4, "0") + "_" + letters[r.id];
      assets.push({
        tag: "IICT-PC-" + code, type: "PC", room: r.id, seat, lifecycle: null,
        info: { processor: "Intel Core i7", clock: "2533", ram: "16 GB", ramSlots: "1 of 2", storage: "256 GB", os: "Windows" },
        connections: { Monitor: "Connected", Mouse: "Connected", Keyboard: "Connected" }, software: [],
      });
      assets.push({
        tag: "IICT-MON-" + code, type: "Monitor", room: r.id, seat, lifecycle: null,
        info: { brand: "HP", refreshRate: "60 Hz", connection: "HDMI" },
      });
    }
  });
  const pc = (n) => assets.find((a) => a.tag === "IICT-PC-A" + String(n).padStart(4, "0") + "_K");
  pc(24).lifecycle = "Not working";
  pc(47).lifecycle = "In maintenance";
  Object.assign(pc(16).info, { mac: "A4477-577P-65468-6876" });

  const now = new Date().toISOString();
  const issue = (id, tag, seat, title, category, severity) => ({
    id, tag, room: "830", seat, title, category, severity, description: title + ".", status: "Awaiting verification",
    reporter: "S-2201", reporterName: "Tanvir Ahmed", createdAt: now, log: [], files: [],
  });
  const year = new Date().getFullYear();

  return {
    users: [
      { id: "S-2201", name: "Tanvir Ahmed", role: "student", email: "student@example.edu", password: "password123" },
      { id: "T-1001", name: "Demo Teacher", role: "teacher", email: "teacher@example.edu", password: "password123" },
      { id: "A-501", name: "Nadia Rahman", role: "assistant", email: "assistant@example.edu", password: "password123" },
    ],
    rooms, assets,
    issues: [
      issue(`PBLM-${year}-00002`, pc(6).tag, 6, "Monitor flickers intermittently", "Hardware", "Medium"),
      issue(`PBLM-${year}-00001`, pc(34).tag, 34, "Keyboard keys not responding", "Peripheral", "Low"),
    ],
    history: [{ tag: pc(47).tag, at: now, by: "Nadia Rahman", action: "Sent to maintenance", note: "Does not power on." }],
    reservations: [{
      id: "RES-0001", room: "203", date: day(5), start: "10:00", end: "12:00", course: "Data Structures lab exam",
      needed: 30, note: "", teacher: "T-1001", teacherName: "Demo Teacher", status: "Pending", reason: "",
    }],
    movements: [], recommendations: [],
  };
};
