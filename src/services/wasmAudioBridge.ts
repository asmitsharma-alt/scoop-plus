import { Input, ALL_FORMATS, UrlSource, AudioBufferSink, InputAudioTrack, WrappedAudioBuffer } from 'mediabunny';
import { setCachedCodecInfo } from './codecCacheService';

// Ensure AC-3 and E-AC-3 decoders are registered once (lazy-loaded on demand only)
let ac3DecoderRegistered = false;
export async function ensureAc3DecoderRegistered(): Promise<void> {
  if (!ac3DecoderRegistered) {
    try {
      const { registerAc3Decoder } = await import('@mediabunny/ac3');
      registerAc3Decoder();
      ac3DecoderRegistered = true;
    } catch (e) {
      console.warn('[WasmAudioBridge] Failed to register AC3 decoder:', e);
    }
  }
}

export interface WasmAudioTrack {
  index: number;
  label: string;
  language: string;
  codec: string;
  channels: number;
  sampleRate: number;
}

const LANGUAGE_NAMES: Record<string, string> = {
  eng: 'English',
  en: 'English',
  spa: 'Spanish',
  es: 'Spanish',
  por: 'Portuguese',
  pt: 'Portuguese',
  hin: 'Hindi',
  hi: 'Hindi',
  jpn: 'Japanese',
  ja: 'Japanese',
  fra: 'French',
  fre: 'French',
  fr: 'French',
  deu: 'German',
  ger: 'German',
  de: 'German',
  ita: 'Italian',
  it: 'Italian',
  kor: 'Korean',
  ko: 'Korean',
  zho: 'Chinese',
  chi: 'Chinese',
  zh: 'Chinese',
  rus: 'Russian',
  ru: 'Russian',
  ara: 'Arabic',
  ar: 'Arabic',
};

