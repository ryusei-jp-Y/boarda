"use client";

import { useEffect, useMemo, useState } from "react";

export function useCountdown(nextEditableAt: string | null, clockOffsetMs = 0) {
  const [now, setNow] = useState(() => Date.now() + clockOffsetMs);

  useEffect(() => {
    setNow(Date.now() + clockOffsetMs);
    if (!nextEditableAt) {
      return;
    }

    const timerId = window.setInterval(() => {
      setNow(Date.now() + clockOffsetMs);
    }, 1000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        setNow(Date.now() + clockOffsetMs);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(timerId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [clockOffsetMs, nextEditableAt]);

  return useMemo(() => {
    if (!nextEditableAt) {
      return 0;
    }

    return Math.max(
      0,
      Math.ceil((new Date(nextEditableAt).getTime() - now) / 1000),
    );
  }, [nextEditableAt, now]);
}
