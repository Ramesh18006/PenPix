/* ============================================================
   PenPix — main.js
   Handles: responsive sidebar drawer, upload preview, drag-drop,
            device-aware mobile camera crop/rotate editor,
            cancel upload, sidebar project search, and copy code.
   ============================================================ */

/* ---- Helper: Show a toast notification ---- */
function showToast(message) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}

/* ---- Interactive Dot-Grid Mouse Glow ---- */
function initGridGlow() {
  const grids = document.querySelectorAll(
    '.main-content.dot-grid, .auth-page.dot-grid, .loading-page.dot-grid, .results-main.dot-grid'
  );
  grids.forEach((grid) => {
    grid.addEventListener('mousemove', (e) => {
      const rect = grid.getBoundingClientRect();
      const x = e.clientX - rect.left + grid.scrollLeft;
      const y = e.clientY - rect.top + grid.scrollTop;
      grid.style.setProperty('--gx', `${x}px`);
      grid.style.setProperty('--gy', `${y}px`);
    });

    grid.addEventListener('mouseleave', () => {
      grid.style.setProperty('--gx', '-999px');
      grid.style.setProperty('--gy', '-999px');
    });
  });
}

/* ---- Live Sidebar Project Search ---- */
function initProjectSearch() {
  const searchInput = document.getElementById('project-search-input');
  const items = document.querySelectorAll('.project-item');
  if (!searchInput || !items.length) return;

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    items.forEach((item) => {
      const name = item.querySelector('.project-name')?.textContent.toLowerCase() || '';
      item.style.display = name.includes(q) ? 'flex' : 'none';
    });
  });
}

/* ---- Responsive Slide-Out Sidebar Drawer (Mobile) ---- */
function initSidebarDrawer() {
  const sidebar   = document.getElementById('app-sidebar');
  const toggleBtn = document.getElementById('sidebar-toggle-btn');
  const closeBtn  = document.getElementById('sidebar-close-btn');
  const backdrop  = document.getElementById('sidebar-backdrop');

  if (!sidebar || !toggleBtn || !backdrop) return;

  function openDrawer() {
    sidebar.classList.add('open');
    backdrop.classList.add('active');
    backdrop.setAttribute('aria-hidden', 'false');
    toggleBtn.setAttribute('aria-expanded', 'true');
  }

  function closeDrawer() {
    sidebar.classList.remove('open');
    backdrop.classList.remove('active');
    backdrop.setAttribute('aria-hidden', 'true');
    toggleBtn.setAttribute('aria-expanded', 'false');
  }

  toggleBtn.addEventListener('click', () => {
    if (sidebar.classList.contains('open')) {
      closeDrawer();
    } else {
      openDrawer();
    }
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', closeDrawer);
  }

  backdrop.addEventListener('click', closeDrawer);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sidebar.classList.contains('open')) {
      closeDrawer();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 760 && sidebar.classList.contains('open')) {
      closeDrawer();
    }
  });

  sidebar.querySelectorAll('.project-item, .new-chat-btn, .logo-link').forEach((link) => {
    link.addEventListener('click', () => {
      if (window.innerWidth <= 760) {
        closeDrawer();
      }
    });
  });
}

/* ---- Detect mobile/tablet device vs desktop PC ---- */
function isMobileDevice() {
  const ua = navigator.userAgent || '';
  const mobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Tablet/i.test(ua);
  const ipadOS = navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua);
  const uaDataMobile = Boolean(navigator.userAgentData && navigator.userAgentData.mobile);
  const touchSmall = (
    navigator.maxTouchPoints > 0 ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  ) && window.innerWidth <= 1024;
  return mobileUA || ipadOS || uaDataMobile || touchSmall;
}

const MOBILE_MEDIA_CONSENT_KEY = 'penpix_mobile_media_consent';

function hasMobileMediaConsent() {
  try {
    return window.localStorage.getItem(MOBILE_MEDIA_CONSENT_KEY) === 'granted';
  } catch (_) {
    return false;
  }
}

