# PenPix — Sketch to Solid UI

**Course:** Human-AI Interaction (HAI)  
**Live Deployed Website:** https://penpix-xxku.onrender.com

---

## 1. Introduction and Why We Built PenPix

When we start building any website or app in college, we almost never open a code editor right away. Instead, we take a pen and a piece of notebook paper and draw quick boxes for where the logo, menu, upload area, and buttons should go. Drawing an idea on paper takes only two minutes, but turning that same drawing into clean HTML and CSS code by hand takes a lot of boring, repetitive work.

That is why we created PenPix, which started as our DrawX prototype and grew into our finished web application called PenPix — Sketch to Solid UI. The main goal of PenPix is to bridge the gap between rough paper sketches and working frontend websites using Human-AI Interaction and Computer Vision. A user simply signs into PenPix, snaps a phone photo of their hand-drawn wireframe, and uploads it. In just a few seconds, PenPix checks if the photo is sideways, finds all the UI parts, reads the handwritten words inside them, writes simple and readable HTML and Tailwind CSS code, shows a live interactive webpage right inside the browser, saves the work in the user's cloud history, and lets them export the whole design as a ZIP file.


## 2. Human-AI Interaction (HAI) Concepts Used in PenPix

Because this is a Human-AI Interaction project, we did not want the AI to act like a confusing black box that either works magically or fails silently. First, PenPix follows Mixed-Initiative Interaction, which means both the human and the AI do the work they are naturally best at. Humans are great at creative thinking and sketching layouts freely with a pen, while the AI is great at repetitive technical tasks like detecting box shapes, reading handwriting, and writing responsive Tailwind CSS layout code.

Second, we designed the interface around Setting Clear Expectations and Giving the User Control over AI uncertainty. On the upload screen, PenPix clearly tells the user what file formats are supported and that hand-drawn sketches work best. Because AI detectors are never 100 percent certain about light pen or pencil lines, we added a Confidence slider from 0.10 to 0.80, set to 0.20 by default. If a user draws lightly with a pencil, a lower confidence like 0.20 catches everything; if there is paper clutter, they can slide it higher. We also added an OCR Mode menu so the user can choose between fast cloud Gemini Vision, Auto mode, or completely offline Local EasyOCR.

Third, PenPix uses Graceful Degradation and Error Recovery so small real-world problems never crash the experience. People often take phone photos sideways or accidentally pick the wrong picture. PenPix fixes sideways photos automatically before detection, and provides a Cancel button right after picking an image as well as during loading so the user can stop and fix a mistake anytime. Behind the scenes, if the Gemini cloud API goes offline or hits rate limits, PenPix automatically switches to Local EasyOCR. If the Neon cloud database is blocked by a strict campus Wi-Fi network, the app safely falls back to local SQLite instead of throwing an error.

Finally, PenPix cares about User Feedback, Privacy, and Output Ownership. While the AI processes the sketch for a few seconds, an animated wireframe drawing screen cycles through status updates so the user knows the system is actively working. On the result page, the user can immediately click and test the live generated UI right on screen, read and copy the clean commented HTML code below it, and download the project in a ZIP bundle so they fully own the code. Requiring users to register and sign in also protects privacy by keeping every person's Past Records separate.


## 3. Technologies We Used and Why We Chose Each One


### Backend Server — Python, Flask, and Gunicorn

We built our backend in Python using the Flask framework inside app.py, and deployed it with Gunicorn. We chose Python because almost all computer vision and AI tools—including PyTorch, Ultralytics YOLOv8, Pillow, EasyOCR, and Google's Gemini SDK—run natively in Python. Flask was the best web framework for us because it is simple, lightweight, and gave us full control over custom HTML pages, file uploads, login protection, and ZIP creation, unlike rigid all-in-one UI tools like Gradio which limited our custom dark dot-grid design. On the live Render server, we replaced Flask's built-in development server with Gunicorn using one worker and four threads so multiple users can be served safely without loading duplicate copies of heavy models into memory.


