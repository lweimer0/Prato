"use client";

import Link from "next/link";
import { FoodLogNav } from "@/components/food-log/food-log-nav";

const methods = [
  {
    href: "/food-log/photo",
    icon: "01",
    title: "Fotografar uma refeição",
    description: "Use a câmera ou envie uma foto para identificar alimentos.",
  },
  {
    href: "/food-log/barcode",
    icon: "02",
    title: "Ler código de barras",
    description: "Encontre rapidamente um produto embalado.",
  },
  {
    href: "/food-log/search",
    icon: "03",
    title: "Buscar alimento",
    description: "Pesquise nos catálogos Open Food Facts e USDA.",
  },
];

export function AddFoodHome() {
  return (
    <div className="food-log-shell">
      <FoodLogNav />
      <main className="food-log-main">
        <p className="food-eyebrow">REGISTRO DE ALIMENTOS</p>
        <h1>O que você comeu?</h1>
        <p className="food-intro">Escolha como quer adicionar um alimento.</p>
        <div className="food-method-grid">
          {methods.map((method) => (
            <Link className="food-method-card" href={method.href} key={method.href}>
              <span className="food-method-number">{method.icon}</span>
              <span className="food-method-title">{method.title}</span>
              <span className="food-muted">{method.description}</span>
              <span className="food-method-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
