import { useEffect, useRef } from "react";
import { Html5Qrcode } from "html5-qrcode";
export default function QrScanner({ onScan, onError }) {
  const handlers = useRef({ onScan, onError });
  useEffect(() => {
    handlers.current = { onScan, onError };
  }, [onScan, onError]);
  useEffect(() => {
    let closed = false;
    let decoded = false;
    const scanner = new Html5Qrcode("secureprint-qr-reader");
    const started = Promise.resolve().then(async () => {
      if (closed) return;
      try {
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: 250 },
          (text) => {
            if (!closed && !decoded) {
              decoded = true;
              handlers.current.onScan(text);
            }
          },
          () => {},
        );
      } catch {
        if (!closed)
          handlers.current.onError(
            "Camera unavailable. Allow camera access or enter the token manually.",
          );
      }
    });
    return () => {
      closed = true;
      started
        .then(async () => {
          if (scanner.isScanning) await scanner.stop();
        })
        .catch(() => {});
    };
  }, []);

  return <div id="secureprint-qr-reader" className="w-full overflow-hidden rounded-xl" />;
}
