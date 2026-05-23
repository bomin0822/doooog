import { useState, useCallback } from "react";

const SKU = "doooog_character_gen_990";

export function useIAP() {
  const [isPaying, setIsPaying] = useState(false);

  const purchase = useCallback(
    (
      onSuccess: (orderId: string) => void,
      onError: (error: unknown) => void,
    ) => {
      // Dynamic import for Toss IAP SDK (only available in Toss runtime)
      import("@apps-in-toss/web-framework")
        .then(({ IAP }) => {
          if (!IAP?.createOneTimePurchaseOrder) {
            throw new Error("IAP not available");
          }

          setIsPaying(true);

          const cleanup = IAP.createOneTimePurchaseOrder({
            options: {
              sku: SKU,
              processProductGrant: async () => true,
            },
            onEvent: (event: any) => {
              setIsPaying(false);
              if (event.type === "success") {
                onSuccess(event.data.orderId);
              }
              cleanup?.();
            },
            onError: (error: any) => {
              setIsPaying(false);
              onError(error);
              cleanup?.();
            },
          });
        })
        .catch(() => {
          // Dev fallback: skip payment in browser
          console.log("[DEV] IAP not available, skipping payment");
          onSuccess("dev-order-" + Date.now());
        });
    },
    [],
  );

  return { purchase, isPaying };
}
