const MODEL_DOWNLOAD_BYTES = Object.freeze({
  tiny: 80_000_000,
  base: 150_000_000,
  small: 500_000_000,
  medium: 1_600_000_000,
  'large-v3-turbo': 1_700_000_000,
  'large-v3': 3_200_000_000,
});

function recommendSpeechModel({ ramFreeBytes = 0, vramFreeBytes = 0, cudaAvailable = false } = {}, device = 'auto') {
  const gb = 1024 ** 3;
  if (device !== 'cpu' && cudaAvailable && vramFreeBytes >= 5 * gb) return 'large-v3-turbo';
  if (device !== 'cpu' && cudaAvailable && vramFreeBytes >= 3 * gb) return 'medium';
  if (device !== 'cpu' && cudaAvailable && vramFreeBytes >= 1.8 * gb) return 'small';
  if (ramFreeBytes >= 5 * gb) return 'small';
  if (ramFreeBytes >= 2.5 * gb) return 'base';
  return 'tiny';
}

module.exports = { MODEL_DOWNLOAD_BYTES, recommendSpeechModel };
