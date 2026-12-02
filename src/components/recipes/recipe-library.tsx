"use client";

import { useState } from "react";
import Link from "next/link";
import { recipeCategoryLabels } from "@/features/recipes/recipe-catalog";
import {
  useRecipeCatalog,
  useRecipeDetails,
} from "@/features/recipes/hooks/use-recipes";
import type {
  RecipeCategoryFilter,
  RecipeIngredient,
} from "@/types/recipes";
import { RecipesNavigation } from "@/components/recipes/recipes-navigation";
import { useEntitlement } from "@/features/entitlements/hooks/use-entitlement";
import { UpgradeModal } from "@/components/entitlements/upgrade-modal";

const categoryFilters: Array<{
  value: RecipeCategoryFilter;
  label: string;
}> = [
  { value: "all", label: "Todas as refeições" },
  { value: "breakfast", label: recipeCategoryLabels.breakfast },
  { value: "lunch", label: recipeCategoryLabels.lunch },
  { value: "dinner", label: recipeCategoryLabels.dinner },
  { value: "snack", label: recipeCategoryLabels.snack },
];

function isRecipeCategoryFilter(value: string): value is RecipeCategoryFilter {
  return categoryFilters.some((filter) => filter.value === value);
}

function formatIngredient(ingredient: RecipeIngredient): string {
  if (ingredient.quantity === null) {
    return `${ingredient.name} ${ingredient.unit}`;
  }
  return `${ingredient.quantity} ${ingredient.unit} · ${ingredient.name}`;
}

