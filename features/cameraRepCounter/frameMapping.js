// VisionCamera rotates the output before delivery. ExecuTorch rescales its
// landmarks to this same input, including any letterboxing inside the model.
export function frameInput(frame, android) {
  "worklet";
  const { width, height, pixelFormat } = frame;
  // CameraX's converted RGBA plane can differ from the backing hardware buffer.
  const plane = android ? (frame.getPlanes()[0] ?? frame) : frame;
  const stride = plane.bytesPerRow;
  const format = pixelFormat === "rgb-bgra-8-bit" ? "bgra"
    : pixelFormat === "rgb-rgba-8-bit" ? "rgba"
    : pixelFormat === "rgb-rgb-8-bit" ? "rgb" : null;
  if (!format || frame.orientation !== "up") throw new Error("Unexpected camera frame format");
  const row = width * (format === "rgb" ? 3 : 4);
  const bytes = new Uint8Array(plane.getPixelBuffer());
  if (stride < row || bytes.length < (height - 1) * stride + row) throw new Error("Incomplete camera frame");
  let data = bytes;
  if (stride !== row || bytes.length !== row * height) {
    data = new Uint8Array(row * height);
    for (let y = 0; y < height; y++) {
      data.set(bytes.subarray(y * stride, y * stride + row), y * row);
    }
  }
  return { data, width, height, format, layout: "hwc" };
}

export function createViewMapper({ frameW, frameH, viewW, viewH, mirrored }) {
  const scale = Math.max(viewW / frameW, viewH / frameH);
  return {
    mapNormalized(x, y) {
      return {
        x: viewW / 2 + ((mirrored ? 1 - x : x) - 0.5) * frameW * scale,
        y: viewH / 2 + (y - 0.5) * frameH * scale,
      };
    },
  };
}
