const FASTER_WHISPER_MODELS = Object.freeze({
  tiny: Object.freeze({ repository: 'Systran/faster-whisper-tiny', revision: 'd90ca5fe260221311c53c58e660288d3deb8d356' }),
  base: Object.freeze({ repository: 'Systran/faster-whisper-base', revision: 'ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66' }),
  small: Object.freeze({ repository: 'Systran/faster-whisper-small', revision: '536b0662742c02347bc0e980a01041f333bce120' }),
  medium: Object.freeze({ repository: 'Systran/faster-whisper-medium', revision: '08e178d48790749d25932bbc082711ddcfdfbc4f' }),
  'large-v3': Object.freeze({ repository: 'Systran/faster-whisper-large-v3', revision: 'edaa852ec7e145841d8ffdb056a99866b5f0a478' }),
  'large-v3-turbo': Object.freeze({ repository: 'mobiuslabsgmbh/faster-whisper-large-v3-turbo', revision: '0a363e9161cbc7ed1431c9597a8ceaf0c4f78fcf' }),
});

function fasterWhisperModelInfo(model) {
  return FASTER_WHISPER_MODELS[model] || null;
}

module.exports = { FASTER_WHISPER_MODELS, fasterWhisperModelInfo };
