import React from "react";

function PinKeypad({ onPress, onDelete, theme }) {
  const keys = [1,2,3,4,5,6,7,8,9,null,0,"del"];
  return (
    <div className="grid grid-cols-3 gap-3 w-full max-w-xs mx-auto">
      {keys.map((k, i) => {
        if (k === null) return <div key={i} />;
        const isDel = k === "del";
        return (
          <button key={i} type="button"
            onClick={() => isDel ? onDelete() : onPress(String(k))}
            className={`${theme.glass} rounded-2xl py-4 flex items-center justify-center font-semibold text-xl active:scale-95 transition-transform select-none`}
            style={{ WebkitTapHighlightColor: "transparent" }}>
            {isDel
              ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`w-6 h-6 ${theme.textMain}`}><path d="M21 4H8l-7 8 7 8h13V4z"/><line x1="18" y1="9" x2="13" y2="14"/><line x1="13" y1="9" x2="18" y2="14"/></svg>
              : <span className={theme.textMain}>{k}</span>}
          </button>
        );
      })}
    </div>
  );
}

export default PinKeypad;
