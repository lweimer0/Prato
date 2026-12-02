"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FoodBarcodeScanner } from "@/components/food-log/food-barcode-scanner";
import { FoodLogNav } from "@/components/food-log/food-log-nav";

export function FoodBarcodeScreen() {
  const router = useRouter();
  const [manualBarcode, setManualBarcode] = useState("");
  const [error, setError] = useState("");

  const handleDetected = useCallback(
    (barcode: string) => {
      const code = barcode.trim();
      if (!/^\d{8,14}$/.test(code)) {
        setError("O código lido não é um código de barras EAN ou UPC válido.");
        return;
      }
      setError("");
      router.push(`/food-log/search?barcode=${encodeURIComponent(code)}`);
    },
    [router],
  );

  function submitManualBarcode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const barcode = manualBarcode.trim();
    if (!/^\d{8,14}$/.test(barcode)) {
      setError("Informe um código de barras válido, com 8 a 14 números.");
      return;
    }
    setError("");
    handleDetected(barcode);
  }

  return (
    <div className="food-log-shell">
      <FoodLogNav />
      <main className="food-log-main">
        <Link className="food-back-link" href="/food-log/add">← Adicionar alimento</Link>
        <p className="food-eyebrow">LEITOR DE PRODUTOS</p>
        <h1>Ler código de barras</h1>
        <p className="food-intro">Centralize o código na área da câmera.</p>
        <FoodBarcodeScanner onDetected={handleDetected} />
        <div className="food-or-divider"><span>ou digite o código</span></div>
        <form className="food-barcode-form" onSubmit={submitManualBarcode}>
          <label htmlFor="manual-barcode">Código de barras</label>
          <input
            id="manual-barcode"
            inputMode="numeric"
            autoComplete="off"
            value={manualBarcode}
            onChange={(event) => setManualBarcode(event.target.value.replace(/\D/g, ""))}
            placeholder="EAN ou UPC"
            minLength={8}
            maxLength={14}
            required
          />
          <button className="food-primary-button" type="submit">Buscar produto</button>
        </form>
        {error && <p className="food-error" role="alert">{error}</p>}
      </main>
    </div>
  );
}