function saveMobileMediaConsent() {
  try {
    window.localStorage.setItem(MOBILE_MEDIA_CONSENT_KEY, 'granted');
  } catch (_) {
    // Ignore storage restriction errors in private browsing
  }
}

/* ---- Image Upload Preview + Cancel Button + Mobile Camera Crop/Rotate ---- */
let pendingEditedFile = null;

function initUploadZone() {
  const zone      = document.getElementById('upload-zone');
  const input     = document.getElementById('sketch-input');
  const preview   = document.getElementById('image-preview');
  const label     = document.getElementById('upload-label-text');
  const btn       = document.getElementById('analyze-btn');
  const cancelBtn = document.getElementById('cancel-upload-btn');

  if (!zone || !input) return;

  const defaultLabel = 'Drop your sketch here, or click to browse';

  function assignFileToInput(file) {
    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      pendingEditedFile = null;
    } catch (_) {
      pendingEditedFile = file;
    }
  }

  function showPreview(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      preview.src = e.target.result;
      preview.style.display = 'block';
      if (label) label.textContent = file.name;
      if (btn) btn.disabled = false;
      if (cancelBtn) cancelBtn.style.display = 'inline-flex';
    };
    reader.readAsDataURL(file);
  }

  function resetSelection() {
    input.value = '';
    pendingEditedFile = null;
    preview.src = '';
    preview.style.display = 'none';
    if (label) label.textContent = defaultLabel;
    if (btn) btn.disabled = true;
    if (cancelBtn) cancelBtn.style.display = 'none';
  }

  input.addEventListener('change', () => {
    const file = input.files[0];
    if (file) {
      pendingEditedFile = null;
      showPreview(file);
    }
  });

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('drag-over');
  });

  zone.addEventListener('dragleave', () => {
    zone.classList.remove('drag-over');
  });

  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      assignFileToInput(file);
      showPreview(file);
    }
  });

  if (cancelBtn) {
    cancelBtn.addEventListener('click', resetSelection);
  }

  let mobileConsentGranted = hasMobileMediaConsent();
  let pendingConsentTarget = null; // 'storage' | 'camera'

  const permModal    = document.getElementById('mobile-permission-modal');
  const permAllowBtn = document.getElementById('permission-allow-btn');
  const permDenyBtn  = document.getElementById('permission-deny-btn');

  let openMobileCameraFlow = null;

  function requestMobilePermission(target) {
    pendingConsentTarget = target;
    if (permModal) {
      permModal.hidden = false;
    } else if (target === 'storage') {
      input.click();
    } else if (openMobileCameraFlow) {
      openMobileCameraFlow();
    }
  }

  // On mobile, ask permission for local storage access before opening file picker
  input.addEventListener('click', (e) => {
    if (!isMobileDevice() || mobileConsentGranted) return;
    e.preventDefault();
    requestMobilePermission('storage');
  });

  if (permAllowBtn) {
    permAllowBtn.addEventListener('click', () => {
      mobileConsentGranted = true;
      saveMobileMediaConsent();
      if (permModal) permModal.hidden = true;

      const target = pendingConsentTarget;
      pendingConsentTarget = null;

      if (target === 'storage') {
        input.click();
      } else if (target === 'camera' && openMobileCameraFlow) {
        openMobileCameraFlow();
      }
    });
  }

  if (permDenyBtn) {
    permDenyBtn.addEventListener('click', () => {
      if (permModal) permModal.hidden = true;
      pendingConsentTarget = null;
      showToast('Camera and storage permission is needed to upload on mobile.');
    });
  }

  openMobileCameraFlow = initMobileCameraEditor({
    isConsentGranted: () => mobileConsentGranted,
    requestConsent: () => requestMobilePermission('camera'),
    onUsePhoto(editedFile) {
      assignFileToInput(editedFile);
      showPreview(editedFile);
    },
  });
}

