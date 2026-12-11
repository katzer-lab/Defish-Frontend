import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  ApiError, apiUrl, cancelTask, describeError, describeFailure, isAborted, pollResult, submitPhoto,
} from './api';

const fetchMock = vi.fn();
const reply = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });

const RESULT = { id: '7', diagnosis: 'fin_rot', detections: [] };
const processing = reply({ status: 'processing', task_id: 't1' });
const networkError = () => Object.assign(new Error('Network Error'), { response: undefined });
const httpError = (status, data = {}) => Object.assign(new Error(`status ${status}`), { response: { status, data } });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  // Keep the API contract tests independent of the local development address.
  vi.stubEnv('VITE_API_URL', undefined);
});

describe('apiUrl', () => {
  it('defaults to /api on the page origin and honours VITE_API_URL without a trailing slash', () => {
    expect(apiUrl()).toBe('/api');
    vi.stubEnv('VITE_API_URL', 'http://localhost:8001/');
    expect(apiUrl()).toBe('http://localhost:8001');
  });
});

describe('pollResult', () => {
  it('keeps asking while the task is processing and returns the result', async () => {
    fetchMock
      .mockResolvedValueOnce(processing)
      .mockResolvedValueOnce(processing)
      .mockResolvedValueOnce(reply(RESULT));

    await expect(pollResult('t1', { interval: 1 })).resolves.toEqual(RESULT);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/analyze-result/t1');
  });

  it('returns a canceled task as it is', async () => {
    fetchMock.mockResolvedValueOnce(reply({ status: 'canceled', task_id: 't1' }));
    await expect(pollResult('t1', { interval: 1 })).resolves.toMatchObject({ status: 'canceled' });
  });

  it.each([
    ['ML service unavailable', 'The recognition service is unavailable. Try again later.'],
    ['ML service timed out', 'Recognition took too long. Try again.'],
    ['ML service returned HTTP 500', 'The recognition service returned an error (HTTP 500).'],
    ['Internal error', 'Could not analyse the photo. Try again.'],
  ])('stops at a failed task (%s) with a readable message', async (serverMessage, expected) => {
    fetchMock.mockResolvedValueOnce(reply({ status: 'failed', message: serverMessage, task_id: 't1' }));

    const error = await pollResult('t1', { interval: 1 }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe('failed');
    expect(error.message).toBe(expected);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('pauses between requests also after an error (it used to retry in a tight loop)', async () => {
    vi.useFakeTimers();
    fetchMock.mockRejectedValue(networkError());

    const polling = pollResult('t1').catch((e) => e);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(await polling).toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(5);   // gives up after five failures in a row
  });

  it('gives up after repeated errors with a message for the kind of error', async () => {
    fetchMock.mockRejectedValue(httpError(502));
    const error = await pollResult('t1', { interval: 1 }).catch((e) => e);
    expect(error.kind).toBe('network');
    expect(error.message).toBe('The server is temporarily unavailable. Try again later.');
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('forgives scattered errors: a good answer resets the count', async () => {
    fetchMock
      .mockRejectedValueOnce(networkError()).mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(networkError()).mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce(processing)
      .mockRejectedValueOnce(networkError()).mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce(reply(RESULT));

    await expect(pollResult('t1', { interval: 1 })).resolves.toEqual(RESULT);
  });

  it('times out after the maximum number of attempts', async () => {
    fetchMock.mockResolvedValue(processing);
    const error = await pollResult('t1', { interval: 1, maxAttempts: 4 }).catch((e) => e);
    expect(error.kind).toBe('timeout');
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('stops without further requests when aborted', async () => {
    fetchMock.mockResolvedValue(processing);
    const controller = new AbortController();

    const polling = pollResult('t1', { signal: controller.signal });   // default one-second pause
    await Promise.resolve();
    await Promise.resolve();
    controller.abort();

    const error = await polling.catch((e) => e);
    expect(isAborted(error)).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('pollResult before it starts', () => {
  it('sends no request when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();

    const error = await pollResult('t1', { signal: controller.signal }).catch((e) => e);

    expect(isAborted(error)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('describeError', () => {
  it.each([
    [httpError(413, { detail: 'Image is larger than 10 MB' }), 'File is too large (maximum 10 MB).'],
    [httpError(413), 'File is too large.'],
    [httpError(422), 'The server did not accept the file. Choose an image.'],
    [httpError(500, { detail: 'Task queue error' }), 'The server is temporarily unavailable. Try again later.'],
    [networkError(), 'Could not reach the server. Check your connection.'],
    [httpError(404), 'Could not complete the analysis.'],
  ])('maps %# to a message in the interface language', (error, expected) => {
    expect(describeError(error)).toBe(expected);
  });

  it('describeFailure falls back to a general text', () => {
    expect(describeFailure()).toBe('Could not analyse the photo. Try again.');
  });
});

describe('requests', () => {
  it('submitPhoto sends the file as the form field "image" and returns the answer', async () => {
    fetchMock.mockResolvedValueOnce(reply({ task_id: 't1' }));
    const file = new File(['x'], 'fish.jpg', { type: 'image/jpeg' });
    const signal = new AbortController().signal;

    await expect(submitPhoto(file, { signal })).resolves.toEqual({ task_id: 't1' });

    const [url, options] = fetchMock.mock.calls[0];
    const body = options.body;
    expect(url).toBe('/api/analyze');
    expect(body.get('image')).toBe(file);
    expect(options.method).toBe('POST');
    expect(options.headers).toBeUndefined();
    expect(options.signal.aborted).toBe(false);
  });

  it('cancelTask posts to the cancel route of the task', async () => {
    fetchMock.mockResolvedValueOnce(reply({ status: 'canceled' }));
    await cancelTask('t1');
    expect(fetchMock).toHaveBeenCalledWith('/api/cancel/t1', expect.objectContaining({ method: 'POST' }));
  });
});


describe('fetch transport', () => {
  it('handles a non-JSON HTTP error without losing its status', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503, json: async () => { throw new SyntaxError('HTML error'); } });
    const error = await submitPhoto(new File(['x'], 'fish.jpg')).catch((e) => e);
    expect(describeError(error)).toBe('The server is temporarily unavailable. Try again later.');
  });

  it('propagates cancellation to an in-flight upload', async () => {
    fetchMock.mockImplementation((url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const controller = new AbortController();
    const request = submitPhoto(new File(['x'], 'fish.jpg'), { signal: controller.signal }).catch((e) => e);
    controller.abort();
    expect(isAborted(await request)).toBe(true);
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it('times out a stalled upload and clears the request timer', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation((url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const request = submitPhoto(new File(['x'], 'fish.jpg')).catch((e) => e);
    await vi.advanceTimersByTimeAsync(120000);
    const error = await request;
    expect(isAborted(error)).toBe(false);
    expect(describeError(error)).toBe('The request timed out. Try again.');
    expect(vi.getTimerCount()).toBe(0);
  });
});
