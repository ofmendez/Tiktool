export function getVideoListRequest(requestRef, type, fetchList) {
  if (!requestRef.current || requestRef.current.type !== type) {
    requestRef.current = { type, promise: fetchList() }
  }

  return requestRef.current.promise
}