function initMobileCameraEditor({ isConsentGranted, requestConsent, onUsePhoto }) {
  const cameraRow    = document.getElementById('mobile-camera-row');
  const cameraBtn    = document.getElementById('camera-capture-btn');
  const cameraInput  = document.getElementById('camera-input');
  const liveModal    = document.getElementById('live-camera-modal');
  const cameraVideo  = document.getElementById('camera-video');
  const cameraSnap   = document.getElementById('camera-snap-btn');
  const cameraSwitch = document.getElementById('camera-switch-btn');
  const cameraClose  = document.getElementById('camera-close-btn');
  const nativeLabel  = document.getElementById('native-camera-label');
  const modal        = document.getElementById('photo-editor-modal');
  const canvas       = document.getElementById('editor-canvas');
  const rotateLeft   = document.getElementById('rotate-left-btn');
  const rotateRight  = document.getElementById('rotate-right-btn');
  const resetCropBtn = document.getElementById('reset-crop-btn');
  const retakeBtn    = document.getElementById('retake-photo-btn');
  const usePhotoBtn  = document.getElementById('use-photo-btn');
  const cancelBtn    = document.getElementById('editor-cancel-btn');

  if (!cameraRow || !cameraBtn || !cameraInput || !modal || !canvas) return null;

  // On desktop/computer, keep drag-and-drop and file picker only (never ask for camera access)
  if (!isMobileDevice()) {
    cameraRow.style.display = 'none';
    return null;
  }

  cameraRow.style.display = 'flex';

  const ctx = canvas.getContext('2d');
  let sourceImg = null;
  let rotation = 0; // 0, 90, 180, 270
  let rotWidth = 0;
  let rotHeight = 0;
  let scale = 1;
  let crop = { x: 0, y: 0, w: 0, h: 0 };
  let dragMode = null; // 'move' | 'nw' | 'ne' | 'sw' | 'se'
  let dragStart = { x: 0, y: 0 };
  let cropStart = null;
  let activeStream = null;
  let facingMode = 'environment';
  let lastCaptureSource = 'native'; // 'live' | 'native'

  function rotatedDimensions() {
    if (!sourceImg) return { w: 0, h: 0 };
    if (rotation === 90 || rotation === 270) {
      return { w: sourceImg.naturalHeight, h: sourceImg.naturalWidth };
    }
    return { w: sourceImg.naturalWidth, h: sourceImg.naturalHeight };
  }

  function resetCrop() {
    const dims = rotatedDimensions();
    rotWidth = dims.w;
    rotHeight = dims.h;
    crop = { x: 0, y: 0, w: rotWidth, h: rotHeight };
  }

  function drawRotatedToCanvas(targetCtx, targetW, targetH, deg) {
    targetCtx.save();
    targetCtx.translate(targetW / 2, targetH / 2);
    targetCtx.rotate((deg * Math.PI) / 180);
    const drawW = (deg === 90 || deg === 270) ? targetH : targetW;
    const drawH = (deg === 90 || deg === 270) ? targetW : targetH;
    targetCtx.drawImage(sourceImg, -drawW / 2, -drawH / 2, drawW, drawH);
    targetCtx.restore();
  }

  function renderEditor() {
    if (!sourceImg) return;
    const dims = rotatedDimensions();
    rotWidth = dims.w;
    rotHeight = dims.h;

    const maxW = Math.min(460, Math.max(260, window.innerWidth - 64));
    const maxH = Math.min(380, Math.max(200, Math.floor(window.innerHeight * 0.45)));
    scale = Math.min(maxW / rotWidth, maxH / rotHeight, 1);

    const cw = Math.max(1, Math.round(rotWidth * scale));
    const ch = Math.max(1, Math.round(rotHeight * scale));
    canvas.width = cw;
    canvas.height = ch;

    ctx.clearRect(0, 0, cw, ch);
    drawRotatedToCanvas(ctx, cw, ch, rotation);

    const cx = crop.x * scale;
    const cy = crop.y * scale;
    const cwidth = crop.w * scale;
    const cheight = crop.h * scale;

    // Darken outside crop box
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.fillRect(0, 0, cw, cy);
    ctx.fillRect(0, cy + cheight, cw, ch - (cy + cheight));
    ctx.fillRect(0, cy, cx, cheight);
    ctx.fillRect(cx + cwidth, cy, cw - (cx + cwidth), cheight);
    ctx.restore();

    // Crop border
    ctx.save();
    ctx.strokeStyle = '#e26736';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 1, cy + 1, Math.max(1, cwidth - 2), Math.max(1, cheight - 2));

    // Subtle 3x3 guide lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      const gx = cx + (cwidth * i) / 3;
      const gy = cy + (cheight * i) / 3;
      ctx.beginPath();
      ctx.moveTo(gx, cy);
      ctx.lineTo(gx, cy + cheight);
      ctx.moveTo(cx, gy);
      ctx.lineTo(cx + cwidth, gy);
      ctx.stroke();
    }

    // Corner handles
    const hs = 12;
    const corners = [
      [cx, cy],
      [cx + cwidth, cy],
      [cx, cy + cheight],
      [cx + cwidth, cy + cheight],
    ];
    ctx.fillStyle = '#e26736';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    corners.forEach(([hx, hy]) => {
      const rx = Math.max(0, Math.min(cw - hs, hx - hs / 2));
      const ry = Math.max(0, Math.min(ch - hs, hy - hs / 2));
      ctx.fillRect(rx, ry, hs, hs);
      ctx.strokeRect(rx, ry, hs, hs);
    });
    ctx.restore();
  }

  function pointerToImageCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * rotWidth;
    const py = ((e.clientY - rect.top) / Math.max(1, rect.height)) * rotHeight;
    return {
      x: Math.max(0, Math.min(rotWidth, px)),
      y: Math.max(0, Math.min(rotHeight, py)),
    };
  }

  function detectHit(pt) {
    const tol = Math.max(22 / scale, 24);
    const left = crop.x;
    const right = crop.x + crop.w;
    const top = crop.y;
    const bottom = crop.y + crop.h;

    if (Math.abs(pt.x - left) <= tol && Math.abs(pt.y - top) <= tol) return 'nw';
    if (Math.abs(pt.x - right) <= tol && Math.abs(pt.y - top) <= tol) return 'ne';
    if (Math.abs(pt.x - left) <= tol && Math.abs(pt.y - bottom) <= tol) return 'sw';
    if (Math.abs(pt.x - right) <= tol && Math.abs(pt.y - bottom) <= tol) return 'se';
    if (pt.x >= left && pt.x <= right && pt.y >= top && pt.y <= bottom) return 'move';
    return null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!sourceImg) return;
    const pt = pointerToImageCoords(e);
    const mode = detectHit(pt);
    if (!mode) return;
    dragMode = mode;
    dragStart = pt;
    cropStart = { ...crop };
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragMode || !cropStart) return;
    const pt = pointerToImageCoords(e);
    const dx = pt.x - dragStart.x;
    const dy = pt.y - dragStart.y;
    const minSize = Math.min(60, Math.max(24, Math.min(rotWidth, rotHeight) * 0.15));

    if (dragMode === 'move') {
      crop.x = Math.max(0, Math.min(rotWidth - cropStart.w, cropStart.x + dx));
      crop.y = Math.max(0, Math.min(rotHeight - cropStart.h, cropStart.y + dy));
    } else {
      let x1 = cropStart.x;
      let y1 = cropStart.y;
      let x2 = cropStart.x + cropStart.w;
      let y2 = cropStart.y + cropStart.h;

      if (dragMode.includes('w')) {
        x1 = Math.max(0, Math.min(x2 - minSize, cropStart.x + dx));
      }
      if (dragMode.includes('e')) {
        x2 = Math.min(rotWidth, Math.max(x1 + minSize, cropStart.x + cropStart.w + dx));
      }
      if (dragMode.includes('n')) {
        y1 = Math.max(0, Math.min(y2 - minSize, cropStart.y + dy));
      }
      if (dragMode.includes('s')) {
        y2 = Math.min(rotHeight, Math.max(y1 + minSize, cropStart.y + cropStart.h + dy));
      }
      crop = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    }
    renderEditor();
  });

  function stopDrag() {
    dragMode = null;
    cropStart = null;
  }

  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);

  function closeEditor() {
    modal.hidden = true;
    sourceImg = null;
    stopDrag();
  }

  function stopCameraStream() {
    if (activeStream) {
      activeStream.getTracks().forEach((t) => t.stop());
      activeStream = null;
    }
    if (cameraVideo) {
      cameraVideo.srcObject = null;
    }
  }

  function closeLiveCamera() {
    stopCameraStream();
    if (liveModal) liveModal.hidden = true;
  }

  function triggerNativeCamera() {
    lastCaptureSource = 'native';
    cameraInput.value = '';
    cameraInput.click();
  }

  async function startLiveCamera() {
    if (!liveModal || !cameraVideo || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      triggerNativeCamera();
      return;
    }

    stopCameraStream();
    try {
      activeStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode } },
        audio: false,
      });
      cameraVideo.srcObject = activeStream;
      liveModal.hidden = false;
      await cameraVideo.play().catch(() => {});
    } catch (err) {
      stopCameraStream();
      if (liveModal) liveModal.hidden = true;
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        showToast('Camera permission denied. Allow camera access or use the device camera.');
      } else {
        triggerNativeCamera();
      }
    }
  }

  function openCamera() {
    if (!isConsentGranted()) {
      requestConsent();
      return;
    }
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      startLiveCamera();
    } else {
      triggerNativeCamera();
    }
  }

  function openPhotoEditorFromImage(img) {
    sourceImg = img;
    rotation = 0;
    resetCrop();
    modal.hidden = false;
    renderEditor();
  }

  function openPhotoEditor(file) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => openPhotoEditorFromImage(img);
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  cameraBtn.addEventListener('click', openCamera);

  if (cameraClose) {
    cameraClose.addEventListener('click', closeLiveCamera);
  }

  if (nativeLabel) {
    nativeLabel.addEventListener('click', () => {
      closeLiveCamera();
      lastCaptureSource = 'native';
      cameraInput.value = '';
    });
  }

  if (cameraSwitch) {
    cameraSwitch.addEventListener('click', () => {
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      startLiveCamera();
    });
  }

  if (cameraSnap && cameraVideo) {
    cameraSnap.addEventListener('click', () => {
      const vw = cameraVideo.videoWidth;
      const vh = cameraVideo.videoHeight;
      if (!vw || !vh) {
        showToast('Camera is still starting. Please wait a moment.');
        return;
      }
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = vw;
      snapCanvas.height = vh;
      snapCanvas.getContext('2d').drawImage(cameraVideo, 0, 0, vw, vh);
      const dataUrl = snapCanvas.toDataURL('image/jpeg', 0.92);
      closeLiveCamera();
      lastCaptureSource = 'live';
      const img = new Image();
      img.onload = () => openPhotoEditorFromImage(img);
      img.src = dataUrl;
    });
  }

  cameraInput.addEventListener('change', () => {
    const file = cameraInput.files && cameraInput.files[0];
    if (file) {
      lastCaptureSource = 'native';
      openPhotoEditor(file);
    }
  });

  if (rotateLeft) {
    rotateLeft.addEventListener('click', () => {
      if (!sourceImg) return;
      rotation = (rotation + 270) % 360;
      resetCrop();
      renderEditor();
    });
  }

  if (rotateRight) {
    rotateRight.addEventListener('click', () => {
      if (!sourceImg) return;
      rotation = (rotation + 90) % 360;
      resetCrop();
      renderEditor();
    });
  }

  if (resetCropBtn) {
    resetCropBtn.addEventListener('click', () => {
      if (!sourceImg) return;
      resetCrop();
      renderEditor();
    });
  }

  if (retakeBtn) {
    retakeBtn.addEventListener('click', () => {
      closeEditor();
      if (lastCaptureSource === 'live' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        startLiveCamera();
      } else {
        triggerNativeCamera();
      }
    });
  }

  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
      closeEditor();
      cameraInput.value = '';
    });
  }

  if (usePhotoBtn) {
    usePhotoBtn.addEventListener('click', () => {
      if (!sourceImg) return;
      const rotCanvas = document.createElement('canvas');
      rotCanvas.width = rotWidth;
      rotCanvas.height = rotHeight;
      const rotCtx = rotCanvas.getContext('2d');
      drawRotatedToCanvas(rotCtx, rotWidth, rotHeight, rotation);

      const sx = Math.max(0, Math.round(crop.x));
      const sy = Math.max(0, Math.round(crop.y));
      const sw = Math.max(1, Math.min(rotWidth - sx, Math.round(crop.w)));
      const sh = Math.max(1, Math.min(rotHeight - sy, Math.round(crop.h)));

      const maxOut = 1800;
      const outScale = Math.min(1, maxOut / Math.max(sw, sh));
      const outW = Math.max(1, Math.round(sw * outScale));
      const outH = Math.max(1, Math.round(sh * outScale));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const outCtx = outCanvas.getContext('2d');
      outCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

      outCanvas.toBlob((blob) => {
        if (!blob) {
          showToast('Could not export photo. Please try again.');
          return;
        }
        const editedFile = new File([blob], 'camera_sketch.jpg', { type: 'image/jpeg' });
        onUsePhoto(editedFile);
        closeEditor();
        showToast('Photo ready. Tap Create UI Design to upload.');
      }, 'image/jpeg', 0.92);
    });
  }

  return openCamera;
}

