// Dadi con generatore crittografico (nessun bias da modulo)
const Dice = {
  d(n) {
    const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n;
    do { crypto.getRandomValues(a); } while (a[0] >= lim);
    return (a[0] % n) + 1;
  },
  d20() { return this.d(20); }
};
