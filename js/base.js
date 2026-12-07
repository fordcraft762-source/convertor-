const FORMATS={
  mp3:{label:'MP3',ext:'mp3',mime:'audio/mpeg',kind:'lossy',engine:'lame'},
  ogg:{label:'OGG Vorbis',ext:'ogg',mime:'audio/ogg',kind:'lossy',engine:'native-or-ff'},
  opus:{label:'OPUS',ext:'opus',mime:'audio/opus',kind:'lossy',engine:'native-or-ff'},
  webm:{label:'WebM Opus',ext:'webm',mime:'audio/webm',kind:'lossy',engine:'native-or-ff'},
  wav:{label:'WAV PCM',ext:'wav',mime:'audio/wav',kind:'pcm',engine:'pcm'},
  flac:{label:'FLAC',ext:'flac',mime:'audio/flac',kind:'lossless',engine:'ffmpeg'},
  m4a:{label:'M4A (AAC)',ext:'m4a',mime:'audio/mp4',kind:'lossy',engine:'ffmpeg'},
  aac:{label:'AAC',ext:'aac',mime:'audio/aac',kind:'lossy',engine:'ffmpeg'},
  aiff:{label:'AIFF',ext:'aiff',mime:'audio/aiff',kind:'pcm',engine:'ffmpeg'},
  alac:{label:'ALAC',ext:'m4a',mime:'audio/mp4',kind:'lossless',engine:'ffmpeg'},
  caf:{label:'CAF',ext:'caf',mime:'audio/x-caf',kind:'pcm',engine:'ffmpeg'},
  ac3:{label:'AC3',ext:'ac3',mime:'audio/ac3',kind:'lossy',engine:'ffmpeg'},
  wma:{label:'WMA',ext:'wma',mime:'audio/x-ms-wma',kind:'lossy',engine:'ffmpeg'},
  amr:{label:'AMR',ext:'amr',mime:'audio/amr',kind:'lossy',engine:'ffmpeg'},
  ape:{label:'APE',ext:'ape',mime:'audio/x-ape',kind:'lossless',engine:'none',note:'кодирование в APE в браузере недоступно'},
  wv:{label:'WavPack',ext:'wv',mime:'audio/wavpack',kind:'lossless',engine:'none',note:'кодирование в WV в браузере недоступно'}
};
