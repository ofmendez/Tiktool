let activeHoverCard = null

export function registerActiveHoverCard(deactivate, owner) {
  if (owner !== undefined && activeHoverCard?.owner === owner) {
    activeHoverCard.deactivate = deactivate
    const token = activeHoverCard.token

    return () => {
      if (activeHoverCard?.token === token) activeHoverCard = null
    }
  }

  activeHoverCard?.deactivate()

  const token = Symbol('hover-card')
  activeHoverCard = { token, owner, deactivate }

  return () => {
    if (activeHoverCard?.token === token) activeHoverCard = null
  }
}

export function pauseActiveHoverCard(exceptOwner) {
  if (exceptOwner !== undefined && activeHoverCard?.owner === exceptOwner) return

  const current = activeHoverCard
  activeHoverCard = null
  current?.deactivate()
}

export function pauseActiveHoverCardForOwner(owner) {
  if (activeHoverCard?.owner !== owner) return

  const current = activeHoverCard
  activeHoverCard = null
  current.deactivate()
}
