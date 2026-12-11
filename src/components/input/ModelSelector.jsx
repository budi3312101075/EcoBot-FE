import { useEffect, useRef, useState } from "react";
import { FaCheck, FaChevronUp } from "react-icons/fa";

const ModelSelector = ({ models, value, onChange, disabled }) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const current = models.find((m) => m.id === value) || models[0];

  // Tutup saat klik di luar / tekan Escape
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Model tidak boleh diganti saat jawaban sedang dibuat
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  const pick = (id) => {
    onChange(id);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={disabled ? "Tunggu jawaban selesai untuk ganti model" : "Pilih model"}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <span>{current?.label}</span>
        <FaChevronUp
          className={`text-[8px] transition-transform ${open ? "" : "rotate-180"}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute bottom-full right-0 mb-2 w-64 rounded-xl border border-white/10 bg-dark-card shadow-2xl p-1.5 z-30 animate-fade-in"
        >
          {models.map((m) => {
            const active = m.id === value;
            return (
              <button
                key={m.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => pick(m.id)}
                className="w-full flex items-start justify-between gap-3 text-left px-3 py-2.5 rounded-lg hover:bg-slate-800/60 transition"
              >
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-slate-100">
                    {m.label}
                  </span>
                  <span className="block text-[11px] text-slate-400 mt-0.5">
                    {m.desc}
                  </span>
                </span>
                {active && (
                  <FaCheck className="text-brand-400 text-[11px] mt-1 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ModelSelector;