### UI Component Detection — YOLOv8 Nano and Pillow

For spotting UI shapes on paper locally, we chose Ultralytics YOLOv8 Nano (yolov8n.pt), which trained down into a compact 6.5 MB file called best.pt containing 73 layers and 3.13 million parameters. We picked the Nano version instead of larger YOLO models because it runs very fast on a normal laptop CPU without needing an expensive graphics card, taking only about 60 milliseconds per sketch. Alongside YOLO, we used the Pillow image library (PIL) to read camera EXIF rotation tags, shrink huge phone photos down to a clean maximum of 1400 pixels for faster processing, crop individual boxes for OCR, and draw labels.


### Dual OCR Engine — Google Gemini Flash Lite and Local EasyOCR

A big limitation of object detectors like YOLO is that they only know shapes—for example, YOLO can say 'this rectangle is a button,' but it cannot read the word 'Login' or 'Upload' written inside it. To solve that, we built a Dual OCR system inside step5_sketch_to_ui.py. Our primary engine uses Google Gemini Flash Lite (gemini-3.5-flash-lite and gemini-3.1-flash-lite) because multimodal vision models read messy student handwriting accurately in just 1 to 4 seconds and can also spot any UI boxes YOLO missed. When we first tried larger models like gemini-2.5-flash and gemini-3.8-flash, they returned 404 or hung for up to 5 minutes on 503/504 errors, so switching to Flash Lite with a 20-second timeout made the app dramatically faster. As a backup, we integrated Local EasyOCR so PenPix still works offline with zero API limits. On Windows Python 3.15, scikit-image could not compile without C++ Build Tools, so we wrote a small Pillow shim in Python that lets EasyOCR read our cropped boxes cleanly.


### Generated Code and Live Frontend Interface

For the output webpage that PenPix creates, we chose plain HTML5 combined with the Tailwind CSS CDN. We chose Tailwind CSS instead of React or complex multi-file CSS setups because Tailwind packs clean, responsive styling directly into one simple HTML file of roughly 70 to 150 lines. A student can read every line, copy it, or open index.html in any browser immediately with zero installation. For PenPix's own web interface, we used clean HTML, CSS, and vanilla JavaScript with a dark dot-grid background, a subtle 95-pixel white glow that follows the mouse cursor, a single warm-orange color across all buttons matching our custom PenPix pencil logo, upload previews with a Cancel button, and an embedded iframe that lets users view and click their generated UI immediately.


### User Authentication, Neon PostgreSQL Database, and Render Hosting

To make sure only registered users can upload sketches and keep their Past Records, we added both Email/Password accounts using Werkzeug password hashing and Google Sign-In using Authlib OAuth 2.0. For storing user data and past designs in the cloud, we chose Neon PostgreSQL connected via pg8000, a pure-Python Postgres driver that installs cleanly without C compiler dependencies. Cloud servers wipe local folders whenever they sleep or restart, so db.py stores the generated HTML code, detected component JSON, and UI preview right inside Neon and restores them automatically whenever a user opens an old project. We originally tested Netlify (which cannot run continuous Python AI servers) and Hugging Face Spaces (whose Docker SDK was locked behind a paid plan), so we deployed for free on Render at https://penpix-xxku.onrender.com. Because Render's free tier allows 512 MB RAM and PyTorch plus YOLO need more than that, we engineered a lightweight CLOUD_LITE=1 mode with requirements-render.txt that lets Gemini Flash Lite handle orientation, detection, OCR, and HTML generation under ~120 MB RAM, while our local setup continues using the full trained YOLOv8 plus EasyOCR pipeline.


## 4. Step-by-Step What We Built From Start to Finish


### Step 1 — Inspecting the Stanford Sketch2Code Dataset (step1_inspect_dataset.py)

