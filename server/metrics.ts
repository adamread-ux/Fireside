let served = 0;

export function noteRequest() {
  served += 1;
}

export function requestCount(): number {
  return served;
}
