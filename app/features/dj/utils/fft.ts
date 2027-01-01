export function createFft(size: number): (real: Float32Array, imaginary: Float32Array) => void {
  const levels = Math.log2(size);
  const cosines = new Float32Array(size / 2);
  const sines = new Float32Array(size / 2);
  for (let index = 0; index < size / 2; index++) {
    cosines[index] = Math.cos((2 * Math.PI * index) / size);
    sines[index] = Math.sin((2 * Math.PI * index) / size);
  }
  const reversed = new Uint32Array(size);
  for (let index = 0; index < size; index++) {
    let value = index;
    let result = 0;
    for (let bit = 0; bit < levels; bit++) {
      result = (result << 1) | (value & 1);
      value >>= 1;
    }
    reversed[index] = result;
  }

  return (real, imaginary) => {
    for (let index = 0; index < size; index++) {
      const other = reversed[index]!;
      if (other <= index) continue;
      [real[index], real[other]] = [real[other]!, real[index]!];
      [imaginary[index], imaginary[other]] = [imaginary[other]!, imaginary[index]!];
    }
    for (let length = 2; length <= size; length *= 2) {
      const half = length / 2;
      const step = size / length;
      for (let start = 0; start < size; start += length) {
        for (let offset = 0; offset < half; offset++) {
          const cosine = cosines[offset * step]!;
          const sine = sines[offset * step]!;
          const top = start + offset;
          const bottom = top + half;
          const re = real[bottom]! * cosine + imaginary[bottom]! * sine;
          const im = imaginary[bottom]! * cosine - real[bottom]! * sine;
          real[bottom] = real[top]! - re;
          imaginary[bottom] = imaginary[top]! - im;
          real[top] = real[top]! + re;
          imaginary[top] = imaginary[top]! + im;
        }
      }
    }
  };
}

export function createHann(size: number): Float32Array {
  return Float32Array.from(
    { length: size },
    (_, index) => 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size)
  );
}
