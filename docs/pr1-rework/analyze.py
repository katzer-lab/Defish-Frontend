from pathlib import Path
import sys,json,time,hashlib,os
os.environ.setdefault('MPLCONFIGDIR','/tmp/defish-pr1-rework/mpl')
inference_repo=Path(os.environ.get('DEFISH_INFERENCE_DIR',Path(__file__).resolve().parent.parents[2]/'Defish-inference'))
sys.path.insert(0,str(inference_repo))
import cv2,numpy as np,onnxruntime as ort
# Bound CPU usage in this local offline batch; all model settings and preprocessing remain the repository defaults.
actual_session=ort.InferenceSession
def local_session(*args,**kwargs):
 opts=ort.SessionOptions();opts.intra_op_num_threads=4;opts.inter_op_num_threads=1
 kwargs['sess_options']=opts
 return actual_session(*args,**kwargs)
ort.InferenceSession=local_session
from core.model_loader import load_detector,load_classifier
from utils.img import letterbox_resize,unletterbox_bbox,crop_by_bbox
r=Path(__file__).resolve().parent;m=inference_repo/'models'
detector=load_detector(str(m));classifier=load_classifier(str(m),tta=True,chunk_size=1)
manifest={'run_date':'2026-12-10','method':'Offline use of existing load_detector/load_classifier and image helpers; same preprocessing, detector thresholds, classifier TTA and chunk size as /analyze. No model changes.','threads':4,'models':{str(p.relative_to(m)):hashlib.sha256(p.read_bytes()).hexdigest()for p in m.rglob('*')if p.is_file()and '.bak'not in p.name}}
(r/'model-manifest.json').write_text(json.dumps(manifest,indent=2))
for src in json.loads((r/'sources.json').read_text()):
 p=r/'photos'/(src['id']+'.jpg');out=r/'results'/(src['id']+'.json')
 if not p.exists()or out.exists():continue
 image=cv2.imread(str(p))
 if image is None:continue
 start=time.monotonic();lb,meta=letterbox_resize(image,960);raw=detector.predict_image(lb);boxes=[];crops=[]
 for det in raw:
  box=unletterbox_bbox(det['bbox'],meta);crop=crop_by_bbox(image,box)
  if crop is not None:boxes.append((box,det['confidence']));crops.append(crop)
 classifications=classifier.predict_batch(crops);results=[]
 for (box,detconf),c in zip(boxes,classifications):
  results.append({'bbox':box,'det_confidence':float(detconf),'class':c['label'],'class_confidence':c['confidence'],'uncertain':c['uncertain'],'top3':c['top3']})
 payload={'source':src,'image_width':image.shape[1],'image_height':image.shape[0],'photo_sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'elapsed_seconds':round(time.monotonic()-start,3),'detections':results}
 out.write_text(json.dumps(payload,ensure_ascii=False,indent=2));print(json.dumps({'id':src['id'],'detections':len(results),'classes':[x['class']for x in results],'seconds':payload['elapsed_seconds']}),flush=True)
