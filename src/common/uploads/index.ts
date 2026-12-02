import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  FileValidator,
  Injectable,
  Logger,
  MaxFileSizeValidator,
  NestInterceptor,
  ParseFilePipe,
} from '@nestjs/common';
import { mkdirSync } from 'node:fs';
import { readFile, rename, rm, stat } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { extname, posix, resolve } from 'node:path';
import { diskStorage } from 'multer';
import { catchError, from, mergeMap, throwError } from 'rxjs';

export type UploadFile = Express.Multer.File;
type MediaDirectory = 'images' | 'voices';

const uploadRoot = resolve(process.cwd(), 'uploads');
const logger = new Logger('Uploads');
const imageLimit = 2 * 1024 * 1024;
const voiceLimit = 10 * 1024 * 1024;
const mimeTypes: Record<string, readonly string[]> = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.mp3': ['audio/mpeg', 'audio/mp3'],
  '.mpeg': ['audio/mpeg'],
  '.wav': ['audio/wav', 'audio/wave', 'audio/x-wav', 'audio/vnd.wave'],
  '.ogg': ['audio/ogg', 'application/ogg'],
  '.mp4': ['audio/mp4', 'audio/x-m4a', 'video/mp4'],
  '.m4a': ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
};
const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
const voiceExtensions = ['.mp3', '.mpeg', '.wav', '.ogg', '.mp4', '.m4a'];

function uploadOptions(directory: MediaDirectory, extensions: string[], fileSize: number) {
  return {
    storage: diskStorage({
      destination: (_request, _file, callback) => {
        const staging = resolve(uploadRoot, '.pending', directory);
        try {
          mkdirSync(staging, { recursive: true });
          mkdirSync(resolve(uploadRoot, directory), { recursive: true });
        } catch (error) {
          callback(error as Error, staging);
          return;
        }
        callback(null, staging);
      },
      filename: (_request, file, callback) => {
        const extension = extname(file.originalname).toLowerCase();
        callback(null, `${Date.now()}-${randomBytes(18).toString('hex')}${extension}`);
      },
    }),
    limits: { fileSize: fileSize + 1, files: 1, fields: 12, parts: 14, fieldSize: 8192 },
    fileFilter: (
      _request: Express.Request,
      file: UploadFile,
      callback: (error: Error | null, acceptFile: boolean) => void,
    ) => {
      const extension = extname(file.originalname).toLowerCase();
      if (!extensions.includes(extension) || !mimeTypes[extension]?.includes(file.mimetype)) {
        callback(new BadRequestException('Unsupported upload format'), false);
        return;
      }
      callback(null, true);
    },
  };
}

export const imageUploadOptions = uploadOptions('images', imageExtensions, imageLimit);
export const voiceUploadOptions = uploadOptions('voices', voiceExtensions, voiceLimit);

export function uploadUrl(file: UploadFile, directory: MediaDirectory): string {
  return `/uploads/${directory}/${file.filename}`;
}

export const localImagePattern = /^\/uploads\/images\/\d+-[a-f0-9]{36}\.(?:jpe?g|png|webp)$/;

export async function requireUploadedImage(url: string): Promise<void> {
  if (!localImagePattern.test(url)) throw new BadRequestException('Invalid image upload URL');
  const image = await stat(resolve(uploadRoot, 'images', posix.basename(url))).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  });
  if (!image?.isFile()) throw new BadRequestException('Uploaded image could not be found');
}

export async function removeUploadFile(file?: UploadFile): Promise<void> {
  if (!file || !/^\d+-[a-f0-9]{36}\.[a-z0-9]+$/.test(file.filename)) return;
  const directory = imageExtensions.includes(extname(file.filename)) ? 'images' : 'voices';
  try {
    // Remove the staging copy first so a concurrent validation cannot publish it afterwards.
    await rm(resolve(uploadRoot, '.pending', directory, file.filename), { force: true });
    await rm(resolve(uploadRoot, directory, file.filename), { force: true });
  } catch {
    logger.warn(`Could not remove failed upload ${file.filename}`);
  }
}

@Injectable()
export class UploadCleanupInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<{ file?: UploadFile }>();
    return next.handle().pipe(
      catchError((error: unknown) =>
        from(removeUploadFile(request.file)).pipe(mergeMap(() => throwError(() => error))),
      ),
    );
  }
}

function textAt(bytes: Buffer, offset: number, text: string): boolean {
  return bytes.subarray(offset, offset + text.length).equals(Buffer.from(text, 'ascii'));
}

