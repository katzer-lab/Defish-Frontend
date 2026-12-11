import { useEffect, useState } from 'react';
import { requestJSON } from './api';

export default function useRemote(path, { initialData = null, quiet401 = false } = {}) {
  const [attempt, setAttempt] = useState(0);
  const key = path ? `${path}:${attempt}` : null;
  const [state, setState] = useState({ key: initialData !== null ? key : null, data: initialData, error: '' });
  useEffect(() => {
    if (!path || initialData !== null) return;
    const controller = new AbortController();
    requestJSON(path, { signal: controller.signal }).then((data) => {
      setState({ key, data, error: '' });
    }).catch((failure) => {
      if (controller.signal.aborted) return;
      const error = quiet401 && failure.response?.status === 401 ? '' : typeof failure.response?.data?.detail === 'string' ? failure.response.data.detail : 'Could not load data. Check your connection and try again.';
      setState({ key, data: null, error });
    });
    return () => controller.abort();
  }, [path, initialData, quiet401, key]);
  return { data: state.key === key ? state.data : initialData, error: state.key === key ? state.error : '', loading: !!path && initialData === null && state.key !== key, reload: () => setAttempt((n) => n + 1) };
}
