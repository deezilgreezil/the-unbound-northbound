type Fn = (p: any) => void;
/** tiny typed-by-convention event bus shared by the systems */
export class Bus {
  private m = new Map<string, Set<Fn>>();
  on(e: string, f: Fn) {
    let s = this.m.get(e);
    if (!s) this.m.set(e, (s = new Set()));
    s.add(f);
    return () => s!.delete(f);
  }
  emit(e: string, p: any = {}) {
    this.m.get(e)?.forEach((f) => f(p));
  }
  clear() {
    this.m.clear();
  }
}
export const bus = new Bus();
