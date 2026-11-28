// Ordinamento: totale più alto; a parità di totale, tiro di spareggio più alto.
// Finché lo spareggio manca, il nuovo arrivato resta dopo; si può correggere trascinando.
const Rules = {
  // Totale, poi tiro di spareggio (obbligatorio a parità di totale, a prescindere dal modificatore).
  cmp: (a, b) => (b.ini.totale - a.ini.totale) ||
    ((a.ini.spareggio != null && b.ini.spareggio != null) ? b.ini.spareggio - a.ini.spareggio : 0),

  // Chi è alla pari con c (stesso totale). I membri dello stesso gruppo di mostri non si sfidano.
  pari(list, c) {
    return list.filter(x => x.id !== c.id && x.ini && x.ini.totale === c.ini.totale &&
      !(c.gruppo && x.gruppo === c.gruppo));
  },
  // Pareggio ancora da risolvere: manca il tiro di spareggio, oppure è uguale a quello di un altro.
  irrisolto(list, c) {
    const p = this.pari(list, c), s = c.ini.spareggio;
    return p.length > 0 && (s == null || p.some(x => x.ini.spareggio === s));
  },

  // Inserisce tra chi ha già iniziativa; chi è "in attesa" (ini null) resta in coda.
  insertSorted(list, c) {
    let i = list.findIndex(x => x.ini && this.cmp(c, x) < 0);
    if (i < 0) { i = list.findIndex(x => !x.ini); if (i < 0) i = list.length; }
    list.splice(i, 0, c);
  },

  // Prossimo (dir=1) o precedente (dir=-1) combattente attivo. wrapped = ha superato l'inizio/fine del round.
  step(list, id, dir) {
    const n = list.length;
    let i = list.findIndex(x => x.id === id), wrapped = false;
    if (i < 0) i = dir > 0 ? -1 : n;
    for (let k = 0; k <= n; k++) {
      i += dir;
      if (i >= n) { i = 0; wrapped = true; }
      if (i < 0) { i = n - 1; wrapped = true; }
      const x = list[i];
      if (x && x.ini && x.stato === 'attivo') return { id: x.id, wrapped };
    }
    return null;
  }
};
