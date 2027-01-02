export const MAP_MIN_ZOOM = 1;
export const MAP_MAX_ZOOM = 12;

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
  if (
    !Number.isFinite(camera.scale) ||
    !Number.isFinite(camera.tx) ||
    !Number.isFinite(camera.ty) ||
    width <= 0 ||
    height <= 0
  ) {
    return DEFAULT_MAP_CAMERA;
  }

  const scale = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, camera.scale));
  if (scale <= 1.001) {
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
  if (
    !Number.isFinite(nextScale) ||
    !Number.isFinite(focalX) ||
    !Number.isFinite(focalY) ||
    camera.scale <= 0 ||
    width <= 0 ||
    height <= 0
  ) {
    return clampCamera(camera, width, height);
  }

  const targetScale = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, nextScale));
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
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    return clampCamera(camera, width, height);
  }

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
  if (
    !Number.isFinite(startMidX) ||
    !Number.isFinite(startMidY) ||
    !Number.isFinite(currMidX) ||
    !Number.isFinite(currMidY) ||
    !Number.isFinite(startDist) ||
    !Number.isFinite(currDist) ||
    startCamera.scale <= 0 ||
    width <= 0 ||
    height <= 0
  ) {
    return clampCamera(startCamera, width, height);
  }

  const ratio = startDist > 1 && currDist > 0 ? currDist / startDist : 1;
  const targetScale = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, startCamera.scale * ratio));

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

export function computeHoverPopoverPosition(params: {
  anchorX: number;
  anchorY: number;
  stageWidth: number;
  effectiveHeight: number;
  cardWidth?: number;
  cardHeight?: number;
  gap?: number;
  margin?: number;
}): { left: number; top: number; side: 'right' | 'left' } {
  const {
    anchorX,
    anchorY,
    stageWidth,
    effectiveHeight,
    cardWidth = 272,
    cardHeight = 148,
    gap = 22,
    margin = 12,
  } = params;

  const fitsRight = anchorX + gap + cardWidth + margin <= stageWidth;
  const fitsLeft = anchorX - gap - cardWidth >= margin;
  const spaceRight = stageWidth - anchorX;
  const spaceLeft = anchorX;

  let side: 'right' | 'left';
  if (fitsRight) {
    side = 'right';
  } else if (fitsLeft) {
    side = 'left';
  } else {
    side = spaceRight >= spaceLeft ? 'right' : 'left';
  }

  const rawLeft = side === 'right' ? anchorX + gap : anchorX - gap - cardWidth;
  const maxLeft = Math.max(margin, stageWidth - cardWidth - margin);
  const left = Math.max(margin, Math.min(maxLeft, rawLeft));

  const rawTop = anchorY - cardHeight / 2;
  const maxTop = Math.max(margin, effectiveHeight - cardHeight - margin);
  const top = Math.max(margin, Math.min(maxTop, rawTop));

  return { left, top, side };
}
