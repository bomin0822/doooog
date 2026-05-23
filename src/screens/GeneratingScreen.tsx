import { useState, useEffect } from "react";

interface GeneratingScreenProps {
  photoUri: string;
}

const messages = [
  "사진을 분석하고 있어요...",
  "특징을 파악하고 있어요...",
  "3D 캐릭터로 변환 중...",
  "털 질감을 입히고 있어요...",
  "거의 다 됐어요!",
];

export default function GeneratingScreen({ photoUri }: GeneratingScreenProps) {
  const [msgIdx, setMsgIdx] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const msgTimer = setInterval(() => {
      setMsgIdx((i) => (i + 1) % messages.length);
    }, 3000);

    const progTimer = setInterval(() => {
      setProgress((p) => Math.min(p + 0.8 + Math.random() * 1.2, 90));
    }, 500);

    return () => {
      clearInterval(msgTimer);
      clearInterval(progTimer);
    };
  }, []);

  return (
    <div className="screen generating-screen">
      <div className="gen-photo-wrap">
        <img src={photoUri} alt="" className="gen-photo" />
        <div className="gen-photo-overlay" />
      </div>

      <div className="gen-content">
        <div className="gen-spinner">
          <svg width="48" height="48" viewBox="0 0 48 48">
            <circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="#e0e5ec"
              strokeWidth="4"
            />
            <circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="#9abee5"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray="80 45"
            >
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="0 24 24"
                to="360 24 24"
                dur="1s"
                repeatCount="indefinite"
              />
            </circle>
          </svg>
        </div>

        <p className="gen-message">{messages[msgIdx]}</p>

        <div className="gen-bar-track">
          <div
            className="gen-bar-fill"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}
