/** Rolling hills, dune octaves, and one rocky knoll. Shader terrainY must match. */
export function heightAt(x: number, z: number): number {
  const hills =
    Math.sin(x * 0.075) * 1.35 +
    Math.cos(z * 0.062) * 0.95 +
    Math.sin((x + z) * 0.04) * 0.7 +
    Math.sin(x * 0.19 + z * 0.15) * 0.18;
  const dunes =
    Math.sin(x * 0.23 + z * 0.19) * 0.28 +
    Math.sin(x * 0.51 - z * 0.44) * 0.12 +
    Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.42;
  const kx = x - 6;
  const kz = z + 4;
  const knoll = Math.exp(-(kx * kx + kz * kz) * 0.08) * 2.15;
  return hills + dunes + knoll;
}

export function fieldHalf(clumpCount: number): number {
  const spacing = 0.42;
  return Math.max(14, (Math.sqrt(Math.max(clumpCount, 1)) * spacing) / 2);
}