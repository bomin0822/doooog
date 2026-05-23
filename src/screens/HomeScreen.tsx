import { useRef, useState, useEffect } from "react";
import PetCanvas from "../PetCanvas";

interface PresetPet {
  id: string;
  name: string;
  imageSrc: string | null;
}

const DEFAULT_PETS: PresetPet[] = [
  { id: "bichon", name: "비숑", imageSrc: `${import.meta.env.BASE_URL}pet.png` },
  { id: "preset-2", name: "준비중", imageSrc: null },
  { id: "preset-3", name: "준비중", imageSrc: null },
  { id: "preset-4", name: "준비중", imageSrc: null },
];

const STORAGE_KEY = "doooog_my_pets";

function loadMyPets(): PresetPet[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as PresetPet[];
  } catch {
    return [];
  }
}

function saveMyPets(pets: PresetPet[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pets));
}

type ModalType = "character" | "color" | "payment" | null;

interface HomeScreenProps {
  onPhotoSelected: (dataUri: string) => void;
  generatedPet?: { id: string; name: string; imageSrc: string } | null;
}

export default function HomeScreen({ onPhotoSelected, generatedPet }: HomeScreenProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [hue, setHue] = useState(210);
  const [myPets, setMyPets] = useState<PresetPet[]>(loadMyPets);
  const [selectedPetId, setSelectedPetId] = useState(() => {
    const saved = loadMyPets();
    return saved.length > 0 ? saved[0].id : "bichon";
  });
  const [modal, setModal] = useState<ModalType>(null);
  const [showTutorial, setShowTutorial] = useState(true);

  useEffect(() => {
    if (!generatedPet) return;
    setMyPets((prev) => {
      const exists = prev.find((p) => p.id === generatedPet.id);
      if (exists) return prev;
      const updated = [generatedPet, ...prev];
      saveMyPets(updated);
      return updated;
    });
    setSelectedPetId(generatedPet.id);
  }, [generatedPet]);

  useEffect(() => {
    if (!showTutorial) return;
    const timer = setTimeout(() => setShowTutorial(false), 4000);
    return () => clearTimeout(timer);
  }, [showTutorial]);

  const bgColor = `hsl(${hue}, 55%, 76%)`;
  const allPets: PresetPet[] = [...myPets, ...DEFAULT_PETS];
  const selectedPet = allPets.find((p) => p.id === selectedPetId) ?? allPets[0];

  const handleTossAlbum = async () => {
    try {
      // @ts-ignore - Toss SDK runtime only
      const { fetchAlbumPhotos } = await import("@apps-in-toss/web-framework");
      const photos = await fetchAlbumPhotos({
        maxCount: 1,
        maxWidth: 1024,
        base64: true,
      });
      if (photos?.[0]?.dataUri) {
        const uri = photos[0].dataUri.startsWith("data:")
          ? photos[0].dataUri
          : `data:image/jpeg;base64,${photos[0].dataUri}`;
        onPhotoSelected(uri);
      }
    } catch {
      fileRef.current?.click();
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onPhotoSelected(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateTap = () => {
    setModal("payment");
  };

  const handlePaymentConfirm = () => {
    setModal(null);
    handleTossAlbum();
  };

  return (
    <div className="screen home-screen-v2" style={{ background: bgColor }}>
      <PetCanvas imageSrc={selectedPet.imageSrc || undefined} bgColor={bgColor} />

      {/* Tutorial overlay */}
      {showTutorial && (
        <div className="tutorial-overlay" onClick={() => setShowTutorial(false)}>
          <div className="tutorial-hand">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
              <path d="M8 13V5.5C8 4.67 8.67 4 9.5 4S11 4.67 11 5.5V11h.5c.28 0 .5-.22.5-.5V4c0-.83.67-1.5 1.5-1.5S15 3.17 15 4v6.5c0 .28.22.5.5.5s.5-.22.5-.5V5c0-.83.67-1.5 1.5-1.5S19 4.17 19 5v6.5c0 .28.22.5.5.5s.5-.22.5-.5V7.5c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5V16c0 3.31-2.69 6-6 6h-2c-2.42 0-4.5-1.45-5.42-3.53L7.28 13.7c-.36-.74.02-1.63.8-1.89.52-.17 1.08.03 1.37.47L8 13z" fill="white"/>
            </svg>
          </div>
          <p className="tutorial-text">손가락으로 조물거려보세요</p>
          <p className="tutorial-sub">아무 곳이나 터치하면 시작</p>
        </div>
      )}

      {/* Toggle bar */}
      <div className="toggle-bar">
        <button
          className={`toggle-btn ${modal === "character" ? "toggle-btn-active" : ""}`}
          onClick={() => setModal(modal === "character" ? null : "character")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6 2 11c0 2.76 1.36 5.22 3.5 6.82V21a1 1 0 0 0 1.5.87L9.5 20.2l1.75 1.05a1.5 1.5 0 0 0 1.5 0l1.75-1.05 2.5 1.67A1 1 0 0 0 18.5 21v-3.18C20.64 16.22 22 13.76 22 11c0-5-4.48-9-10-9ZM8.5 12a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3.5 3c-1.1 0-2-.45-2-.75s.9-.75 2-.75 2 .45 2 .75-.9.75-2 .75Zm3.5-3a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/>
          </svg>
          <span>캐릭터</span>
        </button>
        <button
          className={`toggle-btn ${modal === "color" ? "toggle-btn-active" : ""}`}
          onClick={() => setModal(modal === "color" ? null : "color")}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.49 2 2 6.49 2 12s4.49 10 10 10a2.5 2.5 0 0 0 2.5-2.5c0-.61-.23-1.21-.64-1.67-.08-.09-.13-.21-.13-.33 0-.28.22-.5.5-.5H16c3.31 0 6-2.69 6-6 0-4.96-4.49-9-10-9Zm-5.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3 4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z"/>
          </svg>
          <span>배경색</span>
        </button>
      </div>

      {/* Modal backdrop */}
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal(null)} />
      )}

      {/* Character modal */}
      {modal === "character" && (
        <div className="modal-center">
          <div className="modal-center-card">
            <h3 className="modal-title">캐릭터 선택</h3>
            <div className="modal-pet-grid">
              {allPets.map((pet) => (
                <button
                  key={pet.id}
                  className={`modal-pet-item ${
                    selectedPetId === pet.id ? "modal-pet-active" : ""
                  } ${!pet.imageSrc ? "modal-pet-empty" : ""}`}
                  onClick={() => {
                    if (pet.imageSrc) {
                      setSelectedPetId(pet.id);
                      setModal(null);
                    }
                  }}
                  disabled={!pet.imageSrc}
                >
                  <div className="modal-pet-thumb">
                    {pet.imageSrc ? (
                      <img src={pet.imageSrc} alt={pet.name} />
                    ) : (
                      <span className="modal-pet-plus">?</span>
                    )}
                  </div>
                  <span className="modal-pet-name">{pet.name}</span>
                </button>
              ))}
              <button
                className="modal-pet-item modal-pet-add"
                onClick={() => {
                  setModal(null);
                  handleCreateTap();
                }}
              >
                <div className="modal-pet-thumb modal-pet-thumb-add">
                  <span className="modal-pet-plus-icon">+</span>
                </div>
                <span className="modal-pet-name">만들기</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Color modal */}
      {modal === "color" && (
        <div className="modal-center">
          <div className="modal-center-card">
            <div className="modal-color-content">
              <input
                type="range"
                min={0}
                max={360}
                value={hue}
                onChange={(e) => setHue(parseInt(e.target.value, 10))}
                className="modal-color-slider"
              />
              <div className="modal-color-presets">
                {[210, 0, 30, 60, 120, 170, 260, 310].map((h) => (
                  <button
                    key={h}
                    className={`modal-color-dot ${hue === h ? "modal-color-dot-active" : ""}`}
                    style={{ background: `hsl(${h}, 55%, 76%)` }}
                    onClick={() => setHue(h)}
                  />
                ))}
              </div>
              <button className="btn-primary modal-done-btn" onClick={() => setModal(null)}>
                완료
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment confirmation modal */}
      {modal === "payment" && (
        <div className="modal-center">
          <div className="modal-center-card payment-card">
            <div className="payment-icon">
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="11" fill="#EEF4FF"/>
                <path d="M4.5 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Zm15 0a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5ZM8 6a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm8 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm-4 16c-4.42 0-8-3.13-8-7a8 8 0 1 1 16 0c0 3.87-3.58 7-8 7Z" fill="#3182f6"/>
              </svg>
            </div>
            <h3 className="payment-title">우리 아이 캐릭터 만들기</h3>
            <p className="payment-desc">
              반려동물 사진을 올려주시면<br/>
              AI가 세상에 하나뿐인 캐릭터를 만들어드려요
            </p>
            <div className="payment-price-row">
              <span className="payment-price-label">캐릭터 생성 1회</span>
              <span className="payment-price-value">990원</span>
            </div>
            <div className="payment-benefits">
              <div className="payment-benefit">
                <span className="payment-check">&#10003;</span>
                <span>원본 특징 그대로 귀여운 3D 캐릭터로</span>
              </div>
              <div className="payment-benefit">
                <span className="payment-check">&#10003;</span>
                <span>만지고 쓰다듬는 인터랙션 체험</span>
              </div>
              <div className="payment-benefit">
                <span className="payment-check">&#10003;</span>
                <span>옷, 액세서리까지 그대로 반영</span>
              </div>
            </div>
            <button className="btn-primary payment-confirm-btn" onClick={handlePaymentConfirm}>
              990원 결제하고 만들기
            </button>
            <button className="payment-cancel-btn" onClick={() => setModal(null)}>
              다음에 할게요
            </button>
          </div>
        </div>
      )}

      {/* Bottom CTA */}
      <div className="home-cta-wrap">
        <button className="btn-primary home-cta" onClick={handleCreateTap}>
          내 반려동물로 직접 만들기
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        style={{ display: "none" }}
      />
    </div>
  );
}
