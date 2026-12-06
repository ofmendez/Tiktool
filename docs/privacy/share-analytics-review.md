# Share analytics privacy review

## Decision record

- **Reference:** Telemetry definition approval v1.0, confirmed by the project owner.
- **Scope:** First-party, internal share-playback analytics. No third-party tracking,
  advertising profile, names, email addresses, or sensitive data.
- **Approved signals:** Anonymous browser/session UUID, visited resource in the
  context of the service, basic interaction event, timestamp, coarse device/browser
  type, and approximate country derived from anonymized IP.
- **Consent:** Prior opt-in is not required for this technical telemetry. Viewers
  must receive the approved notice and have an available opt-out. Opting out must
  not affect playback.
- **Identifier retention:** A keyed, pseudonymous correlation hash may be retained
  for at most 30 days. After expiry, delete the hash; ordinary event counts may
  remain.

## Implementation limits

The share report needs only cross-video playback correlation. It therefore sends
only a random first-party UUID with an explicit playback-start event when the
server-side feature flag is enabled and the viewer has not opted out. The server
stores only a versioned HMAC of that UUID and its expiry.

The implementation does not collect or persist the full URL/share token, raw
User-Agent, IP address, approximate country, or other browser signals. The share
record ID and event timestamp already provide the minimum event context. No
correlation identifier is created for link opens, page loads, or media segment
requests.

## Approved public notice

> Utilizamos tecnologías propias para recopilar datos técnicos y anónimos de
> navegación con el fin de garantizar el funcionamiento, seguridad y mejora
> continua de este sitio. Consulta los detalles en nuestra Política de Privacidad.

The player provides an opt-out control alongside this notice. Its preference is
stored locally in the viewer's browser; opting out removes the local UUID and
omits it from future playback-start requests.
