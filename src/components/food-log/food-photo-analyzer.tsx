"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useFoodAnalysis } from "@/features/food-log/hooks/use-food-analysis";
import { FoodItemCard } from "@/components/food-log/food-item-card";
import { FoodLogNav } from "@/components/food-log/food-log-nav";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function FoodPhotoAnalyzer() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [localError, setLocalError] = useState("");
  const analysis = useFoodAnalysis();

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      void videoRef.current.play().catch(() => {
        setLocalError("Não foi possível iniciar a câmera. Envie uma foto.");
      });
    }
    return () => {
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [stream]);

  useEffect(() => {
    if (!image) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  async function startCamera() {
    setLocalError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setLocalError("Câmera indisponível neste navegador. Envie uma foto.");
      return;
    }
    try {
      const cameraStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      setStream(cameraStream);
    } catch {
      setLocalError(
        "Não foi possível acessar a câmera. Verifique a permissão ou envie uma foto.",
      );
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setLocalError("A câmera ainda está iniciando. Tente novamente.");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setLocalError("Não foi possível capturar a foto. Envie uma imagem.");
      return;
    }
    context.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setLocalError("Não foi possível preparar a foto. Tente novamente.");
          return;
        }
        if (blob.size > MAX_IMAGE_BYTES) {
          setLocalError("A foto capturada ficou maior que 8 MB. Tente novamente.");
          return;
        }
        setImage(new File([blob], "refeicao.jpg", { type: "image/jpeg" }));
        setStream(null);
        analysis.reset();
        setLocalError("");
      },
      "image/jpeg",
      0.9,
    );
  }

  function selectImage(file?: File) {
    if (!file) return;
    if (!allowedTypes.has(file.type)) {
      setImage(null);
      analysis.reset();
      setLocalError("Use uma imagem JPG, PNG ou WebP.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImage(null);
      analysis.reset();
      setLocalError("A foto deve ter até 8 MB.");
      return;
    }
    setImage(file);
    analysis.reset();
    setLocalError("");
  }

  function analyzeImage() {
    if (!image) return;
    setLocalError("");
    analysis.mutate(image);
  }

  const result = analysis.data;

  return (
    <div className="food-log-shell">
      <FoodLogNav />
      <main className="food-log-main">
        <Link className="food-back-link" href="/food-log/add">← Adicionar alimento</Link>
        <p className="food-eyebrow">ANÁLISE POR IMAGEM</p>
        <h1>Fotografe sua refeição</h1>
        <p className="food-intro">
          A IA sugere alimentos e porções. Confira tudo antes de registrar.
        </p>
        <section className="food-photo-panel">
          {stream ? (
            <div className="food-camera-frame">
              <video ref={videoRef} autoPlay playsInline muted aria-label="Prévia da câmera" />
              <button className="food-primary-button" type="button" onClick={capturePhoto}>
                Capturar foto
              </button>
              <button className="food-secondary-button" type="button" onClick={() => setStream(null)}>
                Fechar câmera
              </button>
            </div>
          ) : previewUrl ? (
            // The object URL is created and revoked by the effect above.
            // eslint-disable-next-line @next/next/no-img-element
            <img className="food-photo-preview" src={previewUrl} alt="Prévia da refeição selecionada" />
          ) : (
            <div className="food-photo-empty">
              <span aria-hidden="true">✦</span>
              <p>Adicione uma foto nítida dos alimentos.</p>
            </div>
          )}

          <div className="food-photo-actions">
            <button className="food-secondary-button" type="button" onClick={startCamera}>
              Abrir câmera
            </button>
            <label className="food-upload-button">
              Enviar foto
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => selectImage(event.target.files?.[0])}
              />
            </label>
            {image && (
              <button
                className="food-primary-button"
                type="button"
                onClick={analyzeImage}
                disabled={analysis.isPending}
              >
                {analysis.isPending ? "Analisando..." : "Analisar foto"}
              </button>
            )}
          </div>
          {localError && <p className="food-error" role="alert">{localError}</p>}
          {analysis.error && (
            <p className="food-error" role="alert">{analysis.error.message}</p>
          )}
        </section>

        {result?.warnings.map((warning) => (
          <p className="food-warning" key={warning} role="status">{warning}</p>
        ))}
        {result && result.items.length === 0 && (
          <p className="food-empty">
            Não identificamos alimentos com confiança. Tente uma foto mais clara ou use a busca manual.
          </p>
        )}
        {result && result.items.length > 0 && (
          <section className="food-results" aria-label="Alimentos identificados">
            <h2>Confira os alimentos identificados</h2>
            {result.items.map((product) => (
              <FoodItemCard key={product.id} product={product} />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
