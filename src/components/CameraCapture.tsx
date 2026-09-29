import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  RefreshCw,
  X,
  Check,
  AlertTriangle,
  Upload,
  SwitchCamera,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

interface CameraCaptureProps {
  onCapture: (imageDataUrl: string) => void;
  onClose: () => void;
}

export const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');

  // Stop all active media tracks
  const stopCameraStream = useCallback((mediaStream: MediaStream | null) => {
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => {
        track.stop();
      });
    }
  }, []);

  // Initialize camera stream
  const startCamera = useCallback(
    async (mode: 'environment' | 'user', deviceId?: string) => {
      setIsInitializing(true);
      setErrorMessage(null);

      // Stop any existing stream first
      if (stream) {
        stopCameraStream(stream);
        setStream(null);
      }

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Camera API (navigator.mediaDevices.getUserMedia) is not supported in this browser.');
        }

        // Check available video devices
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoDevices = devices.filter((d) => d.kind === 'videoinput');
          setAvailableCameras(videoDevices);
        } catch {
          // Device enumeration may be restricted before permission is granted
        }

        let constraints: MediaStreamConstraints;

        if (deviceId) {
          constraints = {
            video: {
              deviceId: { exact: deviceId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          };
        } else {
          constraints = {
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          };
        }

        let newStream: MediaStream;
        try {
          newStream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch (strictErr) {
          // Fallback to minimal video constraint if device is picky about resolution or facingMode
          console.warn('Strict camera constraints failed, attempting basic video fallback:', strictErr);
          newStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        setStream(newStream);

        if (videoRef.current) {
          videoRef.current.srcObject = newStream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch((playErr) => {
              console.warn('Video playback warning:', playErr);
            });
          };
        }

        // Re-enumerate devices after permission granted
        try {
          const devicesAfter = await navigator.mediaDevices.enumerateDevices();
          const videoAfter = devicesAfter.filter((d) => d.kind === 'videoinput');
          setAvailableCameras(videoAfter);
        } catch {
          // Ignore enumeration errors
        }

        setIsInitializing(false);
      } catch (err: any) {
        console.error('Camera initialization failed:', err);
        setIsInitializing(false);

        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setErrorMessage('Camera access was denied. You can upload an image instead.');
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          setErrorMessage('No camera device detected on this system. You can upload an image file instead.');
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
          setErrorMessage('Camera is currently in use by another application. Please close other camera apps and retry.');
        } else {
          setErrorMessage(`Camera error: ${err.message || 'Unable to access live camera'}. You can upload an image instead.`);
        }
      }
    },
    [stream, stopCameraStream]
  );

  // Initial camera mount
  useEffect(() => {
    startCamera(facingMode);

    return () => {
      // Clean up stream on unmount
      if (videoRef.current && videoRef.current.srcObject) {
        const activeStream = videoRef.current.srcObject as MediaStream;
        stopCameraStream(activeStream);
      }
    };
  }, []);

  // Handle switching front/back camera
  const handleToggleFacingMode = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    setSelectedCameraId('');
    startCamera(nextMode);
  };

  // Handle device select change
  const handleSelectCameraDevice = (deviceId: string) => {
    setSelectedCameraId(deviceId);
    startCamera(facingMode, deviceId);
  };

  // Capture current video frame to canvas
  const handleCapturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    const naturalWidth = video.videoWidth || 640;
    const naturalHeight = video.videoHeight || 480;

    // Scale to max width 1024 for clean high-quality image that safely fits in storage
    const maxWidth = 1024;
    const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
    const targetWidth = Math.round(naturalWidth * scale);
    const targetHeight = Math.round(naturalHeight * scale);

    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // If using user-facing camera, mirror preview to match standard selfie behavior
    if (facingMode === 'user' && !selectedCameraId) {
      ctx.translate(targetWidth, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, targetWidth, targetHeight);

    // Export as high-quality compressed JPEG
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedPhoto(dataUrl);

    // Pause video playback while previewing photo
    video.pause();
  };

  // Retake photo: reset preview and resume video stream
  const handleRetakePhoto = () => {
    setCapturedPhoto(null);
    if (videoRef.current) {
      videoRef.current.play().catch((e) => console.warn(e));
    }
  };

  // Confirm photo: stop stream and pass image up
  const handleUseThisPhoto = () => {
    if (capturedPhoto) {
      stopCameraStream(stream);
      onCapture(capturedPhoto);
    }
  };

  // Close and clean up
  const handleClose = () => {
    stopCameraStream(stream);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Bar */}
        <div className="p-4 sm:px-6 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">
                Live Campus Problem Camera
              </h3>
              <p className="text-[11px] text-slate-400">
                {capturedPhoto
                  ? 'Review captured photo evidence'
                  : 'Point camera at facility or equipment defect'}
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close Camera"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Viewport: Live Stream or Captured Photo */}
        <div className="relative flex-1 bg-black flex items-center justify-center min-h-[320px] sm:min-h-[420px] overflow-hidden">
          {/* Hidden Canvas for Frame Extraction */}
          <canvas ref={canvasRef} className="hidden" />

          {/* Error Message if Camera Permission Denied or Unavailable */}
          {errorMessage ? (
            <div className="max-w-md p-6 text-center space-y-4 m-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <h4 className="text-base font-bold text-white">Camera Access Required</h4>
              <p className="text-xs text-slate-300 leading-relaxed">{errorMessage}</p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
                <button
                  onClick={() => startCamera(facingMode)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Camera</span>
                </button>
                <button
                  onClick={handleClose}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel &amp; Upload File Instead
                </button>
              </div>
            </div>
          ) : isInitializing ? (
            <div className="text-center space-y-3 p-8">
              <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-300 font-medium">Requesting live camera stream...</p>
              <p className="text-[11px] text-slate-500">Please grant browser camera permission when prompted.</p>
            </div>
          ) : capturedPhoto ? (
            /* Captured Photo Preview */
            <div className="relative w-full h-full flex items-center justify-center p-2">
              <img
                src={capturedPhoto}
                alt="Captured Photo Preview"
                className="max-h-[60vh] max-w-full rounded-2xl object-contain shadow-2xl border border-slate-700"
              />
              <div className="absolute top-4 left-4 bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-slate-700 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-md">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                <span>Captured Frame Ready</span>
              </div>
            </div>
          ) : (
            /* Live Camera Feed */
            <div className="relative w-full h-full flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`max-h-[60vh] w-full h-full object-contain ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />

              {/* Viewfinder Overlay Guides */}
              <div className="absolute inset-8 sm:inset-12 pointer-events-none border-2 border-dashed border-white/30 rounded-3xl flex items-center justify-center">
                <div className="text-[11px] font-mono text-white/70 bg-black/40 px-3 py-1 rounded-full backdrop-blur-xs">
                  Center incident / damaged equipment in frame
                </div>
              </div>

              {/* Live Badge */}
              <div className="absolute top-4 left-4 flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-red-600/90 text-white shadow-md">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  LIVE CAMERA
                </span>
                <span className="hidden sm:inline-block px-2.5 py-1 rounded-full text-[10px] font-mono bg-black/60 text-slate-300 backdrop-blur-xs border border-white/10">
                  {facingMode === 'environment' ? 'Rear / Main Sensor' : 'Front Sensor'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Controls Bar */}
        <div className="p-4 sm:p-5 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          {capturedPhoto ? (
            /* Controls after Photo Captured: Retake vs Use Photo */
            <div className="w-full flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleRetakePhoto}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retake Photo</span>
              </button>

              <button
                type="button"
                onClick={handleUseThisPhoto}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/30 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Use This Photo</span>
              </button>
            </div>
          ) : (
            /* Live Stream Controls */
            <div className="w-full flex flex-wrap items-center justify-between gap-3">
              {/* Camera Switch / Select Controls */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleFacingMode}
                  title="Switch between front and back camera"
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <SwitchCamera className="w-3.5 h-3.5 text-blue-400" />
                  <span>Switch Camera</span>
                </button>

                {availableCameras.length > 1 && (
                  <select
                    value={selectedCameraId}
                    onChange={(e) => handleSelectCameraDevice(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs border border-slate-700 outline-none max-w-[140px] sm:max-w-[180px] truncate"
                  >
                    <option value="">Default Camera</option>
                    {availableCameras.map((cam, idx) => (
                      <option key={cam.deviceId || idx} value={cam.deviceId}>
                        {cam.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Shutter / Capture Button */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  disabled={isInitializing || !!errorMessage}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:pointer-events-none text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Photo</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
