export const PITCH_DELAY = 1400;

const SIZE = 8192;
const MASK = SIZE - 1;
const MAX_DRIFT = 400;
const MIN_JUMP = 200;
const MAX_JUMP = 900;
const FADE = 768;
const COARSE_STEP = 4;
const COMPARE_STEP = 2;

export class PitchShifter {
  private readonly rings = [new Float32Array(SIZE), new Float32Array(SIZE)];
  private readonly mono = new Float32Array(SIZE);
  private head = 0;
  private delay = PITCH_DELAY;
  private nextDelay = PITCH_DELAY;
  private fadeLeft = 0;
  private silence = SIZE;

  process(inputs: Float32Array[], outputs: Float32Array[], ratio: number): void {
    const length = outputs[0]?.length ?? 0;
    for (let index = 0; index < length; index++) {
      this.write(inputs[0]?.[index] ?? 0, (inputs[1] ?? inputs[0])?.[index] ?? 0);
      if (this.silence >= SIZE) {
        for (const output of outputs) output[index] = 0;
      } else {
        this.startJump(ratio);
        for (let channel = 0; channel < outputs.length; channel++) {
          outputs[channel]![index] = this.read(this.rings[channel] ?? this.mono);
        }
        this.advance(ratio);
      }
      this.head = (this.head + 1) & MASK;
    }
  }

  private write(left: number, right: number): void {
    this.rings[0]![this.head] = left;
    this.rings[1]![this.head] = right;
    this.mono[this.head] = (left + right) / 2;
    if (left !== 0 || right !== 0) {
      this.silence = 0;
      return;
    }
    this.silence++;
    if (this.silence < SIZE) return;
    this.silence = SIZE;
    this.delay = PITCH_DELAY;
    this.fadeLeft = 0;
  }

  private startJump(ratio: number): void {
    if (this.fadeLeft > 0 || ratio === 1) return;
    const drift = this.delay - PITCH_DELAY;
    if (Math.abs(drift) < MAX_DRIFT || drift > 0 !== ratio < 1) return;
    this.nextDelay = this.findSimilarDelay(-Math.sign(drift));
    this.fadeLeft = FADE;
  }

  private advance(ratio: number): void {
    if (ratio === 1 && this.fadeLeft === 0) {
      this.delay = Math.round(this.delay);
      return;
    }
    this.delay += 1 - ratio;
    if (this.fadeLeft === 0) return;
    this.nextDelay += 1 - ratio;
    this.fadeLeft--;
    if (this.fadeLeft === 0) this.delay = this.nextDelay;
  }

  private read(ring: Float32Array): number {
    const current = this.interpolate(ring, this.delay);
    if (this.fadeLeft === 0) return current;
    const share = 0.5 + 0.5 * Math.cos((Math.PI * this.fadeLeft) / FADE);
    return current * (1 - share) + this.interpolate(ring, this.nextDelay) * share;
  }

  private interpolate(ring: Float32Array, delay: number): number {
    const position = this.head - delay + SIZE;
    const whole = Math.floor(position);
    const part = position - whole;
    const current = ring[whole & MASK]!;
    if (part === 0) return current;
    const before = ring[(whole - 1) & MASK]!;
    const after = ring[(whole + 1) & MASK]!;
    const last = ring[(whole + 2) & MASK]!;
    const slope = (after - before) / 2;
    const square = before - 2.5 * current + 2 * after - last / 2;
    const cube = (last - before) / 2 + 1.5 * (current - after);
    return ((cube * part + square) * part + slope) * part + current;
  }

  private findSimilarDelay(direction: number): number {
    let best = MIN_JUMP;
    let bestScore = -Infinity;
    const consider = (jump: number): void => {
      const score = this.getSimilarity(jump * direction);
      if (score <= bestScore) return;
      bestScore = score;
      best = jump;
    };
    for (let jump = MIN_JUMP; jump <= MAX_JUMP; jump += COARSE_STEP) consider(jump);
    const coarse = best;
    for (let jump = coarse - COARSE_STEP + 1; jump < coarse + COARSE_STEP; jump++) consider(jump);
    return this.delay + best * direction;
  }

  private getSimilarity(jump: number): number {
    const start = this.head - Math.round(this.delay) + SIZE;
    let product = 0;
    let energy = 1e-9;
    for (let offset = 0; offset < FADE; offset += COMPARE_STEP) {
      const candidate = this.mono[(start - jump + offset) & MASK]!;
      product += this.mono[(start + offset) & MASK]! * candidate;
      energy += candidate * candidate;
    }
    return product / Math.sqrt(energy);
  }
}