We started by exploring the raw Stanford sketch2code dataset to see what data we had. Our script counted 484 webpage HTML files paired with 731 sketch images, checked image dimensions (comparing 1280-pixel rendered webpages against 600-pixel sketches), and scanned HTML tags like button, input, img, h1 through h4, p, and label to understand which UI elements appeared most often.


### Step 2 — Cleaning Noisy Annotations (step2_annotate_sketches.py)

When we first converted raw sketch contours into boxes, we found major mistakes: tiny bullet dots were being labeled as headings, huge outer page rectangles were mislabeled as giant images, and multi-line paragraphs were broken into dozens of separate strips. In Step 2, we filtered out full-page borders spanning more than 50 percent of the height, removed small dot noise under 38 by 38 pixels, grouped nearby wavy lines into clean paragraph blocks, removed overlapping duplicates using Non-Maximum Suppression, and expanded our labels to six UI classes: button, heading, text, image, input, and card.


### Step 3 — Solving the Digital-vs-Paper Domain Gap (step3_prepare_yolo_dataset.py)

Our early 5-class model scored only 27.0 percent mAP50 overall and struggled badly on buttons (11.6 percent recall) and inputs (only 56 examples existed in the whole Stanford dataset). Even worse, when we tested it on a real photo of a student's blue-pen drawing on ruled notebook paper, it missed almost everything because the model had only seen clean digital squiggles on white backgrounds. To bridge this Domain Gap, we downloaded Roboflow's WireframesMerged dataset, discovered its images were 1200x416 horizontal icon strips rather than full pages, extracted clean button, card, and image crops from them, and composed realistic full-page wireframes mixed with handwriting-style headings and input fields. We also built a render_paper_style() function that draws ruled notebook lines, pen ink colors, and soft lighting shadows. Finally, we split all data strictly by webpage ID so there was zero data leakage, producing 1,135 training images, 190 validation images, and 186 unseen test images—a clean dataset of 1,511 images and 18,486 labeled boxes.


### Step 4 — Training YOLOv8 Nano with Camera Augmentations (step4_train_model.py)

We trained YOLOv8 Nano at 640px resolution and batch size 8 for up to 50 epochs on CPU, adding real phone-camera augmentations including 10-degree rotation, shear distortion, 3D perspective warp, ink color hue shifts, and paper brightness variations while disabling mosaic augmentation so page layouts stayed realistic. Early stopping finished training cleanly at Epoch 45 and saved the best checkpoint weights in best.pt.


### Step 5 — Adding Auto-Orientation, Dual OCR, and Live Web Studio (step5_sketch_to_ui.py & app.py)

After training, we tested real phone photos and discovered another important issue: photos taken vertically on phones were often rotated 90 degrees sideways, causing YOLO to detect only one or two wrong boxes. We added auto_orient_sketch() to detect and rotate sideways sketches upright automatically, jumping detections on our test notebook sketch from 2 boxes to 8 boxes locally and 12 components after Dual OCR refinement. We then built the dark PenPix web studio, wired up Email/Password and Google OAuth logins, connected Neon PostgreSQL, added the movable white glow on the dot-grid, and deployed PenPix live on Render.


## 5. Training Loss Progress, Model Results, and Performance


### Training and Validation Loss Progression Over 45 Epochs

Across all 45 training epochs, the model learned smoothly without overfitting. In Epoch 1, training box loss started at 1.677, classification loss started at 3.234, and distribution focal loss (DFL) started at 1.461, while validation box loss was 1.681, validation classification loss was 6.815, and validation mAP50 was just 6.1 percent. By Epoch 8, validation mAP50 jumped to 68.7 percent as box loss fell to 1.284 and classification loss dropped to 1.672. By Epoch 16, validation mAP50 reached 75.7 percent. At Epoch 30, validation mAP50-95 peaked at 59.4 percent alongside 78.8 percent mAP50. Validation mAP50 hit its highest peak of 80.9 percent at Epoch 33 (with 82.3 percent precision and 76.6 percent recall). At the final Epoch 45 stop, training box loss had dropped to 0.707, training classification loss dropped to 0.804, DFL loss fell to 0.936, validation box loss dropped to 0.978, validation classification loss dropped to 1.054, and validation settled cleanly at 80.0 percent mAP50, 82.8 percent precision, and 76.1 percent recall.


