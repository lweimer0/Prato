"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { Html5Qrcode } from "html5-qrcode";

type Props = { onDetected: (barcode: string) => void };

export function FoodBarcodeScanner({ onDetected }: Props) {
  const reactId = useId();
  const elementId = `barcode-reader-${reactId.replace(/:/g, "")}`;
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const detectedRef = useRef(false);

  const handleScan = useCallback(
    (decodedText: string) => {
      if (!/^\d{8,14}$/.test(decodedText)) {
        setError("O código lido não é um código de barras EAN ou UPC válido.");
        return;
      }
      if (!detectedRef.current) {
        detectedRef.current = true;
        onDetected(decodedText);
      }
    },
    [onDetected],
  );

  useEffect(() => {
    let active = true;
    void import("html5-qrcode")
      .then(({ Html5Qrcode: Html5QrcodeConstructor }) => {
        if (!active) return;
        const scanner = new Html5QrcodeConstructor(elementId, {
          verbose: false,
        });
        scannerRef.current = scanner;
        return scanner
          .start(
            { facingMode: "environment" },
            { fps: 10, qrbox: { width: 280, height: 160 } },
            handleScan,
            () => {},
          )
          .then(() => {
            if (active) {
              setStarted(true);
            } else if (scanner.isScanning) {
              return scanner.stop().then(() => scanner.clear());
            }
          });
      })
      .catch(() => {
        if (active) {
          setError("Não foi possível iniciar a câmera. Digite o código abaixo.");
        }
      });

    return () => {
      active = false;
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (!scanner) return;
      if (scanner.isScanning) {
        void scanner
          .stop()
          .then(() => scanner.clear())
          .catch((stopError: unknown) => {
            console.error("Não foi possível encerrar o leitor de código.", stopError);
          });
      } else {
        try {
          scanner.clear();
        } catch (clearError) {
          console.error("Não foi possível limpar o leitor de código.", clearError);
        }
      }
    };
  }, [elementId, handleScan]);

  return (
    <section className="food-barcode-panel">
      <div id={elementId} className="food-barcode-reader" />
      {started && <p className="food-muted">Aponte a câmera para o código de barras do produto.</p>}
      {error && <p className="food-error" role="alert">{error}</p>}
    </section>
  );
}
