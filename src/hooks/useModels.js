import { useCallback, useEffect, useState } from "react";
import { authHeaders } from "../utils/chatApi";

const LS = "ecobot_model_v1";

// Dipakai kalau /api/models gagal dimuat. Sumber utama tetap MODELS di backend/config.js.
const FALLBACK_MODELS = [
  { id: "qwen3.5:9b", label: "Qwen 3.5 9B", desc: "Cepat, cocok untuk pertanyaan harian" },
  { id: "qwen3.8:27b", label: "Qwen 3.8 27B", desc: "Lebih pintar, tapi lebih lambat" },
];

const readSaved = () => {
  try {
    return localStorage.getItem(LS);
  } catch {
    return null;
  }
};

const useModels = () => {
  const [models, setModels] = useState(FALLBACK_MODELS);
  const [model, setModelState] = useState(
    () => readSaved() || FALLBACK_MODELS[0].id,
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/models", { headers: authHeaders() });
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !Array.isArray(data.models) || !data.models.length)
          return;
        setModels(data.models);
        // pilihan tersimpan yang sudah tidak ada di daftar -> balik ke default server
        setModelState((cur) =>
          data.models.some((m) => m.id === cur)
            ? cur
            : (data.default ?? data.models[0].id),
        );
      } catch {
        // pakai daftar cadangan
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setModel = useCallback((id) => {
    setModelState(id);
    try {
      localStorage.setItem(LS, id);
    } catch {
      // storage tidak tersedia
    }
  }, []);

  return { models, model, setModel };
};

export default useModels;
