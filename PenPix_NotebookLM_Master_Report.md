# PenPix — Sketch to Solid UI

**Complete Step-by-Step Project Report, Technology Guide & Evaluation Results**  
**Course:** Human-AI Interaction (HAI)  
**Live Deployed Website:** https://penpix-xxku.onrender.com

---

## 1. Project Idea and Problem Statement
Whenever students, designers, or developers start building a website, they rarely open a code editor first. Instead, they grab a pen and notebook paper and sketch boxes, headings, upload areas, and buttons in two minutes. However, turning that rough paper drawing into clean HTML and CSS code takes much longer and requires repetitive frontend work.
PenPix (originally started under the DrawX prototype and rebranded to PenPix: Sketch to Solid UI) solves this problem. A registered user takes a phone photo of a hand-drawn UI sketch, uploads it to PenPix, and within seconds the system detects the orientation, identifies the UI components, reads the handwritten labels inside them, generates clean HTML5 and Tailwind CSS code, shows a live interactive webpage right on the screen, saves the design to their cloud history, and exports everything as a .zip file.

## 2. Human-AI Interaction (HAI) Principles Applied in PenPix
PenPix was designed from the ground up around Human-AI Interaction (HAI) course concepts so the AI works as a helpful, controllable partner rather than a rigid black box. First, the system applies Mixed-Initiative Interaction, splitting the job according to what humans and AI each do best. The human focuses on creative layout thinking using natural pen and paper, while the AI automates component detection, handwriting recognition, and boilerplate Tailwind CSS code generation.
Second, PenPix applies Setting Clear Expectations and User Control Over AI Uncertainty. On the home screen, the upload area clearly communicates supported image formats (JPG, PNG, WEBP) and sets realistic expectations for hand-drawn sketches. Because computer vision detectors are probabilistic and can miss faint pencil or pen strokes, we give the user a Confidence slider (ranging from 0.10 to 0.80, with a default of 0.20) along with an OCR Mode selector (Auto, Gemini Vision only, or Local EasyOCR only). This gives users direct control over sensitivity, speed, and offline privacy.
Third, PenPix demonstrates Graceful Degradation and Error Recovery. Real users frequently take sideways phone photos or accidentally select the wrong file. PenPix runs automatic orientation correction before detection and offers a Cancel button right after image selection as well as during the loading transition. Behind the scenes, if cloud Gemini OCR hits rate limits or goes offline, the pipeline smoothly falls back to Local EasyOCR; if code polishing fails, a rule-based deterministic layout builder still creates valid HTML; and if Neon cloud database is blocked by a local firewall, the app safely falls back to local SQLite.
Finally, PenPix supports Progressive Feedback, Trust, and Output Ownership. Instead of freezing on a blank screen during AI inference, an animated wireframe drawing screen cycles clear stage messages so users know what the system is doing. On the result page, users immediately interact with the live generated UI inside an embedded preview frame, copy simple commented code, and export their own files in a ZIP archive. User registration and Neon PostgreSQL storage protect privacy by isolating each user's Past Records.

## 3. Every Technology We Used, What It Does, and Why We Chose It
Every library, model, and cloud tool in PenPix was chosen for a specific technical reason. The table below explains each technology, what job it performs, and why we selected it:

