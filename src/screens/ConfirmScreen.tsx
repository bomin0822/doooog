interface ConfirmScreenProps {
  photoUri: string;
  isPaying: boolean;
  onConfirm: () => void;
  onBack: () => void;
}

export default function ConfirmScreen({
  photoUri,
  isPaying,
  onConfirm,
  onBack,
}: ConfirmScreenProps) {
  return (
    <div className="screen confirm-screen">
      <div className="confirm-content">
        <div className="confirm-preview">
          <img src={photoUri} alt="선택한 사진" />
        </div>

        <h2 className="confirm-title">이 사진으로 만들까요?</h2>
        <p className="confirm-desc">
          AI가 사진 속 반려동물을<br />
          귀여운 3D 캐릭터로 변환해요
        </p>
      </div>

      <div className="confirm-bottom">
        <button
          className="btn-primary"
          onClick={onConfirm}
          disabled={isPaying}
        >
          {isPaying ? "결제 중..." : "990원에 캐릭터 만들기"}
        </button>
        <button className="btn-secondary" onClick={onBack} disabled={isPaying}>
          다시 선택
        </button>
      </div>
    </div>
  );
}
