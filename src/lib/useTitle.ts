import { useEffect } from "react";

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title === "Fireside" ? "Fireside" : `${title} · Fireside`;
  }, [title]);
}
