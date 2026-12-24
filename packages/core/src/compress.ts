// @smart-state/core/compress: a compressing serializer on CompressionStream.
import { json, type Serializer } from './envelope'

export interface CompressedOptions<T> {
  /** What turns the value into text. Default: JSON. */
  serializer?: Serializer<T>
  /** Leave text shorter than this alone: small values grow. Default: 1024 characters. */
  threshold?: number
}

const PREFIX = 'gz1:'

const through = async (
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream
): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream as ReadableWritablePair)).arrayBuffer())

/**
 * A serializer that gzips values past `threshold`: `gz1:` + base64. What was
 * stored uncompressed still reads, so it can be turned on for data already
 * there. Reading and writing are async: see `hydrated()`. Where
 * CompressionStream is missing, values are written uncompressed.
 */
export function compressed<T>(options: CompressedOptions<T> = {}): Serializer<T> {
  const { serializer = json as Serializer<T>, threshold = 1024 } = options
  return {
    write: async (value) => {
      const text = await serializer.write(value)
      // undefined: JSON has nothing for it
      if (typeof text !== 'string' || typeof CompressionStream === 'undefined') return text
      if (text.length < threshold && !text.startsWith(PREFIX)) return text
      const bytes = await through(new TextEncoder().encode(text), new CompressionStream('gzip'))
      let binary = ''
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      const packed = PREFIX + btoa(binary)
      return packed.length < text.length || text.startsWith(PREFIX) ? packed : text
    },
    read: async (raw) => {
      if (!raw.startsWith(PREFIX)) return serializer.read(raw)
      const bytes = Uint8Array.from(atob(raw.slice(PREFIX.length)), (c) => c.charCodeAt(0))
      return serializer.read(new TextDecoder().decode(await through(bytes, new DecompressionStream('gzip'))))
    }
  }
}
