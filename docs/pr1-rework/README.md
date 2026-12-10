# PR1 rework — agreed concept, 10 December 2026

Defish remains a photo-to-fish-to-condition application. The original working frontend is restored locally: upload, API calls, polling/cancel, image preview, per-fish SVG boxes, click-to-crop panel, class labels, confidence, uncertain/top-3 and recommendations. Existing functionality is retained while PR1 adds page structure, navigation, semantic markup and CSS. No production changes are authorized.

## Decisions
- Separate home page: purpose, Analyze link and six curated examples.
- Existing analysis screen on a separate Analyze page, with its working API and per-fish result flow.
- A public catalogue of prepared example analyses, at least 12 entries. This catalogue does not automatically publish user uploads.
- A detailed example displays its photograph, actual detector boxes and per-fish predictions.
- Contacts with placeholders and a feedback-form layout.
- English interface, existing logo, blue/purple palette. Manrope was selected after comparing three fonts on the same mockup.
- Only PR1 additions. No new authentication, persistent user journal, API routes or deployment work. Earlier functionality is not removed to make the application static.

## Photographs and inference
New public Wikimedia Commons photos were downloaded and passed through the existing local detector and classifier using their real model files. `sources.json` records author, source URL and licence. `photos/` contains the exact images used; `results/` contains unedited predictions and photo hashes. One source was rate limited and not downloaded; not all candidate photos were selected.

`selected.json` contains 15 visually selected examples. Home candidates: example-01, example-02, example-04, example-07, example-08 and example-09. Selection checks fish localization and image usability. The predicted class is not an expert ground-truth diagnosis. Low-confidence results keep the original `uncertain` flag; confidences, labels and coordinates are not manually corrected.

`model-manifest.json` records model and inference-source hashes. The local offline runner `analyze.py` calls the repository's existing loaders and image helpers with detector 960 px / confidence 0.25 / NMS 0.45, classifier mirror TTA enabled and one crop per call. Four CPU threads limit local resource use; models and preprocessing were not changed.

Run from this directory: `python3 analyze.py`. It expects a sibling Defish-inference checkout and installed dependencies; set DEFISH_INFERENCE_DIR if that checkout lives elsewhere. It skips already recorded results; to recompute, move the result files to a backup directory first. Model weights are not copied here.

## Restoration checks
44 existing frontend tests passed locally, including boxes/scaling, panel crop, classes, confidence, uncertain/top-3, API request contract and polling/error handling. Vite build and ESLint passed. Unit API calls are mocked; example-photo inference uses real local models. No SSH, remote production API calls, deployment or server rollback were performed.

The rejected static-journal implementation is preserved at archive/pr1-rejected-20261210. The rejected coursework report and ZIP are preserved separately in the VvIT archive. The completed PR1 revision uses Manrope, retains the live analyzer and contains 15 real model-output examples. Final deliverables are in VvIT/ПР1; 45 frontend tests pass.
