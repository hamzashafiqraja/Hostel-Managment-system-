import { useCallback, useEffect, useState } from "react";
import api, { errMsg } from "../api/client";
import { useToast } from "../context/ToastContext";

// Loads data from an endpoint and exposes reload(). Pass a null path to skip.
export function useFetch(path, params) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(!!path);
  const [error, setError] = useState(null);
  const key = JSON.stringify(params || {});
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    setError(null);
    try { setData((await api.get(path, { params })).data); }
    catch (e) { setError(errMsg(e)); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, key]);
  useEffect(() => { load(); }, [load]);
  // Treat "path set but nothing loaded yet" as loading so dependent queries never render with null data.
  return { data, loading: loading || (!!path && data === null && !error), error, reload: load, setData };
}

// Wraps a mutation: toasts success / error and returns the result (or null on failure).
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (fn, successMsg) => {
    setBusy(true);
    try {
      const r = await fn();
      if (successMsg) toast.success(successMsg);
      return r ?? true;
    } catch (e) {
      toast.error(errMsg(e));
      return null;
    } finally { setBusy(false); }
  };
  return { run, busy };
}
