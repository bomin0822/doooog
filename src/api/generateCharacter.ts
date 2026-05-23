const API_URL = "/api/generate-character";

export async function generateCharacter(
  photoBase64: string,
  onProgress?: (progress: number) => void,
): Promise<string> {
  onProgress?.(0.1);

  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageBase64: photoBase64 }),
  });

  onProgress?.(0.8);

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(err.error || `Generation failed (${res.status})`);
  }

  const data = await res.json();
  onProgress?.(1.0);

  return data.imageUrl;
}
