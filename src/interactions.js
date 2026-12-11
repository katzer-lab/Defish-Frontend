import { classLabel } from './classLabels';

export const DEFAULT_FILTERS = { search: '', result: 'all', disease: 'all', minConfidence: 0, sort: 'curated' };

export function confidenceError(value) {
  return value.trim() === '' || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100
    ? 'Enter a confidence from 0 to 100%.' : '';
}

export function selectExamples(items, filters) {
  const search = filters.search.trim().toLowerCase();
  const matches = (item) => item.detections.filter((d) =>
    (filters.result !== 'unhealthy' || d.classification_class !== 'healthy') &&
    (filters.disease === 'all' || d.classification_class === filters.disease) &&
    d.classification_confidence * 100 >= filters.minConfidence);
  const selected = items.filter((item) => {
    const healthy = item.detections.length > 0 && item.detections.every((d) => d.classification_class === 'healthy');
    const searchable = [item.title, ...item.detections.map((d) => classLabel(d.classification_class))].join(' ').toLowerCase();
    return searchable.includes(search) &&
      (filters.result === 'all' || (filters.result === 'healthy' ? healthy : !healthy && item.detections.length > 0)) &&
      matches(item).length > 0;
  });
  const confidence = (item) => Math.max(...matches(item).map((d) => d.classification_confidence));
  return selected.sort((a, b) => {
    if (filters.sort === 'confidence-desc') return confidence(b) - confidence(a);
    if (filters.sort === 'confidence-asc') return confidence(a) - confidence(b);
    if (filters.sort === 'title') return a.title.localeCompare(b.title, 'en');
    return 0;
  });
}

export function validateFeedback(values) {
  const errors = {};
  if (values.name.trim().length < 2 || values.name.trim().length > 80) errors.name = 'Enter a name between 2 and 80 characters.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid email address, such as you@example.com.';
  if (values.message.trim().length < 10 || values.message.trim().length > 2000) errors.message = 'Enter a message between 10 and 2000 characters.';
  return errors;
}