export function RecipeLibrary() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<RecipeCategoryFilter>("all");
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [upgradeModalFeature, setUpgradeModalFeature] =
    useState<"recipes-premium" | "recipe-planner" | null>(null);
  const recipesAccess = useEntitlement("recipes-premium");
  const { catalogQuery } = useRecipeCatalog(search, category);
  const { recipeQuery } = useRecipeDetails(
    selectedRecipeId,
    recipesAccess.hasAccess,
  );

  return (
    <div className="recipes-shell">
      <RecipesNavigation current="library" />
      <main className="recipes-main">
        <p className="recipes-eyebrow">COZINHE COM O QUE TEM</p>
        <h1>Receitas</h1>
        <p className="recipes-intro">
          Busque por nome ou ingrediente e filtre por refeição.
        </p>

        <section className="recipes-search-panel" aria-label="Buscar receitas">
          <label>
            Buscar por receita ou ingrediente
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setSelectedRecipeId(null);
              }}
              placeholder="Ex.: lentilha, banana..."
            />
          </label>
          <label>
            Refeição
            <select
              value={category}
              onChange={(event) => {
                const nextCategory = event.target.value;
                if (isRecipeCategoryFilter(nextCategory)) {
                  setCategory(nextCategory);
                  setSelectedRecipeId(null);
                }
              }}
            >
              {categoryFilters.map((filter) => (
                <option value={filter.value} key={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
        </section>

        {catalogQuery.isLoading && (
          <p className="recipes-status" role="status">
            Carregando receitas...
          </p>
        )}
        {catalogQuery.error && (
          <div className="recipes-error" role="alert">
            <p>{catalogQuery.error.message}</p>
            <button
              type="button"
              onClick={() => void catalogQuery.refetch()}
              disabled={catalogQuery.isFetching}
            >
              {catalogQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
            </button>
          </div>
        )}
        {catalogQuery.isFetching && !catalogQuery.isLoading && (
          <p className="recipes-refreshing" role="status">
            Atualizando...
          </p>
        )}

        {catalogQuery.data && (
          <>
            <p className="recipes-catalog-note">
              Catálogo inicial: {catalogQuery.data.freeRecipeCount} receitas
              Free.
              Não há uma fonte de 300+ receitas conectada; receitas adicionais
              dependem de uma fonte de conteúdo validada.
            </p>
            {catalogQuery.data.items.length === 0 ? (
              <section className="recipes-empty">
                <h2>Nenhuma receita encontrada</h2>
                <p>Tente outro termo ou selecione uma refeição diferente.</p>
              </section>
            ) : (
              <div className="recipes-grid">
                {catalogQuery.data.items.map((recipe) => (
                  <article className="recipe-card" key={recipe.id}>
                    <div className="recipe-card-heading">
                      <p className="recipes-eyebrow">
                        {recipeCategoryLabels[recipe.category]}
                      </p>
                      <span className="recipe-access-badge">
                        {recipe.access === "free" ? "Free" : "Premium"}
                      </span>
                    </div>
                    <h2>{recipe.name}</h2>
                    <p className="recipe-description">{recipe.description}</p>
                    <div className="recipe-card-meta">
                      <span>{recipe.prepMinutes} min</span>
                      <span>{recipe.servingDescription}</span>
                    </div>
                    <div className="recipe-tags">
                      {recipe.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                    {recipe.access === "free" || recipesAccess.hasAccess ? (
                      <button
                        className="recipes-secondary-button"
                        type="button"
                        onClick={() => setSelectedRecipeId(recipe.id)}
                      >
                        Ver ingredientes e preparo
                      </button>
                    ) : (
                      <button
                        className="recipes-secondary-button"
                        type="button"
                        onClick={() => setUpgradeModalFeature("recipes-premium")}
                      >
                        Ver benefícios Premium
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        <section className="recipe-premium-panel">
          <span className="recipe-access-badge">Premium</span>
          <h2>Receitas adicionais</h2>
          <p>
            O catálogo Premium ainda não tem uma fonte de conteúdo no
            repositório. Não exibimos receitas duplicadas ou incompletas; a
            ampliação do catálogo depende de uma fonte de conteúdo validada.
          </p>
          {recipesAccess.error && (
            <p role="alert">
              {recipesAccess.error.message} Conteúdo Premium permanece
              bloqueado.
            </p>
          )}
          {recipesAccess.isLoading && (
            <p role="status">Verificando acesso Premium...</p>
          )}
          {recipesAccess.hasAccess ? (
            <p className="recipe-nutrition-note">
              Seu acesso Premium está ativo; receitas adicionais só aparecerão
              quando houver conteúdo validado no catálogo.
            </p>
          ) : (
            <button
              className="recipes-secondary-button"
              type="button"
              onClick={() => setUpgradeModalFeature("recipes-premium")}
            >
              Ver benefícios Premium
            </button>
          )}
        </section>

        {recipeQuery.error && (
          <div className="recipes-error" role="alert">
            <p>{recipeQuery.error.message}</p>
            <button
              type="button"
              onClick={() => void recipeQuery.refetch()}
              disabled={recipeQuery.isFetching}
            >
              {recipeQuery.isFetching ? "Atualizando..." : "Tentar novamente"}
            </button>
          </div>
        )}
        {recipeQuery.isLoading && selectedRecipeId && (
          <p className="recipes-status" role="status">
            Carregando receita...
          </p>
        )}
        {recipeQuery.data && selectedRecipeId && (
          <section
            className="recipe-detail"
            aria-labelledby="recipe-detail-title"
          >
            <div className="recipe-detail-heading">
              <div>
                <p className="recipes-eyebrow">
                  {recipeCategoryLabels[recipeQuery.data.category]} ·{" "}
                  {recipeQuery.data.prepMinutes} min
                </p>
                <h2 id="recipe-detail-title">{recipeQuery.data.name}</h2>
              </div>
              <button
                className="recipes-close-button"
                type="button"
                onClick={() => setSelectedRecipeId(null)}
              >
                Fechar
              </button>
            </div>
            <p>{recipeQuery.data.description}</p>
            <p className="recipe-detail-serving">
              Rendimento: {recipeQuery.data.servingDescription}
            </p>
            <div className="recipe-detail-columns">
              <div>
                <h3>Ingredientes</h3>
                <ul>
                  {recipeQuery.data.ingredients.map((ingredient) => (
                    <li key={`${ingredient.name}-${ingredient.unit}`}>
                      {formatIngredient(ingredient)}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>Modo de preparo</h3>
                <ol>
                  {recipeQuery.data.instructions.map((instruction) => (
                    <li key={instruction}>{instruction}</li>
                  ))}
                </ol>
              </div>
            </div>
            {recipeQuery.data.nutritionPerServing ? (
              <p className="recipe-nutrition-note">
                Dados nutricionais por porção cadastrados.
              </p>
            ) : (
              <p className="recipe-nutrition-note">
                Informação nutricional não cadastrada: não há uma fonte
                validada no repositório para estimar macros destes ingredientes.
              </p>
            )}
          </section>
        )}

        <p className="recipes-footer-note">
          O planner semanal é Premium.{" "}
          <Link href="/recipes/planner">Acessar planner semanal</Link>
        </p>
      </main>
      {upgradeModalFeature && (
        <UpgradeModal
          feature={upgradeModalFeature}
          requiredPlan="premium"
          onClose={() => setUpgradeModalFeature(null)}
        />
      )}
    </div>
  );
}
