export const MAP_MIN_ZOOM = 1;
export const MAP_MAX_ZOOM = 4;

export interface MapCamera {
  scale: number;
  tx: number;
  ty: number;
}

export const DEFAULT_MAP_CAMERA: MapCamera = {
  scale: 1,
  tx: 0,
  ty: 0,
};

export function clampCamera(camera: MapCamera, width: number, height: number): MapCamera {
  const scale = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, camera.scale));
  if (scale <= 1.001 || width <= 0 || height <= 0) {
    return DEFAULT_MAP_CAMERA;
  }

  const minTx = width * (1 - scale);
  const minTy = height * (1 - scale);

  return {
    scale,
    tx: Math.max(minTx, Math.min(0, camera.tx)),
    ty: Math.max(minTy, Math.min(0, camera.ty)),
  };
}

export function zoomCameraAtPoint(
  camera: MapCamera,
  nextScale: number,
  focalX: number,
  focalY: number,
  width: number,
  height: number
): MapCamera {
  const targetScale = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, nextScale));
  if (camera.scale <= 0 || width <= 0 || height <= 0) {
    return DEFAULT_MAP_CAMERA;
  }

  const wx = (focalX - camera.tx) / camera.scale;
  const wy = (focalY - camera.ty) / camera.scale;

  return clampCamera(
    {
      scale: targetScale,
      tx: focalX - wx * targetScale,
      ty: focalY - wy * targetScale,
    },
    width,
    height
  );
}

export function panCamera(
  camera: MapCamera,
  dx: number,
  dy: number,
  width: number,
  height: number
): MapCamera {
  return clampCamera(
    {
      scale: camera.scale,
      tx: camera.tx + dx,
      ty: camera.ty + dy,
    },
    width,
    height
  );
}

export function pinchCamera(
  startCamera: MapCamera,
  startMidX: number,
  startMidY: number,
  startDist: number,
  currMidX: number,
  currMidY: number,
  currDist: number,
  width: number,
  height: number
): MapCamera {
  const ratio = startDist > 1 ? currDist / startDist : 1;
  const targetScale = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, startCamera.scale * ratio));

  if (startCamera.scale <= 0 || width <= 0 || height <= 0) {
    return DEFAULT_MAP_CAMERA;
  }

  const wx = (startMidX - startCamera.tx) / startCamera.scale;
  const wy = (startMidY - startCamera.ty) / startCamera.scale;

  return clampCamera(
    {
      scale: targetScale,
      tx: currMidX - wx * targetScale,
      ty: currMidY - wy * targetScale,
    },
    width,
    height
  );
}

export function projectPercentToPx(
  xPct: number,
  yPct: number,
  width: number,
  height: number,
  camera: MapCamera
): { x: number; y: number } {
  return {
    x: (xPct / 100) * width * camera.scale + camera.tx,
    y: (yPct / 100) * height * camera.scale + camera.ty,
  };
}