### Evaluation on 186 Unseen Test Sketches

When we evaluated best.pt using step4_verify_model.py on all 186 unseen test images containing 2,109 UI component instances, the model achieved 80.3 percent overall precision, 70.2 percent overall recall, 76.2 percent overall mAP50 (nearly triple our 27.0 percent baseline), and 56.0 percent mAP50-95, running at just 60.4 milliseconds per image on an Intel Core i3 CPU. Breaking down each class individually: the card class (358 instances) achieved 96.1 percent precision, 95.7 percent recall, and 98.7 percent mAP50; the input class (69 instances) achieved 100.0 percent precision, 82.6 percent recall, and 92.9 percent mAP50; the button class (307 instances) achieved 98.4 percent precision, 61.4 percent recall, and 76.2 percent mAP50; the heading class (431 instances) achieved 75.1 percent precision, 64.7 percent recall, and 73.8 percent mAP50; the text class (658 instances) achieved 51.5 percent precision, 64.9 percent recall, and 59.1 percent mAP50; and the image class (286 instances) achieved 60.6 percent precision, 51.7 percent recall, and 56.5 percent mAP50.


### End-to-End Speed on a Real Notebook Sketch

Testing end-to-end on a real sideways PenPix notebook photo (305x486 PNG), auto-orientation rotated the sketch 90 degrees upright to 486x305. Locally, YOLO detected 6 boxes in 0.05 seconds, Gemini Flash Lite Dual OCR read the handwriting and recovered missed boxes in 8.10 seconds (producing 12 labeled components including logo, PenPix, user, Dashboard, Past Records, Upload Your Design, model OCR, and upload), and clean 99-line Tailwind HTML was generated in 5.54 seconds. In CLOUD_LITE mode on Render, Gemini Vision completed orientation in 2.85 seconds, component detection and handwriting reading in 1.55 seconds, and 88-line HTML generation in 4.12 seconds—around 8.5 seconds total instead of the 5 minutes our early prototype took.


## 6. Model Graphs, Confusion Matrix, and Validation Outputs

The five charts below visually summarize how our training losses fell, how cleanly the six UI classes separated in testing, and how the precision, recall, and F1 curves behaved across confidence thresholds.


### Training and Validation Loss and Accuracy Curves (results.png)

*(Graph in Word report: `results.png`)*


### Validation Batch Predictions Sample (val_batch0_pred.jpg)

*(Graph in Word report: `val_batch0_pred.jpg`)*


### Test Evaluation Normalized Confusion Matrix (confusion_matrix_normalized.png)

*(Graph in Word report: `confusion_matrix_normalized.png`)*


### Test Precision-Recall Curve (BoxPR_curve.png)

*(Graph in Word report: `BoxPR_curve.png`)*


### Test F1-Confidence Curve (BoxF1_curve.png)

*(Graph in Word report: `BoxF1_curve.png`)*


## 7. Conclusion and Future Improvements

PenPix shows how combining custom computer vision, fast multimodal OCR, thoughtful Human-AI Interaction design, and reliable cloud storage can turn everyday pen-and-paper sketches into working, interactive web interfaces in seconds. By starting from dataset inspection, solving the digital-to-paper domain gap, adding user-controlled confidence and fallbacks, and deploying live on Render with Neon PostgreSQL at https://penpix-xxku.onrender.com, we built a practical prototype that helps students and developers move effortlessly from notebook ideas to clean code. In the future, we plan to support multi-page sketch linking, React and Vue code export options, and shared team folders for collaborative design reviews.

