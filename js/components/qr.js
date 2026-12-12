// QR reading uses the browser's built-in BarcodeDetector (Chrome on Android and some desktops).
// Where it is missing, people type the tag. Swap in a QR library here if every browser must scan.
window.QR = {
  supported: () => "BarcodeDetector" in window,
  async camera(video, onTag) {
    if (!this.supported()) throw new Error("This browser cannot scan QR codes. Type the asset tag instead.");
    const detector = new BarcodeDetector({ formats: ["qr_code"] });
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
      .catch(() => { throw new Error("Camera access was blocked. Type the asset tag instead."); });
    video.srcObject = stream;
    video.hidden = false;
    await video.play();
    const tick = async () => {
      const [code] = await detector.detect(video).catch(() => []);
      if (!code) return void setTimeout(tick, 300);
      stream.getTracks().forEach((t) => t.stop());
      video.hidden = true;
      onTag(code.rawValue);
    };
    tick();
  },
  async image(file) {
    if (!this.supported()) throw new Error("This browser cannot read QR images. Type the asset tag instead.");
    const [code] = await new BarcodeDetector({ formats: ["qr_code"] }).detect(await createImageBitmap(file));
    if (!code) throw new Error("No QR code found in this image.");
    return code.rawValue;
  },
};