function formatCodecName(codec: string): string {
  const c = codec.toLowerCase();
  if (c === 'eac3') return 'Dolby Digital Plus';
  if (c === 'ac3') return 'Dolby Digital';
  if (c === 'aac') return 'AAC';
  if (c === 'flac') return 'FLAC';
  if (c === 'opus') return 'Opus';
  if (c === 'mp3') return 'MP3';
  return codec.toUpperCase();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * WasmAudioBridge:
 * High-performance in-browser WebAssembly Dolby Digital (AC-3 / E-AC-3)
 * multi-track decoder and WebAudio synchronization engine.
 */
export class WasmAudioBridge {
  private video: HTMLVideoElement;
  private input: Input<UrlSource> | null = null;
  private tracks: InputAudioTrack[] = [];
  public trackInfos: WasmAudioTrack[] = [];
  private activeSink: AudioBufferSink | null = null;
  private audioCtx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private currentTrackIndex: number = 0;
  private generationId: number = 0;
  private destroyed: boolean = false;
  private volume: number = 1.0;
  private isMuted: boolean = false;
  private activeSourceNodes: Set<AudioBufferSourceNode> = new Set();
  private nextCtxTime: number = 0;
  private isBuffering: boolean = false;

  constructor(
    video: HTMLVideoElement,
    input: Input<UrlSource>,
    tracks: InputAudioTrack[],
    trackInfos: WasmAudioTrack[]
  ) {
    this.video = video;
    this.input = input;
    this.tracks = tracks;
    this.trackInfos = trackInfos;

    this.video.addEventListener('pause', this.handlePause);
    this.video.addEventListener('play', this.handlePlay);
    this.video.addEventListener('seeking', this.handleSeeking);
    this.video.addEventListener('seeked', this.handleSeeked);
    this.video.addEventListener('ratechange', this.handleRateChange);
    this.video.addEventListener('waiting', this.handleWaiting);
    this.video.addEventListener('playing', this.handlePlaying);
  }

  public static async probeAndCreate(
    video: HTMLVideoElement,
    streamUrl: string,
    fileId?: string
  ): Promise<WasmAudioBridge | null> {
    try {
      const source = new UrlSource(streamUrl, {
        maxCacheSize: 128 * 1024 * 1024 // 128 MiB memory cache to prevent duplicate range fetches
      });
      const input = new Input({
        source,
        formats: ALL_FORMATS
      });

      const audioTracks = await input.getAudioTracks();
      if (!audioTracks || audioTracks.length === 0) {
        input.dispose();
        if (fileId) {
          setCachedCodecInfo(fileId, { hasDolby: false, tracks: [] });
        }
        return null;
      }

      const trackInfos: WasmAudioTrack[] = [];
      let hasDolbyCodec = false;

      for (let i = 0; i < audioTracks.length; i++) {
        const t = audioTracks[i];
        const codec = (await t.getCodec()) || 'unknown';
        const langCode = (await t.getLanguageCode()) || 'und';
        const name = (await t.getName()) || '';
        const channels = (await t.getNumberOfChannels()) || 2;
        const sampleRate = (await t.getSampleRate()) || 48000;

        const isDolby = codec === 'ac3' || codec === 'eac3';
        if (isDolby) {
          hasDolbyCodec = true;
        }

        const langName =
          LANGUAGE_NAMES[langCode.toLowerCase()] ||
          (langCode !== 'und' ? langCode.toUpperCase() : `Track ${i + 1}`);
        const codecName = formatCodecName(codec);

        let label = `${langName} (${codecName})`;
        if (name && !name.toLowerCase().includes(langCode.toLowerCase())) {
          label = `${langName} - ${name}`;
        }

        trackInfos.push({
          index: i,
          label,
          language: langCode,
          codec,
          channels,
          sampleRate
        });
      }

      // Persist detected codec and tracks in IndexedDB for 0ms repeat plays
      if (fileId) {
        setCachedCodecInfo(fileId, { hasDolby: hasDolbyCodec, tracks: trackInfos });
      }

      // Activate if file has Dolby AC-3/E-AC-3 OR multiple audio tracks (for in-browser track switching)
      const shouldActivate = hasDolbyCodec || trackInfos.length > 1;
      if (!shouldActivate) {
        input.dispose();
        return null;
      }

      // Lazy-load the heavy WASM AC-3 decoder binary only if Dolby is actually present
      if (hasDolbyCodec) {
        await ensureAc3DecoderRegistered();
      }

      return new WasmAudioBridge(video, input, audioTracks, trackInfos);
    } catch (err) {
      console.warn('[WasmAudioBridge] Probe skipped or failed:', err);
      return null;
    }
  }

  public async start(initialTrackIndex: number = 0, initialVolume: number = 1.0, initialMuted: boolean = false): Promise<void> {
    this.volume = initialVolume;
    this.isMuted = initialMuted;

    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) {
      console.warn('[WasmAudioBridge] AudioContext not supported in this browser');
      return;
    }

    this.audioCtx = new AudioContextClass();
    this.gainNode = this.audioCtx.createGain();
    this.updateGain();
    this.gainNode.connect(this.audioCtx.destination);

    this.currentTrackIndex = Math.min(Math.max(0, initialTrackIndex), this.tracks.length - 1);
    this.activeSink = new AudioBufferSink(this.tracks[this.currentTrackIndex]);

    if (!this.video.paused) {
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume().catch(() => {});
      }
    }

    const gen = ++this.generationId;
    this.runDecodeLoop(gen, this.video.currentTime);
  }

  public async setTrack(index: number): Promise<void> {
    if (index < 0 || index >= this.tracks.length) return;
    if (index === this.currentTrackIndex && this.activeSink) return;

    this.currentTrackIndex = index;
    this.activeSink = new AudioBufferSink(this.tracks[index]);
    this.restartLoopAt(this.video.currentTime);
  }

  public getCurrentTrackIndex(): number {
    return this.currentTrackIndex;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.updateGain();
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    this.updateGain();
  }

  public async resume(): Promise<void> {
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume().catch(() => {});
    }
  }

  public seek(time: number): void {
    this.restartLoopAt(time);
  }

  private updateGain(): void {
    if (this.gainNode && this.audioCtx) {
      const targetGain = this.isMuted ? 0 : this.volume;
      this.gainNode.gain.setValueAtTime(targetGain, this.audioCtx.currentTime);
    }
  }

  private handlePause = () => {
    if (this.audioCtx && this.audioCtx.state === 'running') {
      this.audioCtx.suspend().catch(() => {});
    }
  };

  private handlePlay = async () => {
    if (!this.audioCtx) return;
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume().catch(() => {});
    }
    // If playhead jumped while paused, resync
    if (this.nextCtxTime <= this.audioCtx.currentTime) {
      this.restartLoopAt(this.video.currentTime);
    }
  };

  private handleSeeking = () => {
    this.stopActiveNodes();
    this.nextCtxTime = 0;
    this.generationId++;
  };

  private handleSeeked = () => {
    this.restartLoopAt(this.video.currentTime);
  };

  private handleRateChange = () => {
    const rate = Math.max(0.25, Math.min(4, this.video.playbackRate || 1.0));
    if (this.audioCtx) {
      for (const node of this.activeSourceNodes) {
        try {
          node.playbackRate.setValueAtTime(rate, this.audioCtx.currentTime);
        } catch {}
      }
    }
  };

  private handleWaiting = () => {
    this.isBuffering = true;
    if (this.audioCtx && this.audioCtx.state === 'running') {
      this.audioCtx.suspend().catch(() => {});
    }
  };

  private handlePlaying = () => {
    this.isBuffering = false;
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  };

  private stopActiveNodes(): void {
    for (const node of this.activeSourceNodes) {
      try {
        node.stop();
      } catch {}
      try {
        node.disconnect();
      } catch {}
    }
    this.activeSourceNodes.clear();
  }

  private restartLoopAt(time: number): void {
    this.stopActiveNodes();
    this.nextCtxTime = 0;
    const gen = ++this.generationId;
    this.runDecodeLoop(gen, time);
  }

  private async runDecodeLoop(gen: number, startSeekTime: number): Promise<void> {
    try {
      const sink = this.activeSink;
      if (!sink) return;

      let batch: WrappedAudioBuffer[] = [];
      let batchDuration = 0;

      const iterator = sink.buffers(startSeekTime);
      for await (const wrapped of iterator) {
        if (this.destroyed || this.generationId !== gen) {
          break;
        }

        // Wait while video is paused or buffering
        while (
          !this.destroyed &&
          this.generationId === gen &&
          (this.video.paused || this.isBuffering)
        ) {
          await sleep(50);
        }

        // Throttle decoding if we have buffered 6.0 seconds ahead of video.currentTime
        while (
          !this.destroyed &&
          this.generationId === gen &&
          !this.video.paused &&
          wrapped.timestamp > this.video.currentTime + 6.0
        ) {
          await sleep(100);
        }

        if (this.destroyed || this.generationId !== gen) {
          break;
        }

        batch.push(wrapped);
        batchDuration += wrapped.duration;

        // Schedule in ~250ms merged batches for efficiency
        if (batchDuration >= 0.25) {
          this.scheduleBatch(batch, gen);
          batch = [];
          batchDuration = 0;
        }
      }

      if (batch.length > 0 && this.generationId === gen && !this.destroyed) {
        this.scheduleBatch(batch, gen);
      }
    } catch (err) {
      if (this.generationId === gen && !this.destroyed) {
        console.warn('[WasmAudioBridge] Decode stream loop terminated:', err);
      }
    }
  }

  private mergeBuffers(buffers: WrappedAudioBuffer[]): {
    buffer: AudioBuffer;
    timestamp: number;
    duration: number;
  } {
    if (!this.audioCtx) throw new Error('No AudioContext');
    const totalLength = buffers.reduce((acc, b) => acc + b.buffer.length, 0);
    const channels = buffers[0].buffer.numberOfChannels;
    const sampleRate = buffers[0].buffer.sampleRate;
    const merged = this.audioCtx.createBuffer(channels, totalLength, sampleRate);

    let offset = 0;
    for (const b of buffers) {
      for (let c = 0; c < channels; c++) {
        merged.getChannelData(c).set(b.buffer.getChannelData(c), offset);
      }
      offset += b.buffer.length;
    }

    return {
      buffer: merged,
      timestamp: buffers[0].timestamp,
      duration: totalLength / sampleRate
    };
  }

  private scheduleBatch(batch: WrappedAudioBuffer[], gen: number): void {
    if (!this.audioCtx || this.destroyed || this.generationId !== gen || batch.length === 0) {
      return;
    }

    const merged = this.mergeBuffers(batch);
    const chunkTimestamp = merged.timestamp;
    const chunkDuration = merged.duration;
    const rate = Math.max(0.25, Math.min(4, this.video.playbackRate || 1.0));

    const videoTime = this.video.currentTime;
    const now = this.audioCtx.currentTime;

    const timeUntilPlay = (chunkTimestamp - videoTime) / rate;
    const expectedCtxTime = now + timeUntilPlay;

    let startTime: number;
    if (this.nextCtxTime <= now || Math.abs(this.nextCtxTime - expectedCtxTime) > 0.15) {
      // Re-anchor when starting, underrunning, or drift > 150ms
      startTime = Math.max(now + 0.02, expectedCtxTime);
    } else {
      // Gapless splice
      startTime = this.nextCtxTime;
    }

    this.nextCtxTime = startTime + chunkDuration / rate;

    const source = this.audioCtx.createBufferSource();
    source.buffer = merged.buffer;
    source.playbackRate.value = rate;
    if (this.gainNode) {
      source.connect(this.gainNode);
    }

    try {
      source.start(startTime);
      this.activeSourceNodes.add(source);
      source.onended = () => {
        this.activeSourceNodes.delete(source);
        try {
          source.disconnect();
        } catch {}
      };
    } catch (err) {
      console.warn('[WasmAudioBridge] Error starting AudioBufferSourceNode:', err);
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.generationId++;
    this.stopActiveNodes();

    this.video.removeEventListener('pause', this.handlePause);
    this.video.removeEventListener('play', this.handlePlay);
    this.video.removeEventListener('seeking', this.handleSeeking);
    this.video.removeEventListener('seeked', this.handleSeeked);
    this.video.removeEventListener('ratechange', this.handleRateChange);
    this.video.removeEventListener('waiting', this.handleWaiting);
    this.video.removeEventListener('playing', this.handlePlaying);

    if (this.audioCtx) {
      try {
        this.audioCtx.close();
      } catch {}
      this.audioCtx = null;
      this.gainNode = null;
    }

    if (this.input) {
      try {
        this.input.dispose();
      } catch {}
      this.input = null;
    }

    this.tracks = [];
    this.trackInfos = [];
    this.activeSink = null;
  }
}
