/**
 * app.js — Main Application Logic
 * Coordinates UI transitions, Drag & Drop, File input, and interacts with loaders/viewer.
 */

import { ModelViewer } from './viewer.js';
import { isSupported, getFormatLabel, loadModelFromFile, loadBasicShape } from './loaders.js';

// ═══════════════════════════════════════════════
// STATE & DOM
// ═══════════════════════════════════════════════

const state = {
  viewer: null,
  isMobileToolbarOpen: false,
};

const dom = {
  // Screens
  screenUpload: document.getElementById('upload-screen'),
  screenLoading: document.getElementById('loading-screen'),
  screenViewer: document.getElementById('viewer-screen'),
  
  // Upload UI (TV Optimized)
  btnBrowse: document.getElementById('btn-browse'),
  fileInput: document.getElementById('file-input'),
  galleryBtns: document.querySelectorAll('.tv-gallery-btn'),
  
  // Loading UI
  loadingText: document.getElementById('loading-text'),
  loadingPercent: document.getElementById('loading-percent'),
  loadingBarFill: document.getElementById('loading-bar-fill'),
  
  // Viewer UI
  viewerCanvas: document.getElementById('viewer-canvas'),
  blendThumbnailContainer: document.getElementById('blend-thumbnail-container'),
  blendThumbnailImg: document.getElementById('blend-thumbnail-img'),
  viewerFilename: document.getElementById('viewer-filename'),
  toolbar: document.getElementById('toolbar'),
  btnWireframe: document.getElementById('btn-wireframe'),
  btnResetCamera: document.getElementById('btn-reset-camera'),
  btnGrid: document.getElementById('btn-grid'),
  btnClose: document.getElementById('btn-close'),
  bgSwatches: document.querySelectorAll('.bg-swatch'),
  colorSwatches: document.querySelectorAll('.color-swatch'),
  btnToolbarToggle: document.getElementById('toolbar-toggle'),
  
  // TV D-pad Controls
  tvControlPad: document.getElementById('tv-control-pad'),
  btnCtrlLeft: document.getElementById('btn-ctrl-left'),
  btnCtrlRight: document.getElementById('btn-ctrl-right'),
  btnCtrlUp: document.getElementById('btn-ctrl-up'),
  btnCtrlDown: document.getElementById('btn-ctrl-down'),
  btnCtrlAutoRotate: document.getElementById('btn-ctrl-autorotate'),
  btnCtrlZoomIn: document.getElementById('btn-ctrl-zoomin'),
  btnCtrlZoomOut: document.getElementById('btn-ctrl-zoomout'),
  
  // Toast
  toastContainer: document.getElementById('toast-container'),
};

// ═══════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════

function init() {
  // Init Three.js viewer (canvas is always in DOM, but hidden by screen opacity)
  state.viewer = new ModelViewer('viewer-canvas');

  setupTVControls();
  setupFileInput();
  setupToolbarControls();
  setupTVControlPad();
}

// ═══════════════════════════════════════════════
// UI TRANSITIONS
// ═══════════════════════════════════════════════

function showScreen(screenId) {
  dom.screenUpload.classList.remove('active');
  dom.screenLoading.classList.remove('active');
  dom.screenViewer.classList.remove('active');

  const target = document.getElementById(screenId);
  if (target) {
    target.classList.add('active');
  }
}

// ═══════════════════════════════════════════════
// TV CONTROLS (GALLERY & DRIVE)
// ═══════════════════════════════════════════════

function setupTVControls() {
  // Gallery Buttons
  dom.galleryBtns.forEach(btn => {
    btn.addEventListener('click', async () => {
      const shape = btn.dataset.shape;
      await handleBasicShape(shape);
    });
  });
}

async function handleBasicShape(shape) {
  try {
    showScreen('loading-screen');
    dom.loadingText.textContent = `Generando ${shape}...`;
    updateProgress(50);

    dom.viewerFilename.textContent = `Muestra: ${shape}`;

    const result = await loadBasicShape(shape);

    state.viewer.setModel(result.scene, result.animations);
    
    // UI logic for showing viewer
    dom.viewerCanvas.style.display = 'block';
    dom.blendThumbnailContainer.style.display = 'none';
    dom.btnWireframe.style.display = 'flex';
    dom.btnResetCamera.style.display = 'flex';
    dom.btnGrid.style.display = 'flex';
    dom.tvControlPad.style.display = 'flex'; // Show TV D-pad

    updateProgress(100);
    setTimeout(() => {
      showScreen('viewer-screen');
      showToast(`Muestra generada correctamente.`, 'success');
    }, 400);

  } catch (error) {
    console.error('Shape load error:', error);
    showScreen('upload-screen');
    showToast('Error al generar la muestra.', 'error');
  }
}

// ═══════════════════════════════════════════════
// FILE INPUT LOGIC
// ═══════════════════════════════════════════════

function setupFileInput() {
  dom.btnBrowse.addEventListener('click', () => {
    dom.fileInput.click();
  });

  dom.fileInput.addEventListener('change', (e) => {
    const files = e.target.files;
    if (files.length > 0) {
      handleFiles(Array.from(files));
    }
    // Reset value so same file can be selected again
    dom.fileInput.value = '';
  });
}