| Technology / File | What It Does in PenPix | Why We Used It |
| --- | --- | --- |
| Python 3 & Flask (app.py) | Runs the web server, handles login routes, file uploads, AI orchestration, and ZIP export. | Python natively hosts PyTorch, Pillow, and Gemini SDK; Flask keeps routing simple and modular without heavy boilerplate. |
| Gunicorn (gunicorn) | Production WSGI server running on Render (--workers 1 --threads 4). | Flask's built-in server is only for local testing. Single-worker multi-threaded Gunicorn avoids loading duplicate model copies in RAM while serving multiple users. |
| YOLOv8 Nano (ultralytics / best.pt) | Detects bounding boxes for 6 UI classes (button, heading, text, image, input, card) in ~60 ms on CPU. | At only 6.5 MB (3.13M parameters, 8.6 GFLOPs), YOLOv8 Nano is fast enough for live web inference on ordinary CPUs without needing an expensive GPU. |
| Google Gemini Flash Lite (google-genai) | Reads messy handwriting, recovers missed elements, detects sideways orientation, and generates clean Tailwind HTML. | Shape-only object detectors like YOLO cannot read handwritten words inside boxes. Gemini Flash Lite reads handwriting accurately in ~1.5s-4.5s and handles CLOUD_LITE mode. |
| EasyOCR (easyocr) | Local offline handwriting recognizer inside step5_sketch_to_ui.py. | Removes single-point dependency on cloud APIs: if internet is unavailable or Gemini quota runs out, EasyOCR reads cropped boxes and full-page text offline. |
| Pillow (PIL) | Fixes camera EXIF orientation, resizes oversized uploads (max 1400px), crops/upscales OCR regions, and draws preview boxes. | Lightweight image toolkit needed for fast preprocessing and Python 3.15 compatibility (including a Pillow skimage.io shim for EasyOCR). |
| HTML5 + Tailwind CSS CDN | Powers the final generated webpage code returned to the user. | Generates clean, modern, responsive layouts in ~70-150 lines of readable HTML that works immediately in any browser with zero build step. |
| Custom Dark Frontend (HTML/CSS/JS) | Provides the Auth gate, interactive dot-grid cursor glow, drag-drop upload + Cancel, wireframe loading animation, and live iframe results. | Gives full UI control over responsiveness, single-accent warm orange branding, and unified live interactive output. |
| Werkzeug + Authlib (Google OAuth 2.0) | Hashes email/password credentials securely and handles Continue with Google sign-in. | Protects uploads so only registered users can run sketches and preserves private Past Records per user. |
| Neon PostgreSQL + pg8000 (db.py) | Stores registered users and every past project's HTML, component JSON, and UI preview in serverless cloud Postgres. | Cloud hosts reset local disk files on restart. Storing outputs in Neon keeps Past Records permanent; pg8000 is pure Python and needs no C compiler. |
| Local SQLite (penpix_users.db) | Automatic local database fallback when DATABASE_URL is absent or unreachable. | Ensures PenPix runs offline on restricted campus/local networks without crashing. |
| Render Free Tier (CLOUD_LITE=1) | Hosts the live website publicly at https://penpix-xxku.onrender.com. | Render gives free HTTPS hosting from GitHub with 512 MB RAM. Setting CLOUD_LITE=1 via requirements-render.txt skips loading heavy PyTorch in RAM and keeps memory ~120 MB. |


## 4. What We Built Step by Step (From Raw Data to Live Website)

### Step 1 — Inspecting the Raw Dataset (step1_inspect_dataset.py)
We began with the Stanford sketch2code dataset (484 HTML webpages paired with 731 sketches). Step 1 counted images, checked resolutions (comparing 1280px website screenshots against 600px sketches), and scanned HTML tags (button, input, img, h1-h4, p, label) to see which UI components actually existed.

### Step 2 — Cleaning Annotations & Fixing Class Bias (step2_annotate_sketches.py)
Raw connected-component masks had serious noise: tiny bullet dots were mislabeled as headings, huge outer page borders were labeled as fake full-page images, and multi-line paragraphs were split into dozens of tiny boxes. In Step 2, we filtered out outer border boxes (>50% page height), dropped tiny dot noise (w < 38 and h < 38), clustered adjacent wavy lines into single paragraph blocks, applied Non-Maximum Suppression (NMS) to remove duplicate overlapping boxes, and expanded from 5 classes to 6 UI classes (adding the 'card' class).

