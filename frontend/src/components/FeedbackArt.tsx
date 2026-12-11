import empty from '../assets/feedback/empty.png'
import error from '../assets/feedback/error.png'
import notifications from '../assets/feedback/notifications.png'
import success from '../assets/feedback/success.png'
import warning from '../assets/feedback/warning.png'

const artwork = { empty, error, notifications, success, warning }
export type FeedbackArtKind = keyof typeof artwork

export function FeedbackArt({ kind, size = 80 }: { kind: FeedbackArtKind; size?: number }) {
  return <img src={artwork[kind]} alt="" width={size} height={size} decoding="async"
    className="shrink-0 object-contain" />
}