// ═══════════════════════════════════════════════
// FILE HANDLING & LOADING
// ═══════════════════════════════════════════════

async function handleFiles(files) {
  // Find first supported 3D file
  const mainFile = files.find(f => isSupported(f.name));

  if (!mainFile) {
    showToast('Archivo no soportado. Usa .glb, .gltf, .obj, .fbx o .stl', 'error');
    return;
  }

  // NOTE: In a pure client-side setup, multi-file formats (.obj+.mtl, .gltf+bin+textures) 
  // are tricky because loaders expect URLs. The easiest robust client-side approach 
  // without complex interceptors is to prioritize packed formats (.glb, .fbx).
  // For this viewer, we will load the main file directly. 
  if (mainFile.name.endsWith('.gltf') && files.length === 1) {
      showToast('Nota: Los archivos .gltf pueden requerir archivos adicionales (.bin, texturas). Se recomienda usar .glb.', 'warning');
  }

  if (mainFile.name.endsWith('.obj') && files.length === 1) {
      showToast('Nota: Archivo .obj cargado sin materiales. Para incluir texturas, debes exportar en formato empaquetado como .glb.', 'info');
  }

  try {
    // Show loading screen
    showScreen('loading-screen');
    dom.loadingText.textContent = `Cargando ${mainFile.name}...`;
    updateProgress(0);

    // Set UI filename early
    dom.viewerFilename.textContent = mainFile.name;

    // Load model
    const result = await loadModelFromFile(mainFile, (percent) => {
      updateProgress(percent);
    });

    // Handle thumbnail or 3D model
    if (result.isThumbnail) {
      dom.viewerCanvas.style.display = 'none';
      dom.blendThumbnailContainer.style.display = 'flex';
      dom.blendThumbnailImg.src = result.imageUrl;
      // Disable 3D specific toolbar buttons
      dom.btnWireframe.style.display = 'none';
      dom.btnResetCamera.style.display = 'none';
      dom.btnGrid.style.display = 'none';
      dom.tvControlPad.style.display = 'none'; // Hide TV D-pad
    } else {
      dom.viewerCanvas.style.display = 'block';
      dom.blendThumbnailContainer.style.display = 'none';
      dom.btnWireframe.style.display = 'flex';
      dom.btnResetCamera.style.display = 'flex';
      dom.btnGrid.style.display = 'flex';
      dom.tvControlPad.style.display = 'flex'; // Show TV D-pad
      
      // Pass to viewer
      state.viewer.setModel(result.scene, result.animations);
    }

    // Complete loading and show viewer
    updateProgress(100);
    setTimeout(() => {
      showScreen('viewer-screen');
      showToast(`Modelo cargado correctamente (${getFormatLabel(mainFile.name.substring(mainFile.name.lastIndexOf('.')))}).`, 'success');
    }, 400);

  } catch (error) {
    console.error('Model load error:', error);
    showScreen('upload-screen');
    showToast(error.message, 'error');
  }
}

function updateProgress(percent) {
  dom.loadingPercent.textContent = `${percent}%`;
  dom.loadingBarFill.style.width = `${percent}%`;
}

// ═══════════════════════════════════════════════
// TOOLBAR CONTROLS
// ═══════════════════════════════════════════════

