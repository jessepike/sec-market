// Used only by a gate rehearsal (never the release gate). The rehearsal replays the
// newest good collection, so its checks must read the clock as of that collection,
// as that collection's own release gate did. With the real clock, certify:sec stamped
// "now" next to discovery proofs from an older collection, and once that collection
// was a day old the certified tier refused it ("current discovery coverage is missing
// or stale"). After a failed collection day no fix could pass its rehearsal (Dec 4).
const at = Date.parse(process.env.SMP_REHEARSAL_NOW ?? '')
if (Number.isFinite(at)) {
  const Real = Date
  const offset = at - Real.now()
  const now = () => Real.now() + offset
  globalThis.Date = new Proxy(Real, {
    construct: (target, args, newTarget) => Reflect.construct(target, args.length ? args : [now()], newTarget === globalThis.Date ? target : newTarget),
    apply: () => new Real(now()).toString(),
    get: (target, key, receiver) => key === 'now' ? now : Reflect.get(target, key, receiver),
  })
}
