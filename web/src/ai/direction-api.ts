// Wire shapes of the director routes. The backend defines them (backend/src/director/api.ts), the browser parses the same
// schemas again because the response crosses a trust boundary.
import type { BoardImage } from '../lib/direction';
import { isAllowedImageUrl } from '../lib/image-hosts';

export {
  BeatResponseSchema,
  DoubtDirectionResponseSchema,
  OutlineResponseSchema,
  type AgentMeta,
  type BeatRequest,
  type DirectorMeta,
  type DoubtDirection,
} from '../../../backend/src/director/api';
export type { BeatDirection, BoardImage, Outline } from '../lib/direction';

/** A photo from any other host than the allowed ones is dropped, not an error: the beat still plays with its slide (SEC-602). */
export function safeImage(image: BoardImage | null | undefined): BoardImage | undefined {
  return image && isAllowedImageUrl(image.url) ? image : undefined;
}