/* ---- Copy Code Button ---- */
function initCopyBtn() {
  const copyBtn  = document.getElementById('copy-code-btn');
  const codeElem = document.getElementById('generated-code');

  if (!copyBtn || !codeElem) return;

  copyBtn.addEventListener('click', () => {
    const text = codeElem.textContent;
    navigator.clipboard.writeText(text).then(() => {
      copyBtn.textContent = 'Copied';
      showToast('Code copied to clipboard.');
      setTimeout(() => {
        copyBtn.textContent = 'Copy';
      }, 2000);
    }).catch(() => {
      showToast('Copy failed. Please select and copy manually.');
    });
  });
}

/* ---- Confidence slider value display ---- */
function initSlider() {
  const slider  = document.getElementById('conf-slider');
  const display = document.getElementById('conf-value');
  if (!slider || !display) return;

  slider.addEventListener('input', () => {
    display.textContent = parseFloat(slider.value).toFixed(2);
  });
}

/* ---- Analyze form submission with loading transition ---- */
function initAnalyzeForm() {
  const form = document.getElementById('analyze-form');
  const btn  = document.getElementById('analyze-btn');
  const input = document.getElementById('sketch-input');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Analyzing...';
    }
    const overlay = document.getElementById('page-overlay');
    if (overlay) overlay.classList.add('active');

    // Fallback if browser prevented assigning DataTransfer to input.files
    if (pendingEditedFile && input && (!input.files || input.files.length === 0)) {
      e.preventDefault();
      const fd = new FormData(form);
      fd.set('sketch', pendingEditedFile, pendingEditedFile.name);
      fetch(form.action, { method: 'POST', body: fd })
        .then((res) => res.text())
        .then((html) => {
          document.open();
          document.write(html);
          document.close();
        })
        .catch(() => {
          if (btn) {
            btn.disabled = false;
            btn.textContent = 'Create UI Design';
          }
          if (overlay) overlay.classList.remove('active');
          showToast('Upload failed. Please try again.');
        });
    }
  });
}

/* ---- Run everything on page load ---- */
document.addEventListener('DOMContentLoaded', () => {
  initGridGlow();
  initSidebarDrawer();
  initProjectSearch();
  initUploadZone();
  initCopyBtn();
  initSlider();
  initAnalyzeForm();

  const overlay = document.getElementById('page-overlay');
  if (overlay) {
    setTimeout(() => overlay.classList.remove('active'), 40);
  }
});
