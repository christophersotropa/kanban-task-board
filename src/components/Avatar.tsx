import type { Member } from '../lib/types'

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

const SIZES = {
  xs: 'size-5 text-[9px]',
  sm: 'size-6 text-[10px]',
  md: 'size-7 text-[11px]',
} as const

interface AvatarProps {
  member: Member
  size?: keyof typeof SIZES
  className?: string
}

/** Initials on the member's color; white text for contrast. */
export function Avatar({ member, size = 'sm', className = '' }: AvatarProps) {
  return (
    <span
      title={member.name}
      aria-label={member.name}
      style={{ backgroundColor: member.color }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-wide text-white select-none ${SIZES[size]} ${className}`}
    >
      {initials(member.name)}
    </span>
  )
}

interface AvatarStackProps {
  members: Member[]
  max?: number
  size?: keyof typeof SIZES
}

/** Overlapping avatars with a "+N" overflow bubble. */
export function AvatarStack({ members, max = 3, size = 'xs' }: AvatarStackProps) {
  if (members.length === 0) return null
  const shown = members.slice(0, max)
  const extra = members.length - shown.length
  const names = members.map((m) => m.name).join(', ')
  return (
    <span className="flex -space-x-1.5" title={names} aria-label={`Assigned to ${names}`}>
      {shown.map((m) => (
        <Avatar key={m.id} member={m} size={size} className="ring-2 ring-canvas" />
      ))}
      {extra > 0 && (
        <span
          className={`inline-flex items-center justify-center rounded-full bg-edge font-semibold text-ink-700 ring-2 ring-canvas ${SIZES[size]}`}
        >
          +{extra}
        </span>
      )}
    </span>
  )
}