function setupToolbarControls() {
  // Wireframe
  dom.btnWireframe.addEventListener('click', () => {
    const isWireframe = state.viewer.toggleWireframe();
    dom.btnWireframe.classList.toggle('active', isWireframe);
  });

  // Reset Camera
  dom.btnResetCamera.addEventListener('click', () => {
    state.viewer.resetCamera();
  });

  // Grid
  dom.btnGrid.addEventListener('click', () => {
    const isGridOn = state.viewer.toggleGrid();
    dom.btnGrid.classList.toggle('active', isGridOn);
  });

  // Background swatches
  dom.bgSwatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      // Update UI active state
      dom.bgSwatches.forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      
      // Update viewer
      if (state.viewer) {
        state.viewer.setBackground(swatch.dataset.bg);
      }
    });
  });

  // Color swatches
  dom.colorSwatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      // Update UI active state
      dom.colorSwatches.forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      
      // Update model color
      if (state.viewer) {
        state.viewer.setModelColor(swatch.dataset.color);
      }
    });
  });

  // Close / Return to upload
  dom.btnClose.addEventListener('click', () => {
    state.viewer.clearModel();
    showScreen('upload-screen');
    dom.btnWireframe.classList.remove('active');
    
    // Turn off auto-rotation and hide D-pad
    state.viewer.setAutoRotate(false);
    dom.btnCtrlAutoRotate.classList.remove('active');
    dom.tvControlPad.style.display = 'none';
    
    // Revoke object URL to free memory if it was a thumbnail
    if (dom.blendThumbnailImg.src && dom.blendThumbnailImg.src.startsWith('data:')) {
      dom.blendThumbnailImg.src = '';
    }
  });

  // Mobile Toolbar Toggle
  dom.btnToolbarToggle.addEventListener('click', () => {
    state.isMobileToolbarOpen = !state.isMobileToolbarOpen;
    if (state.isMobileToolbarOpen) {
      dom.toolbar.classList.remove('collapsed');
      dom.btnToolbarToggle.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
    } else {
      dom.toolbar.classList.add('collapsed');
      dom.btnToolbarToggle.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>`;
    }
  });

  // Initial mobile setup
  if (window.innerWidth <= 640) {
     dom.toolbar.classList.add('collapsed');
  }
}

// ═══════════════════════════════════════════════
// TOAST SYSTEM
// ═══════════════════════════════════════════════

/**
 * Show a toast notification
 * @param {string} message 
 * @param {'success'|'error'|'warning'|'info'} type 
 */
function showToast(message, type = 'info') {
  const icons = {
    success: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>`,
    error: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`
  };

  const titles = {
    success: 'Éxito',
    error: 'Error',
    warning: 'Atención',
    info: 'Información'
  };

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.innerHTML = `
    <div class="toast__icon">${icons[type]}</div>
    <div class="toast__content">
      <div class="toast__title">${titles[type]}</div>
      <div class="toast__message">${message}</div>
    </div>
    <button class="toast__close" aria-label="Cerrar notificación">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
    </button>
  `;

  dom.toastContainer.appendChild(toast);

  // Close button
  const closeBtn = toast.querySelector('.toast__close');
  closeBtn.addEventListener('click', () => removeToast(toast));

  // Auto remove
  setTimeout(() => removeToast(toast), 5000);

  // Limit max toasts (keep only 3 newest)
  const toasts = dom.toastContainer.querySelectorAll('.toast:not(.removing)');
  if (toasts.length > 3) {
    removeToast(toasts[0]);
  }
}

function removeToast(toast) {
  if (toast.classList.contains('removing')) return;
  toast.classList.add('removing');
  toast.addEventListener('animationend', () => {
    toast.remove();
  });
}

// ═══════════════════════════════════════════════
// TV CONTROL PAD & KEYBOARD NAVIGATION
// ═══════════════════════════════════════════════

function setupTVControlPad() {
  let isAutoRotating = false;

  // 1. Manual rotation button handlers
  dom.btnCtrlLeft.addEventListener('click', () => {
    state.viewer.rotate('left');
  });
  dom.btnCtrlRight.addEventListener('click', () => {
    state.viewer.rotate('right');
  });
  dom.btnCtrlUp.addEventListener('click', () => {
    state.viewer.rotate('up');
  });
  dom.btnCtrlDown.addEventListener('click', () => {
    state.viewer.rotate('down');
  });

  // Zoom
  dom.btnCtrlZoomIn.addEventListener('click', () => {
    state.viewer.zoom('in');
  });
  dom.btnCtrlZoomOut.addEventListener('click', () => {
    state.viewer.zoom('out');
  });

  // Auto-rotate toggle button
  dom.btnCtrlAutoRotate.addEventListener('click', () => {
    isAutoRotating = !isAutoRotating;
    state.viewer.setAutoRotate(isAutoRotating);
    dom.btnCtrlAutoRotate.classList.toggle('active', isAutoRotating);
  });

  // 2. Keyboard and TV remote keydown listener
  window.addEventListener('keydown', (e) => {
    // Only intercept if the viewer is active and showing a 3D model (not a thumbnail)
    if (!dom.screenViewer.classList.contains('active')) return;
    if (dom.viewerCanvas.style.display === 'none') return;

    let handled = false;

    switch (e.key) {
      // Rotate keys
      case 'ArrowLeft':
      case 'Left':
        state.viewer.rotate('left', 2);
        handled = true;
        break;
      case 'ArrowRight':
      case 'Right':
        state.viewer.rotate('right', 2);
        handled = true;
        break;
      case 'ArrowUp':
      case 'Up':
        state.viewer.rotate('up', 2);
        handled = true;
        break;
      case 'ArrowDown':
      case 'Down':
        state.viewer.rotate('down', 2);
        handled = true;
        break;

      // Zoom keys
      case '+':
      case '=':
      case 'PageUp':
        state.viewer.zoom('in', 2);
        handled = true;
        break;
      case '-':
      case '_':
      case 'PageDown':
        state.viewer.zoom('out', 2);
        handled = true;
        break;

      // Auto rotate toggle key (Spacebar)
      case ' ':
      case 'Spacebar':
        isAutoRotating = !isAutoRotating;
        state.viewer.setAutoRotate(isAutoRotating);
        dom.btnCtrlAutoRotate.classList.toggle('active', isAutoRotating);
        handled = true;
        break;

      // Center model key (r or c)
      case 'r':
      case 'R':
      case 'c':
      case 'C':
        state.viewer.resetCamera();
        handled = true;
        break;
    }

    if (handled) {
      e.preventDefault();
    }
  });
}

// ═══════════════════════════════════════════════
// BOOTSTRAP
// ═══════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', init);
