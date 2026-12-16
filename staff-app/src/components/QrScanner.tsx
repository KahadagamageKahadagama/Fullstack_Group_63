import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

export default function QrScanner({ onDecode }: { onDecode: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  const lastDecodedRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let frameId: number;
    let cancelled = false;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) {
          // Effect was torn down (e.g. React StrictMode's double-invoke)
          // before the camera promise resolved - stop it immediately.
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        try {
          await video.play();
        } catch {
          // play() can reject if the stream was stopped between assignment
          // and playback starting - not a real failure, so don't show it.
          if (!cancelled) setError("Could not start camera preview. Use manual entry instead.");
          return;
        }
        if (!cancelled) tick();
      } catch {
        if (!cancelled) setError("Could not access camera. Use manual entry instead.");
      }
    }

    function tick() {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          if (code) {
            const now = Date.now();
            if (code.data !== lastDecodedRef.current.text || now - lastDecodedRef.current.at > 3000) {
              lastDecodedRef.current = { text: code.data, at: now };
              onDecode(code.data);
            }
          }
        }
      }
      frameId = requestAnimationFrame(tick);
    }

    start();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frameId);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onDecode]);

  return (
    <div className="qr-scanner">
      {error ? <p className="error">{error}</p> : <video ref={videoRef} className="qr-video" muted playsInline />}
      <canvas ref={canvasRef} style={{ display: "none" }} />
    </div>
  );
}