### Step 3 — Closing the Digital-vs-Paper Domain Gap (step3_prepare_yolo_dataset.py)
Our first baseline 5-class model scored only 27.0% mAP50 overall and struggled on buttons (11.6% recall) and inputs (only 56 boxes in the whole dataset). Worse, when tested on a real student sketch drawn in blue pen on lined notebook paper, it missed elements because Stanford sketches are clean gray digital squiggles on white backgrounds. To fix this Domain Gap, we merged Stanford sketch2code with Roboflow WireframesMerged (which came as 1200x416 component icon strips, so we extracted individual Button, Card, and Image crops and composed full-page wireframes), added handwritten-font inputs and headings, and wrote render_paper_style() to generate realistic horizontal ruled notebook lines, pen ink variation, and room lighting shadows.
All bounding boxes were normalized into [0.0, 1.0] YOLO coordinates and split strictly by Webpage ID so no page leaked across splits: 1,135 training images, 190 validation images, and 186 unseen test images (1,511 total images and 18,486 labeled boxes across 6 classes).

### Step 4 — Training & Evaluating YOLOv8 Nano (step4_train_model.py & step4_verify_model.py)
We trained YOLOv8 Nano (yolov8n.pt) for 50 max epochs at 640px image size and batch size 8 using camera-realistic augmentations: 10-degree rotation, shear 4.0, perspective 0.0005, HSV ink hue/saturation/brightness shifts, rectangular aspect preservation, and mosaic=0.0 (disabled so document UI layout stays intact). Early stopping concluded cleanly at Epoch 45, saving the 6.5 MB best.pt weights.

### Step 5 — Building the Hybrid AI + Dual OCR Engine (step5_sketch_to_ui.py)
Because YOLO detects boxes rather than handwritten words, Step 5 connects vision detection with OCR and HTML generation. During testing on Python 3.15 on Windows, we solved three real engineering issues: (1) created a Pillow-based skimage.io shim so EasyOCR installs and runs without needing C++ build tools for scikit-image; (2) solved 5-minute API hangs caused by overloaded Gemini 3.8/3.5-flash endpoints by prioritizing fast gemini-3.5-flash-lite and gemini-3.1-flash-lite models (0.4s-1.0s ping latency) with a 20-second HTTP timeout; and (3) added auto_orient_sketch() to automatically rotate sideways phone photos upright (increasing detections on a sideways test sketch from 2 boxes to 8–12 components).

### Step 6 — Building the PenPix Web App, Neon Storage & Render Deployment (app.py, db.py)
Finally, we replaced the early Gradio prototype with a full-stack Flask web app branded as PenPix. We built an authentication gate (Email/Password + Google OAuth), a dark dot-grid interface with a 95px white cursor glow, an animated wireframe transition screen, a unified interactive result frame with clean HTML code and ZIP export, and Neon PostgreSQL cloud persistence. When deploying publicly, Netlify cannot run continuous PyTorch servers and Hugging Face Docker Spaces required a paid plan, so we chose Render Free Tier and added CLOUD_LITE=1 mode with requirements-render.txt so PenPix runs smoothly at https://penpix-xxku.onrender.com within 512 MB RAM.

## 5. Complete Model Training Results, Loss Progression, and Evaluation Metrics

### 5.1 Training & Validation Loss Progression (45 Epochs)
Over 45 epochs (2,000+ iterations on CPU), all three YOLO loss components converged smoothly while precision, recall, and mAP50 climbed sharply:

| Epoch | Train Box Loss | Train Cls Loss | Train DFL Loss | Val Box Loss | Val Cls Loss | Val Precision | Val Recall | Val mAP50 | Val mAP50-95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Epoch 1 | 1.677 | 3.234 | 1.461 | 1.681 | 6.815 | 21.8% | 21.8% | 6.1% | 2.5% |
| Epoch 8 | 1.284 | 1.672 | 1.182 | 1.414 | 1.548 | 69.9% | 65.8% | 68.7% | 40.8% |
| Epoch 16 | 1.114 | 1.366 | 1.093 | 1.141 | 1.324 | 78.7% | 71.8% | 75.7% | 49.3% |
| Epoch 30 | 0.888 | 1.070 | 1.001 | 1.019 | 1.152 | 78.1% | 76.1% | 78.8% | 59.4% (Peak) |
| Epoch 33 | 0.919 | 1.010 | 1.009 | 1.108 | 1.087 | 82.3% | 76.6% | 80.9% (Peak) | 52.2% |
| Epoch 45 (Final) | 0.707 | 0.804 | 0.936 | 0.978 | 1.054 | 82.8% | 76.1% | 80.0% | 57.2% |


