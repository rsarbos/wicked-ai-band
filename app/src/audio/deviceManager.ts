// USB / microphone input enumeration, raw-constraint capture (Mooer SD10i, etc.),
// and pre-filter chain (Gain -> Highpass 70Hz -> Lowpass 1200Hz -> Analyser).
export interface InputChain {
  source: MediaStreamAudioSourceNode
  gainNode: GainNode
  highpass: BiquadFilterNode
  lowpass: BiquadFilterNode
  analyser: AnalyserNode
  stream: MediaStream
  timeDomainBuf: Float32Array<ArrayBuffer>
}

export async function enumerateAudioInputs(): Promise<MediaDeviceInfo[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices.filter((d) => d.kind === 'audioinput')
}

/**
 * Open the selected input with guitar-friendly raw constraints:
 * no echo cancellation, noise suppression, or auto gain (per spec §4.1).
 *
 * Signal chain (spec §4.2):
 *   source -> GainNode(inputGain) -> BiquadFilter(highpass 70Hz) -> BiquadFilter(lowpass 1200Hz) -> AnalyserNode
 */
export async function openInput(
  ctx: AudioContext,
  deviceId: string,
  inputGain: number,
): Promise<InputChain> {
  const constraints: MediaStreamConstraints = {
    audio: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    },
  }

  const stream = await navigator.mediaDevices.getUserMedia(constraints)

  const source = ctx.createMediaStreamSource(stream)
  const gainNode = ctx.createGain()
  gainNode.gain.value = inputGain

  const highpass = ctx.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 70
  highpass.Q.value = 0.707

  const lowpass = ctx.createBiquadFilter()
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 1200
  lowpass.Q.value = 0.707

  const analyser = ctx.createAnalyser()
  analyser.fftSize = 2048
  const timeDomainBuf = new Float32Array(new ArrayBuffer(analyser.fftSize * 4))

  source.connect(gainNode)
  gainNode.connect(highpass)
  highpass.connect(lowpass)
  lowpass.connect(analyser)

  return { source, gainNode, highpass, lowpass, analyser, stream, timeDomainBuf }
}

export function closeInput(chain: InputChain | null): void {
  if (!chain) return
  try {
    chain.source.disconnect()
    chain.gainNode.disconnect()
    chain.highpass.disconnect()
    chain.lowpass.disconnect()
  } catch {
    // ignore already-disconnected nodes
  }
  chain.stream.getTracks().forEach((t) => t.stop())
}
