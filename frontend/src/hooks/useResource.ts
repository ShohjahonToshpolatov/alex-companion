import { useCallback, useEffect, useState } from "react";

export function useResource<T>(read: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    read().then((value) => {
      if (active) setData(value);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Request failed.");
    });
    return () => { active = false; };
  }, [read, version]);

  const reload = useCallback(() => {
    setError("");
    setVersion((current) => current + 1);
  }, []);

  return { data, setData, error, reload };
}
