import React from "react";

function PinDots({ length, filled, theme, error }) {
  return (
    <div className="flex items-center justify-center gap-4 my-6">
      {Array.from({ length }).map((_, i) => (
        <div key={i}
          className={`w-4 h-4 rounded-full border-2 transition-all duration-200 ${
            i < filled
              ? error
                ? "border-red-400 bg-red-400 scale-110"
                : "scale-110"
              : "bg-transparent scale-100"
          }`}
          style={i < filled && !error ? { borderColor: theme.accent, backgroundColor: theme.accent } : { borderColor: "rgba(255,255,255,0.3)" }}
        />
      ))}
    </div>
  );
}

export default PinDots;
