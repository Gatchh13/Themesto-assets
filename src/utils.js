// ============================================================
// 🛠️ Shared utility helpers
// ============================================================

/** Returns true if the value looks like a GLB/GLTF 3D model URL */
export const is3DModel = v =>
  typeof v === "string" && (v.includes(".glb") || v.includes(".gltf"));

/** Returns true if the value looks like an image URL (not a 3D model) */
export const isImageUrl = v =>
  typeof v === "string" &&
  (v.startsWith("http") || v.startsWith("data:image")) &&
  !is3DModel(v);