### 5.2 Unseen Test Set Evaluation (186 Images, 2,109 UI Instances)
Evaluated on 186 completely unseen test images using step4_verify_model.py --eval, the fused YOLOv8 Nano model (73 layers, 3,133,922 parameters, 8.6 GFLOPs) achieved 80.3% Precision, 70.2% Recall, 76.2% overall mAP50 (up from 27.0% baseline), and 56.0% mAP50-95 at 60.4 ms inference time per sketch on CPU:

| UI Class | Test Images | Test Instances | Precision | Recall | mAP50 | mAP50-95 |
| --- | --- | --- | --- | --- | --- | --- |
| All Classes (Overall) | 186 | 2,109 | 80.3% | 70.2% | 76.2% | 56.0% |
| card | 80 | 358 | 96.1% | 95.7% | 98.7% | 87.2% |
| input | 42 | 69 | 100.0% | 82.6% | 92.9% | 72.0% |
| button | 119 | 307 | 98.4% | 61.4% | 76.2% | 58.6% |
| heading | 165 | 431 | 75.1% | 64.7% | 73.8% | 39.7% |
| text | 172 | 658 | 51.5% | 64.9% | 59.1% | 35.4% |
| image | 107 | 286 | 60.6% | 51.7% | 56.5% | 43.0% |


### 5.3 Real Notebook Sketch End-to-End Benchmark
On a real rotated phone photo of a PenPix notebook sketch (305x486 sideways PNG), auto-orientation rotated the sketch upright (90 degrees -> 486x305). Local YOLO ran in 0.05s (finding 6 boxes), Gemini Flash Lite Dual OCR read handwriting and recovered missed elements in 8.10s (12 total components including PenPix, Dashboard, Past Records, Upload Your Design., model OCR, and upload), and clean 99-line Tailwind HTML was generated in 5.54s. In CLOUD_LITE=1 mode on Render, full orientation (2.85s), Gemini Vision detection (1.55s, 7 components), and 88-line HTML generation (4.12s) completed in ~8.5 seconds total.

## 6. Model Graphs, Confusion Matrix, and Visual Predictions

### Training & Validation Loss and Accuracy Curves (45 Epochs)
*(Embedded chart in Word report: `results.png`)*

### Validation Batch Predictions Sample (val_batch0_pred.jpg)
*(Embedded chart in Word report: `val_batch0_pred.jpg`)*

### Test Evaluation Normalized Confusion Matrix (186 Unseen Sketches)
*(Embedded chart in Word report: `confusion_matrix_normalized.png`)*

### Test Precision-Recall Curve (BoxPR_curve.png)
*(Embedded chart in Word report: `BoxPR_curve.png`)*

### Test F1-Confidence Curve (BoxF1_curve.png)
*(Embedded chart in Word report: `BoxF1_curve.png`)*

## 7. Conclusion and Future Scope
PenPix delivers a complete, deployed Human-AI Interaction system that converts everyday hand-drawn paper sketches into live interactive websites. By uniting custom YOLOv8 detection (76.2% test mAP50), Dual OCR (Gemini Flash Lite + offline EasyOCR), human-centered controls (confidence slider, mode selection, cancelation, live preview, ZIP export), and Neon PostgreSQL persistence hosted on Render (https://penpix-xxku.onrender.com), PenPix bridges paper creativity and production frontend code.
- **Multi-Page Sketch Linking: **Connect multiple uploaded sketches into multi-page navigation flows.
- **Framework Code Export: **Generate React or Vue components alongside standalone HTML + Tailwind CSS.
- **Shared Team Workspaces: **Allow project teams to collaborate on and review sketch conversions together.
