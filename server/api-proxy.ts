/**
 * OpenAI API Proxy Server
 *
 * Run: npx tsx server/api-proxy.ts
 * Requires: OPENAI_API_KEY env variable
 *
 * POST /api/generate-character
 * Body: { imageBase64: string }
 * Returns: { imageUrl: string } (data URI of generated character)
 */

import http from "node:http";

const PORT = 3001;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";

if (!OPENAI_API_KEY) {
  console.error("❌ OPENAI_API_KEY environment variable is required");
  console.error("   Run: OPENAI_API_KEY=sk-xxx npx tsx server/api-proxy.ts");
  process.exit(1);
}

const PROMPT = `Transform ONLY the pet animal in this photo into an adorable stylized 3D chibi character. Automatically detect and extract the pet (dog, cat, rabbit, hamster, bird, or any other pet species) and ignore everything else — remove humans, hands, other animals not central to the photo, furniture, toys held by humans, and all background elements. Keep only the pet itself as the subject.

Pose & Composition:
- STRICT FRONT-FACING view: the pet must look directly at the camera, face and body squared to the viewer
- Symmetrical, centered, full-body visible from head to paws
- Sitting or standing upright pose, head level with camera
- Both eyes clearly visible, facing forward

Character Style:
- Cute chibi 3D proportions: oversized round head, small rounded body, short stubby legs
- Big sparkly expressive eyes, tiny nose, gentle smile
- Soft fluffy fur with clearly visible individual strands and boslboslhada (보송보송) texture
- Pixar/Disney-quality 3D render with subsurface scattering on the fur
- Warm soft three-point lighting, gentle rim light

Identity preservation (CRITICAL):
- Faithfully keep the pet's breed, fur color, fur pattern, ear shape, and any distinctive markings
- If the pet is wearing any clothing, accessories, collar, bandana, hat, ribbon, or costume in the original photo, REPRODUCE IT on the character with the same color and design
- Do not add clothing that wasn't in the original

Output:
- Fully transparent background (PNG alpha, absolutely no background color, no scene, no floor shadow)
- Portrait orientation
- Character occupies most of the frame, centered, with small padding on all sides`;

async function generateCharacter(imageBase64: string): Promise<string> {
  const imageBuffer = Buffer.from(imageBase64, "base64");
  const imageBlob = new Blob([imageBuffer], { type: "image/jpeg" });

  const form = new FormData();
  form.append("model", "gpt-image-1");
  form.append("image", imageBlob, "pet.jpg");
  form.append("prompt", PROMPT);
  form.append("n", "1");
  form.append("size", "1024x1536");
  form.append("quality", "high");

  const response = await fetch("https://api.openai.com/v1/images/edits", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: form,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    console.error("OpenAI error:", response.status, err);
    throw new Error(
      err.error?.message || `OpenAI API error (${response.status})`,
    );
  }

  const data = await response.json();

  // gpt-image-1 returns b64_json by default
  if (data.data?.[0]?.b64_json) {
    return `data:image/png;base64,${data.data[0].b64_json}`;
  }

  if (data.data?.[0]?.url) {
    return data.data[0].url;
  }

  throw new Error("No image in OpenAI response");
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "POST" && req.url === "/api/generate-character") {
    try {
      const body = JSON.parse(await readBody(req));
      const { imageBase64 } = body;

      if (!imageBase64) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "imageBase64 is required" }));
        return;
      }

      console.log(
        `🎨 Generating character... (image size: ${Math.round(imageBase64.length / 1024)}KB)`,
      );
      const imageUrl = await generateCharacter(imageBase64);
      console.log(`✅ Character generated successfully`);

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ imageUrl }));
    } catch (err: any) {
      console.error("❌ Error:", err.message);
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, () => {
  console.log(`🐕 doooog API server running on http://localhost:${PORT}`);
  console.log(`   POST /api/generate-character`);
});
