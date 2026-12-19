import React from "react";

function ProfileAvatar({ user, onClick, size = "lg" }) {
  const dim  = size === "lg" ? "w-20 h-20" : "w-14 h-14";
  const font = size === "lg" ? "text-3xl"  : "text-xl";
  return (
    <button onClick={onClick}
      className={`flex flex-col items-center gap-3 group active:scale-95 transition-transform`}>
      <div className={`${dim} rounded-full flex items-center justify-center font-bold ${font} shadow-lg border-2 border-white/20 transition-all group-hover:scale-105 group-hover:border-white/50`}
        style={{ backgroundColor: user.color, color: "#1a1a2e" }}>
        {user.name.charAt(0).toUpperCase()}
      </div>
      <span className="text-white/80 text-sm font-semibold tracking-tight">{user.name}</span>
    </button>
  );
}

export default ProfileAvatar;
