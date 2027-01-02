import { PitchShifter } from '../utils/pitchShifter';

class KeyLockProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors(): AudioParamDescriptor[] {
    return [
      { name: 'ratio', defaultValue: 1, minValue: 0.5, maxValue: 2, automationRate: 'k-rate' }
    ];
  }

  private readonly shifter = new PitchShifter();

  process(
    [input = []]: Float32Array[][],
    [output = []]: Float32Array[][],
    { ratio }: Record<string, Float32Array>
  ): boolean {
    this.shifter.process(input, output, ratio?.[0] ?? 1);
    return true;
  }
}

registerProcessor('key-lock', KeyLockProcessor);
