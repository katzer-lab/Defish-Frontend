import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, confidenceError, selectExamples, validateFeedback } from './interactions';

const fish = (code, confidence) => ({ classification_class: code, classification_confidence: confidence });
const mixed = { title: 'Mixed tank', detections: [fish('healthy', 0.99), fish('fin_rot', 0.62)] };
const healthy = { title: 'Betta', detections: [fish('healthy', 0.9)] };
const sick = { title: 'Discus', detections: [fish('fin_rot', 0.8)] };
const items = [mixed, healthy, sick];
const select = (overrides) => selectExamples(items, { ...DEFAULT_FILTERS, ...overrides });

describe('catalogue rules', () => {
  it('treats a mixed photo as unhealthy and checks the confidence on the matching sick fish', () => {
    expect(select({ result: 'healthy' })).toEqual([healthy]);
    expect(select({ result: 'unhealthy' })).toEqual([mixed, sick]);
    expect(select({ result: 'unhealthy', disease: 'fin_rot', minConfidence: 75 })).toEqual([sick]);
    expect(select({ result: 'unhealthy', minConfidence: 75 })).toEqual([sick]);
    expect(selectExamples([{ title: 'Empty', detections: [] }], DEFAULT_FILTERS)).toEqual([]);
  });
  it('searches names and class labels without case sensitivity and sorts by matching confidence', () => {
    expect(select({ search: '  FIN ROT  ', sort: 'confidence-desc', result: 'unhealthy' })).toEqual([sick, mixed]);
    expect(select({ sort: 'title' })).toEqual([healthy, sick, mixed]);
    expect(items).toEqual([mixed, healthy, sick]);
  });
  it('accepts inclusive confidence boundaries and rejects invalid input', () => {
    for (const value of ['0', '100', '75.5']) expect(confidenceError(value)).toBe('');
    for (const value of ['', ' ', '-1', '101', 'NaN', 'Infinity']) expect(confidenceError(value)).not.toBe('');
  });
});

it('validates trimmed feedback fields and both length limits', () => {
  expect(Object.keys(validateFeedback({ name: ' ', email: 'wrong', message: 'short' }))).toEqual(['name', 'email', 'message']);
  expect(validateFeedback({ name: ' Alice ', email: ' alice@example.com ', message: 'A question about fish.' })).toEqual({});
  expect(Object.keys(validateFeedback({ name: 'A'.repeat(81), email: 'a@example.com', message: 'x'.repeat(2001) }))).toEqual(['name', 'message']);
});
