// Line and solid icons drawn to look like the ones in the Figma file.
(function () {
  const line = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    issue: '<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4M12 17.2v.1"/>',
    chart: '<path d="M4 4v16h16M9 16v-5M13 16V8M17 16v-8"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17v.1"/>',
    move: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
    tool: '<path d="M14.5 6.5a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9a4 4 0 0 1-2-2zM14.5 6.5a4 4 0 0 1 5-3l-3 3 1 2 2 1 3-3a4 4 0 0 1-3 5"/>',
    box: '<path d="M12 3 4 7v10l8 4 8-4V7zM4 7l8 4 8-4M12 11v10"/>',
    file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
    calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM19 14h1M14 19h1M18 18h2v2"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9M10 20.5a2.2 2.2 0 0 0 4 0"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>', down: '<path d="m6 9 6 6 6-6"/>', back: '<path d="M20 12H5M11 5l-7 7 7 7"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    upload: '<path d="M12 15V4M7 9l5-5 5 5M4 15v5h16v-5"/>', check: '<path d="m4 12 5 5L20 6"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  };
  const solid = {
    pc: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 17h6l1 3H8z"/>',
    tower: '<path d="M7 2h10a1.5 1.5 0 0 1 1.5 1.5v17A1.5 1.5 0 0 1 17 22H7a1.5 1.5 0 0 1-1.5-1.5v-17A1.5 1.5 0 0 1 7 2m1.5 3v1.6h7V5zm0 3.4V10h7V8.4zm3.500 8a1.4 1.4 0 1 0 .01 0"/>',
    alert: '<path d="M12 3 1.5 21h21zm-1.2 6h2.4v6h-2.4zm0 7.5h2.4V19h-2.4z"/>',
    fix: '<path d="m3 4 3-1 5 6-2 2-6-5zm11 8 7 7-2 2-7-7zm1-9a5 5 0 0 1 6 1l-3 3 1 2 3-1a5 5 0 0 1-7 4l-8 9-3-3 9-8a5 5 0 0 1 2-7"/>',
    trolley: '<path d="M2 3h4l2.5 11H19v2H7L4.5 5H2zm8 2h9v8h-9zM9 17.5a2 2 0 1 1-.01 0M17 17.500a2 2 0 1 1-.01 0"/>',
    moon: '<path d="M20 15.500A9 9 0 0 1 8.500 4a9 9 0 1 0 11.500 11.500"/>',
    bellFill: '<path d="M12 3a6 6 0 0 1 6 6c0 5 2 7 2 8H4c0-1 2-3 2-8a6 6 0 0 1 6-6m-2.5 16h5a2.500 2.500 0 0 1-5 0M2.500 8a9 9 0 0 1 3-5l1.300 1.300A7 7 0 0 0 4.500 8zm19 0h-2a7 7 0 0 0-2.300-3.700L18.500 3a9 9 0 0 1 3 5"/>',
    user: '<path d="M12 3a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9M3.500 21c0-4 4-6.500 8.500-6.500s8.500 2.500 8.500 6.500z"/>',
    lock: '<path d="M7 10V7a5 5 0 0 1 10 0v3h2v11H5V10zm2 0h6V7a3 3 0 0 0-6 0z"/>',
    eye: '<path d="M12 5c6 0 10 7 10 7s-4 7-10 7S2 12 2 12s4-7 10-7m0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8m0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4"/>',
  };
  window.icon = (name, size = 20) => {
    const filled = Boolean(solid[name]);
    return html`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="${filled ? "currentColor" : "none"}" stroke="${filled ? "none" : "currentColor"}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${raw(filled ? solid[name] : line[name])}</svg>`;
  };
})();
