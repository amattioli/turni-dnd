const OPZIONI = { prontoSposta: false, pgSommaMod: false };
const uid = () => Math.random().toString(36).slice(2, 9);
const COLORI = ['#e2a93b', '#d9534f', '#4fa3d9', '#5fbf7f', '#b07fd9', '#e07fa3', '#4fd9c7', '#c9c9c9'];

document.addEventListener('alpine:init', () => {
  Alpine.data('app', () => ({
    tab: 'tracker',
    colori: COLORI,
    s: Object.assign({ rubrica: [], incontro: null, opzioni: {} }, Store.load()),
    rf: null,
    bozza: {},
    bozzaSp: {},
    aperto: null,
    msg: '',
    nuovo: { nome: '', qta: 1, mod: 0, tipo: 'mostro', gruppo: true, totale: '' },

    init() {
      this.s.opzioni = Object.assign({ ...OPZIONI }, this.s.opzioni);
      this.$watch('s', v => Store.save(v));
      this.nuovoPg();
    },

    // ---------- utilità ----------
    fmt: n => (n >= 0 ? '+' : '−') + Math.abs(n),
    get ordine() { return this.s.incontro ? this.s.incontro.combattenti.filter(c => c.ini) : []; },
    get attesa() { return this.s.incontro ? this.s.incontro.combattenti.filter(c => !c.ini) : []; },
    get corrente() {
      const i = this.s.incontro;
      return i ? i.combattenti.find(c => c.id === i.corrente) : null;
    },
    sottotitolo(c) {
      const chi = c.tipo === 'pg' ? c.giocatore : (c.tipo === 'png' ? 'PNG' : 'Mostro');
      return [chi, 'mod ' + this.fmt(c.mod)].filter(Boolean).join(', ');
    },

    // ---------- rubrica ----------
    nuovoPg() {
      this.rf = { id: null, nome: '', giocatore: '', mod: 0, colore: COLORI[this.s.rubrica.length % COLORI.length], note: '' };
    },
    modifica(p) { this.rf = { ...p }; },
    salvaPg() {
      if (!this.rf.nome.trim()) return;
      const d = { ...this.rf, nome: this.rf.nome.trim(), mod: Number(this.rf.mod) || 0 };
      if (d.id) {
        const i = this.s.rubrica.findIndex(p => p.id === d.id);
        this.s.rubrica[i] = d;
      } else {
        d.id = uid(); d.presente = true;
        this.s.rubrica.push(d);
      }
      this.nuovoPg();
    },
    eliminaPg(p) {
      if (confirm('Eliminare ' + p.nome + ' dalla Rubrica?')) this.s.rubrica = this.s.rubrica.filter(x => x.id !== p.id);
    },

    // ---------- combattimento ----------
    nuovoCombattimento() {
      this.s.incontro = {
        round: 0, corrente: null, avviato: false,
        combattenti: this.s.rubrica.filter(p => p.presente).map(p => ({
          id: uid(), tipo: 'pg', nome: p.nome, giocatore: p.giocatore, colore: p.colore, note: p.note,
          mod: p.mod, ini: null, stato: 'attesa', pronto: false, gruppo: null,
          condizioni: [], pf_subiti: null   // riservati alle versioni future
        }))
      };
      this.bozza = {};
    },
    termina() {
      if (confirm('Terminare il combattimento? L’ordine di iniziativa andrà perso.')) { this.s.incontro = null; this.aperto = null; }
    },
    avvia() {
      const i = this.s.incontro;
      i.avviato = true; i.round = 1;
      const f = Rules.step(i.combattenti, null, 1);
      i.corrente = f ? f.id : null;
    },
    prossimo() {
      const i = this.s.incontro;
      const f = Rules.step(i.combattenti, i.corrente, 1);
      if (!f) return;
      if (f.wrapped) i.round++;
      i.corrente = f.id;
    },
    precedente() {
      const i = this.s.incontro;
      const f = Rules.step(i.combattenti, i.corrente, -1);
      if (!f || (f.wrapped && i.round <= 1)) return;
      if (f.wrapped) i.round--;
      i.corrente = f.id;
    },
    // Azione preparata svolta. Con l'opzione attiva il soggetto passa subito prima di chi sta agendo
    // (come da regola: agisce prima di chi ha fatto scattare l'azione); altrimenti mantiene il suo posto.
    svolgiAzione(c) {
      c.pronto = false;
      this.aperto = null;
      if (!this.s.opzioni.prontoSposta) return;
      const i = this.s.incontro, L = i.combattenti;
      if (!i.avviato || c.id === i.corrente) return;
      const k = L.findIndex(x => x.id === c.id);
      const [m] = L.splice(k, 1);
      const j = L.findIndex(x => x.id === i.corrente);
      L.splice(j < 0 ? k : j, 0, m);
    },
    ritarda() {
      const i = this.s.incontro, L = i.combattenti;
      const a = L.findIndex(x => x.id === i.corrente);
      if (a < 0) return;
      let b = a + 1;
      while (b < L.length && !(L[b].ini && L[b].stato === 'attivo')) b++;
      if (b >= L.length) { this.prossimo(); return; }   // ultimo del round: per spostarsi serve il trascinamento
      const [c] = L.splice(a, 1);
      L.splice(b, 0, c);
      i.corrente = L[b - 1].id;
      this.aperto = null;
    },
    rimuovi(c) {
      const i = this.s.incontro;
      if (i.corrente === c.id) {
        const f = Rules.step(i.combattenti, c.id, 1);
        i.corrente = f && f.id !== c.id ? f.id : null;
      }
      i.combattenti = i.combattenti.filter(x => x.id !== c.id);
    },

    // Un PG assente (o che si sveglia dopo alcuni round) entra con il suo totale
    entra(c) {
      const v = parseInt(this.bozza[c.id], 10);
      if (isNaN(v)) return;
      // Solo per i PG e solo per l'iniziativa principale (non per lo spareggio): il valore digitato può essere il tiro
      const somma = c.tipo === 'pg' && this.s.opzioni.pgSommaMod;
      this.inserisci(c, somma ? v + c.mod : v, somma ? v : v - c.mod);
      delete this.bozza[c.id];
    },
    inserisci(c, totale, tiro) {
      const i = this.s.incontro, L = i.combattenti;
      const k = L.findIndex(x => x.id === c.id);
      if (k >= 0) L.splice(k, 1);
      c.ini = { tiro, totale, spareggio: null }; c.stato = 'attivo';
      Rules.insertSorted(L, c);
      this.pareggio(c);
      if (i.avviato && !i.corrente) i.corrente = c.id;
    },

    // Spareggio: lo inserisce sempre una persona (giocatore per i PG, master per mostri e PNG); l'app non tira.
    pareggio(c) {
      const L = this.s.incontro.combattenti;
      const cl = [c, ...Rules.pari(L, c)];
      if (cl.length < 2) return;
      const ids = cl.map(x => x.id);
      const gruppo = L.filter(x => ids.includes(x.id));
      gruppo.forEach(x => L.splice(L.findIndex(y => y.id === x.id), 1));
      gruppo.forEach(x => Rules.insertSorted(L, x));
    },
    irrisolto(c) { return Rules.irrisolto(this.s.incontro.combattenti, c); },
    confermaSpareggio(c) {
      const v = parseInt(this.bozzaSp[c.id], 10);
      if (isNaN(v)) return;
      c.ini.spareggio = v;
      delete this.bozzaSp[c.id];
      this.pareggio(c);
    },
    pariCon(c) {
      return Rules.pari(this.s.incontro.combattenti, c).map(x => x.nome).join(', ');
    },

    // Mostri e PNG, anche a round avviato. L'iniziativa la decide il master: l'app non tira.
    // Con il totale compilato entrano subito in ordine; senza, restano in attesa di conferma.
    aggiungi() {
      const n = this.nuovo, nome = n.nome.trim();
      if (!nome) return;
      const qta = Math.min(20, Math.max(1, parseInt(n.qta, 10) || 1));
      const mod = Number(n.mod) || 0;
      const tot = parseInt(n.totale, 10), noto = !isNaN(tot);
      const gid = qta > 1 && n.gruppo ? uid() : null;
      for (let k = 1; k <= qta; k++) {
        const c = {
          id: uid(), tipo: n.tipo, nome: qta > 1 ? nome + ' ' + k : nome, giocatore: '', gruppo: gid,
          colore: n.tipo === 'png' ? '#7fb5a0' : '#8a90a0', note: '', mod, ini: null, stato: 'attesa', pronto: false,
          condizioni: [], pf_subiti: null
        };
        this.s.incontro.combattenti.push(c);
        if (noto) this.inserisci(this.s.incontro.combattenti.at(-1), tot, tot - mod);
      }
      n.nome = ''; n.qta = 1; n.totale = '';
    },

    // Riordino manuale con trascinamento (Sortable sposta il DOM: lo ripristino e aggiorno i dati)
    initSort(el) {
      Sortable.create(el, {
        handle: '.grip', draggable: 'li', animation: 150, delay: 120, delayOnTouchOnly: true,
        onEnd: e => {
          const p = e.from;
          const lis = [...p.children].filter(x => x.tagName === 'LI');
          p.removeChild(e.item);
          const rest = [...p.children].filter(x => x.tagName === 'LI');
          p.insertBefore(e.item, rest[e.oldIndex] || null);
          if (e.oldIndex === e.newIndex) return;
          const L = this.s.incontro.combattenti;
          const [c] = L.splice(e.oldIndex, 1);
          L.splice(e.newIndex, 0, c);
        }
      });
    },

    // ---------- dati ----------
    importa(ev) {
      const f = ev.target.files[0];
      if (!f) return;
      Store.import(f).then(d => { this.s = { ...d, opzioni: Object.assign({ ...OPZIONI }, d.opzioni) }; this.msg = ''; this.nuovoPg(); })
        .catch(e => { this.msg = e.message; });
      ev.target.value = '';
    },
    azzera() {
      if (confirm('Cancellare Rubrica e combattimento?')) { this.s = { rubrica: [], incontro: null, opzioni: { ...OPZIONI } }; this.nuovoPg(); }
    }
  }));
});
