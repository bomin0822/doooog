import { useState, useCallback } from "react";
import type { Screen } from "./types";
import HomeScreen from "./screens/HomeScreen";
import ConfirmScreen from "./screens/ConfirmScreen";
import GeneratingScreen from "./screens/GeneratingScreen";
import PetCanvas from "./PetCanvas";
import { useIAP } from "./hooks/useIAP";
import { generateCharacter } from "./api/generateCharacter";
import "./App.css";

function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [photoUri, setPhotoUri] = useState("");
  const [generatedUri, setGeneratedUri] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lastGeneratedPet, setLastGeneratedPet] = useState<{
    id: string; name: string; imageSrc: string;
  } | null>(null);

  const { purchase, isPaying } = useIAP();

  const handlePhotoSelected = useCallback((dataUri: string) => {
    setPhotoUri(dataUri);
    setError(null);
    setScreen("confirm");
  }, []);

  const handleConfirm = useCallback(() => {
    purchase(
      async (orderId) => {
        console.log("Payment success, orderId:", orderId);
        setScreen("generating");

        try {
          const base64 = photoUri.replace(/^data:image\/\w+;base64,/, "");
          const resultUri = await generateCharacter(base64);
          setGeneratedUri(resultUri);
          setLastGeneratedPet({
            id: `my-pet-${Date.now()}`,
            name: "내 아이",
            imageSrc: resultUri,
          });
          setScreen("canvas");
        } catch (err: any) {
          console.error("Generation failed:", err);
          setError(err.message || "캐릭터 생성에 실패했어요");
          setScreen("confirm");
        }
      },
      (err) => {
        console.error("Payment failed:", err);
        // IAP SDK handles its own error UI
      },
    );
  }, [purchase, photoUri]);

  const handleBack = useCallback(() => {
    setScreen("home");
    setPhotoUri("");
    setError(null);
  }, []);

  const handleReset = useCallback(() => {
    setScreen("home");
    setPhotoUri("");
    setGeneratedUri("");
    setError(null);
  }, []);

  return (
    <div className="pet-app">
      {screen === "home" && (
        <HomeScreen onPhotoSelected={handlePhotoSelected} generatedPet={lastGeneratedPet} />
      )}

      {screen === "confirm" && (
        <>
          {error && (
            <div className="error-toast">
              <p>{error}</p>
              <button onClick={() => setError(null)}>닫기</button>
            </div>
          )}
          <ConfirmScreen
            photoUri={photoUri}
            isPaying={isPaying}
            onConfirm={handleConfirm}
            onBack={handleBack}
          />
        </>
      )}

      {screen === "generating" && <GeneratingScreen photoUri={photoUri} />}

      {screen === "canvas" && (
        <>
          <PetCanvas imageSrc={generatedUri} />
          <button className="btn-float-reset" onClick={handleReset}>
            새로 만들기
          </button>
        </>
      )}
    </div>
  );
}

export default App;
