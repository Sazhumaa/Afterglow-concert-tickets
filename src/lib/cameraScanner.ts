/**
 * Native WebRTC Camera & Hardware Torch Controller for AFTERGLOW Gate Scanner.
 * Zero external dependencies — handles progressive camera constraints,
 * front/rear camera switching, multi-device enumeration, continuous autofocus,
 * and mobile hardware LED Flash/Torch with safe cleanup.
 */

export type CameraFacingMode = 'environment' | 'user';

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
  facingGuess: CameraFacingMode | 'unknown';
}

export interface CameraStartOptions {
  facingMode?: CameraFacingMode;
  deviceId?: string;
}

export interface CameraStartResult {
  stream: MediaStream;
  track: MediaStreamTrack;
  facingMode: CameraFacingMode;
  deviceId: string;
  label: string;
  torchSupported: boolean;
  devices: CameraDeviceInfo[];
}

export type CameraErrorCode =
  | 'INSECURE_CONTEXT'
  | 'UNSUPPORTED'
  | 'PERMISSION_DENIED'
  | 'NOT_FOUND'
  | 'IN_USE'
  | 'UNKNOWN';

export class CameraScannerError extends Error {
  code: CameraErrorCode;

  constructor(code: CameraErrorCode, message: string) {
    super(message);
    this.name = 'CameraScannerError';
    this.code = code;
  }
}

export function isCameraEnvironmentSupported(): { ok: boolean; reason?: CameraErrorCode } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { ok: false, reason: 'UNSUPPORTED' };
  }
  if (!window.isSecureContext) {
    return { ok: false, reason: 'INSECURE_CONTEXT' };
  }
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    return { ok: false, reason: 'UNSUPPORTED' };
  }
  return { ok: true };
}

function guessFacingFromLabel(label: string): CameraFacingMode | 'unknown' {
  const lower = label.toLowerCase();
  if (/(back|rear|environment|belakang|wide|ultra)/i.test(lower)) return 'environment';
  if (/(front|user|depan|selfie|facetime|integrated|webcam)/i.test(lower)) return 'user';
  return 'unknown';
}

export async function listVideoCameras(): Promise<CameraDeviceInfo[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'videoinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Camera ${idx + 1}`,
        facingGuess: d.label ? guessFacingFromLabel(d.label) : 'unknown',
      }));
  } catch {
    return [];
  }
}

export function detectTorchSupport(track: MediaStreamTrack | null): boolean {
  if (!track || typeof track.getCapabilities !== 'function') return false;
  try {
    const caps = track.getCapabilities() as Record<string, unknown> | null;
    return Boolean(caps && 'torch' in caps && caps.torch);
  } catch {
    return false;
  }
}

export async function applyContinuousAutofocus(track: MediaStreamTrack | null): Promise<void> {
  if (!track || typeof track.getCapabilities !== 'function' || typeof track.applyConstraints !== 'function') {
    return;
  }
  try {
    const caps = track.getCapabilities() as { focusMode?: string[] } | null;
    if (Array.isArray(caps?.focusMode) && caps.focusMode.includes('continuous')) {
      await track.applyConstraints({
        advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
      });
    }
  } catch {
    // Non-fatal: some drivers advertise focusMode without accepting advanced constraint updates.
  }
}

export async function applyTorchConstraint(track: MediaStreamTrack | null, enabled: boolean): Promise<boolean> {
  if (!track || typeof track.applyConstraints !== 'function') return false;
  try {
    await track.applyConstraints({
      advanced: [{ torch: enabled } as MediaTrackConstraintSet],
    });
    return true;
  } catch {
    return false;
  }
}

function classifyMediaError(err: unknown): CameraScannerError {
  const name = (err as { name?: string })?.name || '';
  const message = (err as { message?: string })?.message || 'Camera initialization failed';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return new CameraScannerError('PERMISSION_DENIED', message);
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
    return new CameraScannerError('NOT_FOUND', message);
  }
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
    return new CameraScannerError('IN_USE', message);
  }
  return new CameraScannerError('UNKNOWN', message);
}

export async function startCameraStream(options: CameraStartOptions = {}): Promise<CameraStartResult> {
  const envCheck = isCameraEnvironmentSupported();
  if (!envCheck.ok) {
    throw new CameraScannerError(
      envCheck.reason || 'UNSUPPORTED',
      envCheck.reason === 'INSECURE_CONTEXT'
        ? 'Camera requires HTTPS or localhost.'
        : 'Camera API is not supported in this browser.'
    );
  }

  const preferredFacing: CameraFacingMode = options.facingMode || 'environment';
  const attempts: MediaStreamConstraints[] = [];

  if (options.deviceId) {
    attempts.push({
      audio: false,
      video: {
        deviceId: { exact: options.deviceId },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
    attempts.push({
      audio: false,
      video: { deviceId: { exact: options.deviceId } },
    });
  } else {
    attempts.push({
      audio: false,
      video: {
        facingMode: { ideal: preferredFacing },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });
    attempts.push({
      audio: false,
      video: { facingMode: { ideal: preferredFacing } },
    });
  }
  // Universal fallback for laptop webcams or strict drivers
  attempts.push({ audio: false, video: true });

  let stream: MediaStream | null = null;
  let lastError: unknown = null;

  for (const constraints of attempts) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      break;
    } catch (err) {
      lastError = err;
      const classified = classifyMediaError(err);
      // Do not retry other constraints if permission was explicitly denied
      if (classified.code === 'PERMISSION_DENIED') {
        throw classified;
      }
    }
  }

  if (!stream) {
    throw classifyMediaError(lastError);
  }

  const track = stream.getVideoTracks()[0];
  if (!track) {
    stream.getTracks().forEach((t) => t.stop());
    throw new CameraScannerError('NOT_FOUND', 'No active video track found.');
  }

  await applyContinuousAutofocus(track);

  const settings = typeof track.getSettings === 'function' ? track.getSettings() : {};
  const detectedFacing =
    settings.facingMode === 'user' || settings.facingMode === 'environment'
      ? (settings.facingMode as CameraFacingMode)
      : guessFacingFromLabel(track.label || '') !== 'unknown'
      ? (guessFacingFromLabel(track.label || '') as CameraFacingMode)
      : preferredFacing;

  const devices = await listVideoCameras();

  return {
    stream,
    track,
    facingMode: detectedFacing,
    deviceId: settings.deviceId || options.deviceId || '',
    label: track.label || '',
    torchSupported: detectTorchSupport(track),
    devices,
  };
}

export async function stopCameraStream(stream: MediaStream | null, torchWasOn = false): Promise<void> {
  if (!stream) return;
  const videoTrack = stream.getVideoTracks()[0] || null;
  if (torchWasOn && videoTrack && videoTrack.readyState === 'live') {
    await applyTorchConstraint(videoTrack, false);
  }
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {}
  });
}
