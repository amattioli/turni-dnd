const Store = {
  KEY: 'dnd-turni-v1',
  load() { try { return JSON.parse(localStorage.getItem(this.KEY)); } catch (e) { return null; } },
  save(s) { try { localStorage.setItem(this.KEY, JSON.stringify(s)); } catch (e) {} },
  export(s) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' }));
    a.download = 'dnd-turni-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click(); URL.revokeObjectURL(a.href);
  },
  import(file) {
    return file.text().then(t => {
      let d; try { d = JSON.parse(t); } catch (e) { throw new Error('File non valido: non è un JSON.'); }
      if (!d || !Array.isArray(d.rubrica)) throw new Error('File non valido: manca la Rubrica.');
      return { rubrica: d.rubrica, incontro: d.incontro || null, opzioni: d.opzioni || {} };
    });
  }
};