function isMpegAudio(bytes: Buffer): boolean {
  let offset = 0;
  if (bytes.length >= 10 && textAt(bytes, 0, 'ID3')) {
    const tagLength = bytes.subarray(6, 10);
    if (tagLength.some((byte) => byte >= 128)) return false;
    offset = 10 + tagLength.reduce((length, byte) => length * 128 + byte, 0);
    if (bytes[3] === 4 && (bytes[5] & 0x10) !== 0) offset += 10;
  }
  if (bytes.length < offset + 4 || bytes[offset] !== 0xff) return false;
  const stream = bytes[offset + 1];
  const rate = bytes[offset + 2];
  return (stream & 0xe0) === 0xe0 && (stream & 0x18) !== 0x08 &&
    (stream & 0x06) !== 0 && (rate & 0xf0) !== 0xf0 && (rate & 0x0c) !== 0x0c;
}

type Atom = { type: string; start: number; end: number };

function* mediaAtoms(bytes: Buffer, start: number, end: number): Generator<Atom> {
  while (start + 8 <= end) {
    let length = bytes.readUInt32BE(start);
    let headerSize = 8;
    if (length === 1) {
      if (start + 16 > end) return;
      length = Number(bytes.readBigUInt64BE(start + 8));
      headerSize = 16;
    } else if (length === 0) {
      length = end - start;
    }
    if (length < headerSize || length > end - start) return;
    yield { type: bytes.toString('ascii', start + 4, start + 8), start: start + headerSize, end: start + length };
    start += length;
  }
}

function isAudioMp4(bytes: Buffer): boolean {
  let audio = false;
  let mediaPayload = false;
  if (bytes.length < 16 || !textAt(bytes, 4, 'ftyp')) return false;
  for (const top of mediaAtoms(bytes, 0, bytes.length)) {
    if (top.type === 'mdat' && top.end > top.start) mediaPayload = true;
    if (top.type !== 'moov') continue;
    for (const track of mediaAtoms(bytes, top.start, top.end)) {
      if (track.type !== 'trak') continue;
      for (const media of mediaAtoms(bytes, track.start, track.end)) {
        if (media.type !== 'mdia') continue;
        for (const handler of mediaAtoms(bytes, media.start, media.end)) {
          if (handler.type !== 'hdlr' || handler.start + 12 > handler.end) continue;
          if (textAt(bytes, handler.start + 8, 'vide')) return false;
          if (textAt(bytes, handler.start + 8, 'soun')) audio = true;
        }
      }
    }
  }
  return audio && mediaPayload;
}

function isSupportedMedia(bytes: Buffer, extension: string): boolean {
  switch (extension) {
    case '.jpg':
    case '.jpeg': return bytes.length >= 6 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case '.png': return bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && textAt(bytes, 12, 'IHDR');
    case '.webp': return bytes.length >= 20 && textAt(bytes, 0, 'RIFF') && textAt(bytes, 8, 'WEBP') &&
      ['VP8 ', 'VP8L', 'VP8X'].some((format) => textAt(bytes, 12, format));
    case '.wav': return bytes.length >= 44 && textAt(bytes, 0, 'RIFF') && textAt(bytes, 8, 'WAVE');
    case '.ogg': {
      if (bytes.length < 29 || !textAt(bytes, 0, 'OggS') || bytes[26] === 0) return false;
      const payload = 27 + bytes[26];
      return textAt(bytes, payload, 'OpusHead') || textAt(bytes, payload, '\u0001vorbis') ||
        textAt(bytes, payload, 'Speex   ') || textAt(bytes, payload, '\u007fFLAC');
    }
    case '.mp3':
    case '.mpeg': return isMpegAudio(bytes);
    case '.mp4':
    case '.m4a': return isAudioMp4(bytes);
    default: return false;
  }
}

class MediaSignatureValidator extends FileValidator<Record<string, never>, UploadFile> {
  constructor() { super({}); }

  async isValid(file?: UploadFile): Promise<boolean> {
    if (!file) return false;
    return isSupportedMedia(await readFile(file.path), extname(file.filename));
  }

  buildErrorMessage(): string {
    return 'File content does not match a supported media format';
  }
}

class DiskMediaPipe extends ParseFilePipe {
  constructor(private readonly directory: MediaDirectory, maxSize: number) {
    super({ validators: [new MaxFileSizeValidator({ maxSize: maxSize + 1 }), new MediaSignatureValidator()] });
  }

  override async transform(file?: UploadFile): Promise<UploadFile> {
    try {
      const validated: UploadFile = await super.transform(file);
      const publishedPath = resolve(uploadRoot, this.directory, validated.filename);
      await rename(validated.path, publishedPath);
      validated.path = publishedPath;
      return validated;
    } catch (error) {
      await removeUploadFile(file);
      throw error;
    }
  }
}

export class ImageUploadPipe extends DiskMediaPipe {
  constructor() { super('images', imageLimit); }
}

export class VoiceUploadPipe extends DiskMediaPipe {
  constructor() { super('voices', voiceLimit); }
}
