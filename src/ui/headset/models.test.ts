import { describe, expect, it } from 'vitest';
import { detectHeadset } from './models';

const banner = (device: string, model: string) =>
  `device::ro.product.name=${device};ro.product.model=${model};ro.product.device=${device};features=shell_v2,cmd`;

describe('detectHeadset', () => {
  it('maps known codenames', () => {
    expect(detectHeadset(banner('eureka', 'Quest 3'))).toBe('quest3');
    expect(detectHeadset(banner('panther', 'Quest 3S'))).toBe('quest3s');
    expect(detectHeadset(banner('hollywood', 'Quest 2'))).toBe('quest2');
    expect(detectHeadset(banner('seacliff', 'Quest Pro'))).toBe('questPro');
  });

  it('falls back to the product model when the codename is unknown', () => {
    expect(detectHeadset(banner('newthing', 'Quest 3S Xbox Edition'))).toBe('quest3s');
    expect(detectHeadset(null, 'Quest Pro')).toBe('questPro');
  });

  it('does not confuse Quest 3 and Quest 3S', () => {
    expect(detectHeadset(null, 'Quest 3')).toBe('quest3');
    expect(detectHeadset(null, 'Quest 3S')).toBe('quest3s');
  });

  it('defaults to Quest 3', () => {
    expect(detectHeadset(null)).toBe('quest3');
    expect(detectHeadset('garbage', 'Pixel 8')).toBe('quest3');
  });
});
