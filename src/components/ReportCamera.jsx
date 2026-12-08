import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";

export default function ReportCamera({ onCapture, onClose }) {
  const dialog = useRef(null);
  const video = useRef(null);
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const modal = dialog.current;
    const preview = video.current;
    modal.showModal();
    let active = true;
    let stream;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          "A câmera pelo site requer HTTPS ou localhost. Você também pode anexar uma foto.",
        );
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" } },
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        preview.srcObject = stream;
        await preview.play();
        if (active) setReady(true);
      } catch (err) {
        stream?.getTracks().forEach((track) => track.stop());
        if (active) {
          setError(
            err.name === "NotAllowedError"
              ? "Permita o acesso à câmera nas configurações do navegador e tente novamente."
              : "Não foi possível abrir a câmera. Verifique se ela está disponível ou anexe uma foto.",
          );
        }
      }
    }

    void startCamera();
    return () => {
      active = false;
      stream?.getTracks().forEach((track) => track.stop());
      preview.srcObject = null;
      modal.close();
    };
  }, []);

  function capture() {
    const preview = video.current;
    if (!preview.videoWidth || !preview.videoHeight || capturing) return;
    const canvas = document.createElement("canvas");
    const scale = Math.min(
      1,
      1600 / Math.max(preview.videoWidth, preview.videoHeight),
    );
    canvas.width = Math.max(1, Math.round(preview.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(preview.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) {
      setError("Não foi possível capturar a foto.");
      return;
    }
    setCapturing(true);
    context.drawImage(preview, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (file) => {
        if (!dialog.current?.open) return;
        if (file) onCapture(file);
        else {
          setError("Não foi possível capturar a foto. Tente novamente.");
          setCapturing(false);
        }
      },
      "image/jpeg",
      0.9,
    );
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="report-camera-title"
      className="panel fixed inset-0 m-auto max-h-[90dvh] w-[min(36rem,calc(100%-2rem))] overflow-auto text-[var(--text)] backdrop:bg-black/65"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id="report-camera-title">Câmera da ocorrência</h2>
      <video
        ref={video}
        autoPlay
        muted
        playsInline
        aria-label="Prévia da câmera"
        className="my-3 max-h-[55dvh] w-full rounded-lg bg-black object-contain"
        hidden={!ready}
      />
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : (
        !ready && <p role="status">Aguardando a câmera…</p>
      )}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          className="btn secondary"
          onClick={onClose}
          autoFocus
        >
          Cancelar
        </button>
        <button
          type="button"
          className="btn primary"
          disabled={!ready || capturing}
          onClick={capture}
        >
          <Camera size={17} /> Capturar foto
        </button>
      </div>
    </dialog>
  );
}
