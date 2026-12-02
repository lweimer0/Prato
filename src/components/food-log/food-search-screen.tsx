"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useFoodSearch } from "@/features/food-log/hooks/use-food-search";
import { FoodItemCard } from "@/components/food-log/food-item-card";
import { FoodLogNav } from "@/components/food-log/food-log-nav";

type SpeechResultEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

type Props = { initialBarcode?: string };

export function FoodSearchScreen({ initialBarcode }: Props) {
  const [query, setQuery] = useState(initialBarcode ?? "");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [barcode, setBarcode] = useState(initialBarcode);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const search = useFoodSearch(submittedQuery, barcode);

  useEffect(() => {
    const speechWindow = window as SpeechRecognitionWindow;
    setSpeechSupported(
      Boolean(
        speechWindow.SpeechRecognition ??
          speechWindow.webkitSpeechRecognition,
      ),
    );
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBarcode(undefined);
    setSubmittedQuery(query.trim());
    setVoiceMessage("");
  }

  const startVoiceSearch = useCallback(() => {
    const speechWindow = window as SpeechRecognitionWindow;
    const SpeechRecognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceMessage("Busca por voz indisponível. Digite o alimento.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "pt-BR";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript.trim();
      if (transcript) {
        setQuery(transcript);
        setSubmittedQuery(transcript);
        setBarcode(undefined);
        setVoiceMessage(`Buscando por “${transcript}”.`);
      }
    };
    recognition.onerror = () => {
      setVoiceMessage("Não foi possível reconhecer sua voz. Digite o alimento.");
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    setVoiceMessage("Ouvindo...");
    try {
      recognition.start();
    } catch {
      setListening(false);
      setVoiceMessage("Não foi possível iniciar o microfone. Digite o alimento.");
    }
  }, []);

  const foundSearch = Boolean(barcode || submittedQuery.length >= 2);

  return (
    <div className="food-log-shell">
      <FoodLogNav />
      <main className="food-log-main">
        <Link className="food-back-link" href="/food-log/add">← Adicionar alimento</Link>
        <p className="food-eyebrow">CATÁLOGOS DE ALIMENTOS</p>
        <h1>Buscar alimento</h1>
        <p className="food-intro">
          Pesquise produtos e alimentos em catálogos públicos.
        </p>
        <form className="food-search-form" onSubmit={submitSearch}>
          <label className="visually-hidden" htmlFor="food-search">
            Nome do alimento
          </label>
          <input
            id="food-search"
            autoComplete="off"
            placeholder="Ex.: banana, iogurte natural..."
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setBarcode(undefined);
            }}
          />
          <button className="food-primary-button" type="submit" disabled={query.trim().length < 2}>
            Buscar
          </button>
          {speechSupported && (
            <button
              className="food-secondary-button"
              type="button"
              onClick={startVoiceSearch}
              disabled={listening}
              aria-label={listening ? "Ouvindo" : "Buscar por voz"}
            >
              {listening ? "Ouvindo..." : "🎙 Buscar por voz"}
            </button>
          )}
        </form>
        {!speechSupported && (
          <p className="food-muted">Busca por voz não disponível neste navegador; digite o alimento.</p>
        )}
        {voiceMessage && <p className="food-muted" role="status">{voiceMessage}</p>}

        {search.isLoading && (
          <p className="food-status" role="status">Buscando alimentos...</p>
        )}
        {search.error && (
          <p className="food-error" role="alert">{search.error.message}</p>
        )}
        {search.data?.warnings.map((warning) => (
          <p className="food-warning" key={warning} role="status">{warning}</p>
        ))}
        {foundSearch && search.data?.items.length === 0 && !search.isLoading && (
          <p className="food-empty">
            Nenhum alimento encontrado. Tente outro nome ou confira o código.
          </p>
        )}
        {search.data && search.data.items.length > 0 && (
          <section aria-label="Resultados da busca" className="food-results">
            <h2>{search.data.items.length} resultados</h2>
            {search.data.items.map((product) => (
              <FoodItemCard key={product.id} product={product} />
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
