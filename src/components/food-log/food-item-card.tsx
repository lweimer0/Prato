"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useAddFoodLogEntry } from "@/features/food-log/hooks/use-food-log";
import { useFoodLogUiStore } from "@/features/food-log/store/food-log-ui.store";
import {
  foodMealLabels,
  type FoodMeal,
  type FoodProduct,
} from "@/types/food-log";

function formatNutrient(value: number | undefined) {
  return value === undefined ? "—" : `${Math.round(value * 10) / 10}`;
}

export function FoodItemCard({ product }: { product: FoodProduct }) {
  const [quantity, setQuantity] = useState(
    String(product.servingGrams ?? 100),
  );
  const [saved, setSaved] = useState(false);
  const addEntry = useAddFoodLogEntry();
  const selectedMeal = useFoodLogUiStore((state) => state.selectedMeal);
  const setSelectedMeal = useFoodLogUiStore((state) => state.setSelectedMeal);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(false);
    addEntry.mutate(
      {
        product,
        quantityGrams: Number(quantity),
        meal: selectedMeal,
      },
      { onSuccess: () => setSaved(true) },
    );
  }

  const mealOptions: FoodMeal[] = ["breakfast", "lunch", "dinner", "snack"];

  return (
    <article className="food-item-card">
      <div className="food-item-heading">
        {product.imageUrl && (
          // Product images come from public food catalogs.
          // eslint-disable-next-line @next/next/no-img-element
          <img className="food-product-image" src={product.imageUrl} alt="" />
        )}
        <div>
          <h3>{product.name}</h3>
          {product.brand && <p className="food-muted">{product.brand}</p>}
          {product.servingDescription && (
            <p className="food-muted">{product.servingDescription}</p>
          )}
        </div>
      </div>
      <p className="nutrition-line">
        Por 100 g: {formatNutrient(product.nutritionPer100g.calories)} kcal ·
        proteína {formatNutrient(product.nutritionPer100g.proteinGrams)} g ·
        carboidratos{" "}
        {formatNutrient(product.nutritionPer100g.carbohydrateGrams)} g · gordura{" "}
        {formatNutrient(product.nutritionPer100g.fatGrams)} g
      </p>
      <form className="food-add-form" onSubmit={submit}>
        <label>
          Porção (g)
          <input
            type="number"
            min="1"
            max="5000"
            step="1"
            required
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </label>
        <label>
          Refeição
          <select
            value={selectedMeal}
            onChange={(event) => setSelectedMeal(event.target.value as FoodMeal)}
          >
            {mealOptions.map((meal) => (
              <option key={meal} value={meal}>{foodMealLabels[meal]}</option>
            ))}
          </select>
        </label>
        <button className="food-primary-button" type="submit" disabled={addEntry.isPending}>
          {addEntry.isPending ? "Salvando..." : saved ? "Registrado" : "Registrar"}
        </button>
      </form>
      {addEntry.error && (
        <p className="food-error" role="alert">{addEntry.error.message}</p>
      )}
      {saved && (
        <p className="food-success" role="status">
          Alimento registrado com sucesso.{" "}
          <Link href="/diary">Ver no diário</Link>
        </p>
      )}
    </article>
  );
}
