/* ==========================================================================
   TANAMEN RATING — livello dati

   Due implementazioni con la stessa interfaccia:
   - DemoStore     → dati di esempio salvati nel browser (nessun server). Si usa se
                     js/config.js NON contiene le chiavi Supabase.
   - SupabaseStore → database vero, condiviso, con autenticazione e regole di
                     sicurezza (vedi supabase/schema.sql). Si usa se config.js è compilato.

   Forme dei dati usati dall'interfaccia:
   player: { id, name, active, isAdmin, claimed }
   match:  { id, date, place, teamA, teamB, scoreA, scoreB, notes, status, closedAt,
             participants:[{playerId, team:'A'|'B', goals, assists, voteAvg, voteCount}],
             ballots:[playerId che hanno già votato] }
   status: 'bozza' (votazioni non aperte) | 'aperta' | 'chiusa'
   ========================================================================== */
(function () {
  'use strict';

  const CONF = window.TANAMEN_CONFIG || {};
  const MODE = CONF.SUPABASE_URL && CONF.SUPABASE_ANON_KEY ? 'supabase' : 'demo';
  const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID()
    : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));
  const clone = o => JSON.parse(JSON.stringify(o));
  const round3 = x => Math.round(x * 1000) / 1000;

  /* ======================================================================
     DEMO
     ====================================================================== */
  const KEY = 'tanamen_demo_v1';
  const mem = {};
  const storage = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] ?? null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { delete mem[k]; } },
  };

  const PLAYER_NAMES = ['Condor', 'Jon', 'Supino', 'Mike', 'Gatto', 'Tapiro', 'Elia', 'Kevin'];
  // Caratteristiche inventate solo per generare dati di esempio realistici
  const PROFILE = {
    Condor: { skill: 6.9, g: 1.2, a: 0.5 },
    Jon:    { skill: 6.5, g: 0.8, a: 0.5 },
    Supino: { skill: 6.2, g: 0.3, a: 0.3 },
    Mike:   { skill: 7.2, g: 0.9, a: 0.9 },
    Gatto:  { skill: 6.8, g: 0.1, a: 0.2 },   // difensore: pochi gol ma voti alti
    Tapiro: { skill: 5.9, g: 0.5, a: 0.3 },
    Elia:   { skill: 6.7, g: 0.6, a: 1.0 },
    Kevin:  { skill: 6.3, g: 0.4, a: 0.3 },
  };

  function rng(seed) {   // mulberry32: dati demo sempre uguali
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function seedDemo() {
    const R = rng(26113001);
    const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const poisson = l => { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= R(); } while (p > L); return k - 1; };
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    const jerseySeed = { Condor: 23, Mike: 7, Supino: 7 };
    const players = PLAYER_NAMES.map((n, i) => ({ id: 'p' + (i + 1), name: n, active: true, isAdmin: n === 'Condor', isViceAdmin: false, claimed: false, jerseyNumber: jerseySeed[n] ?? null }));
    const nameOf = id => players.find(p => p.id === id).name;
    const closedDates = ['2026-05-11', '2026-05-18', '2026-05-25', '2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23'];
    const all = closedDates.map(d => [d, 'chiusa']).concat([['2026-11-30', 'aperta']]);
    const matches = [], votes = [], ballots = [];

    all.forEach(([date, status], mi) => {
      const sizes = [8, 8, 8, 7, 6];
      const n = status === 'aperta' ? 8 : sizes[Math.floor(R() * sizes.length)];
      const ids = shuffle(players.map(p => p.id)).slice(0, n);
      const half = Math.ceil(n / 2);
      const parts = ids.map((id, i) => {
        const pr = PROFILE[nameOf(id)];
        return { playerId: id, team: i < half ? 'A' : 'B', goals: Math.min(4, poisson(pr.g * 1.1)), assists: Math.min(3, poisson(pr.a)), voteAvg: null, voteCount: 0 };
      });
      const scoreA = parts.filter(p => p.team === 'A').reduce((s, p) => s + p.goals, 0);
      const scoreB = parts.filter(p => p.team === 'B').reduce((s, p) => s + p.goals, 0);
      const match = {
        id: 'm' + (mi + 1), date, place: 'Campo da calcetto', teamA: 'Bianchi', teamB: 'Neri',
        scoreA, scoreB, notes: '', status, closedAt: status === 'chiusa' ? date + 'T23:30:00Z' : null,
        participants: parts, ballots: [],
      };

      const voters = status === 'aperta' ? ['p2', 'p4', 'p7'] : ids;
      voters.forEach(voter => {
        parts.forEach(t => {
          if (t.playerId === voter) return;
          const pr = PROFILE[nameOf(t.playerId)];
          const res = t.team === 'A' ? Math.sign(scoreA - scoreB) : Math.sign(scoreB - scoreA);
          const raw = pr.skill + 0.45 * t.goals + 0.3 * t.assists + (res > 0 ? 0.25 : res < 0 ? -0.15 : 0) + gauss() * 0.85;
          votes.push({ matchId: match.id, voterId: voter, voteeId: t.playerId, score: Math.max(3, Math.min(10, Math.round(raw))) });
        });
        match.ballots.push(voter);
        ballots.push({ matchId: match.id, voterId: voter });
      });
      matches.push(match);
    });

    matches.filter(m => m.status === 'chiusa').forEach(m => closeCompute(m, votes));
    return { version: 1, players, matches, votes, ballots, session: null };
  }

  function closeCompute(match, votes) {
    match.participants.forEach(p => {
      const vs = votes.filter(v => v.matchId === match.id && v.voteeId === p.playerId);
      p.voteCount = vs.length;
      p.voteAvg = vs.length ? round3(vs.reduce((s, v) => s + v.score, 0) / vs.length) : null;
    });
  }

  const Demo = (function () {
    let db = null;
    const save = () => storage.set(KEY, JSON.stringify(db));
    const load = () => {
      try { const raw = storage.get(KEY); if (raw) { const d = JSON.parse(raw); if (d && d.version === 1) return d; } } catch (e) { /* dati rovinati: si riparte */ }
      const d = seedDemo(); storage.set(KEY, JSON.stringify(d)); return d;
    };
    const me = () => db.session ? db.players.find(p => p.id === db.session.playerId) : null;
    const user = () => { const p = me(); return p ? { id: p.id, playerId: p.id, name: p.name, isAdmin: p.isAdmin, isViceAdmin: !!p.isViceAdmin, email: null } : null; };
    const needAdmin = () => { if (!me() || !me().isAdmin) throw new Error('Solo l\'amministratore può farlo'); };
    const matchOf = id => { const m = db.matches.find(x => x.id === id); if (!m) throw new Error('Partita non trovata'); return m; };

    return {
      mode: 'demo',
      async init() { db = load(); return user(); },
      async demoLogin(playerId) { db.session = { playerId }; save(); return user(); },
      async signOut() { db.session = null; save(); },
      async getThursdayMode() {
      const { data, error } = await this.sb.rpc('get_thursday_mode');
      if (error) throw new Error(tr(error.message));
      return !!data;
    },
    async setThursdayMode(enabled) {
      const { data, error } = await this.sb.rpc('admin_set_thursday_mode', { p_enabled: !!enabled });
      if (error) throw new Error(tr(error.message));
      return !!data;
    },
    async getTraditori() { const { data, error } = await this.sb.rpc('get_traditori'); if (error) throw new Error(tr(error.message)); return (data || []).map(r => r.player_id); },
    async setTraditore(id, add) { const { error } = await this.sb.rpc('admin_set_traditore', { p_player: id, p_add: add }); if (error) throw new Error(tr(error.message)); },
    async getTraditori() { const { data, error } = await this.sb.rpc('get_traditori'); if (error) throw new Error(tr(error.message)); return (data || []).map(r => r.player_id); },
    async setTraditore(id, add) { const { error } = await this.sb.rpc('admin_set_traditore', { p_player: id, p_add: add }); if (error) throw new Error(tr(error.message)); },
    async getTraditori() { const { data, error } = await this.sb.rpc('get_traditori'); if (error) throw new Error(tr(error.message)); return (data || []).map(r => r.player_id); },
    async setTraditore(id, add) { const { error } = await this.sb.rpc('admin_set_traditore', { p_player: id, p_add: add }); if (error) throw new Error(tr(error.message)); },
    async getThursdayStandings() {
      const { data, error } = await this.sb.rpc('get_thursday_standings');
      if (error) throw new Error(tr(error.message));
      return (data || []).map(row => row.player_id);
    },
    async setThursdayStandings(order) {
      const { data, error } = await this.sb.rpc('admin_set_thursday_standings', { p_order: order });
      if (error) throw new Error(tr(error.message));
      return data || order;
    },

    async loadAll() { return clone({ players: db.players, matches: db.matches }); },
      async listLoginPlayers() { return clone(db.players.filter(p => p.active)); },

      async saveMatch(m) {
        needAdmin();
        if (!m.date) throw new Error('Inserisci la data della partita');
        const parts = (m.participants || []).map(p => ({ playerId: p.playerId, team: p.team, goals: +p.goals || 0, assists: +p.assists || 0, cleanSheet: !!p.cleanSheet }));
        let match = m.id ? db.matches.find(x => x.id === m.id) : null;
        if (!match) {
          match = { id: uid(), status: m.status || 'bozza', closedAt: null, participants: [], ballots: [], thursdayModeAtCreation: !!m.thursdayModeAtCreation };
          db.matches.push(match);
        } else if (match.ballots.length) {
          const a = match.participants.map(p => p.playerId).sort().join(), b = parts.map(p => p.playerId).sort().join();
          if (a !== b) throw new Error('Roster bloccato: ci sono già voti registrati');
        }
        Object.assign(match, {
          date: m.date, place: m.place || '', teamA: m.teamA || 'Squadra A', teamB: m.teamB || 'Squadra B',
          scoreA: m.scoreA === '' || m.scoreA == null ? null : +m.scoreA,
          scoreB: m.scoreB === '' || m.scoreB == null ? null : +m.scoreB,
          notes: m.notes || '',
        });
        const old = new Map(match.participants.map(p => [p.playerId, p]));
        match.participants = parts.map(p => ({ ...p, voteAvg: old.get(p.playerId)?.voteAvg ?? null, voteCount: old.get(p.playerId)?.voteCount ?? 0 }));
        const keep = new Set(parts.map(p => p.playerId));
        db.votes = db.votes.filter(v => v.matchId !== match.id || (keep.has(v.voterId) && keep.has(v.voteeId)));
        save();
        return match.id;
      },

      async setStatus(id, status) {
        needAdmin();
        const m = matchOf(id);
        if (!['bozza', 'aperta', 'chiusa'].includes(status)) throw new Error('Stato non valido');
        if (status === 'chiusa') { closeCompute(m, db.votes); m.closedAt = new Date().toISOString(); }
        else { m.participants.forEach(p => { p.voteAvg = null; p.voteCount = 0; }); m.closedAt = null; }
        m.status = status; save();
      },

      async deleteMatch(id) {
        needAdmin(); matchOf(id);
        db.matches = db.matches.filter(m => m.id !== id);
        db.votes = db.votes.filter(v => v.matchId !== id);
        db.ballots = db.ballots.filter(b => b.matchId !== id);
        save();
      },

      async submitVotes(matchId, list) {
        const p = me(); if (!p) throw new Error('Devi accedere');
        const m = matchOf(matchId);
        if (m.status !== 'aperta') throw new Error('Le votazioni non sono aperte');
        if (!m.participants.some(x => x.playerId === p.id)) throw new Error('Solo chi ha giocato può votare');
        if (m.ballots.includes(p.id)) throw new Error('Hai già votato per questa partita');
        const others = m.participants.filter(x => x.playerId !== p.id).map(x => x.playerId);
        const seen = new Set();
        for (const v of list) {
          if (v.playerId === p.id) throw new Error('Non puoi votare te stesso');
          if (!others.includes(v.playerId)) throw new Error('Giocatore non valido');
          if (seen.has(v.playerId)) throw new Error('Voto duplicato');
          if (!Number.isInteger(v.score) || v.score < 1 || v.score > 10) throw new Error('I voti vanno da 1 a 10');
          seen.add(v.playerId);
        }
        if (seen.size !== others.length) throw new Error('Devi votare tutti i giocatori');
        list.forEach(v => db.votes.push({ matchId, voterId: p.id, voteeId: v.playerId, score: v.score }));
        db.ballots.push({ matchId, voterId: p.id });
        m.ballots.push(p.id);
        save();
      },

      async createPlayer(name) {
        needAdmin(); name = (name || '').trim();
        if (!name) throw new Error('Inserisci un nome');
        if (db.players.some(p => p.name.toLowerCase() === name.toLowerCase())) throw new Error('Esiste già un giocatore con questo nome');
        const p = { id: uid(), name, active: true, isAdmin: false, claimed: false };
        db.players.push(p); save(); return p.id;
      },
      async updatePlayer(id, patch) {
        needAdmin();
        const p = db.players.find(x => x.id === id); if (!p) throw new Error('Giocatore non trovato');
        if (patch.isAdmin === false && p.isAdmin && db.players.filter(x => x.isAdmin).length === 1) throw new Error('Deve esserci almeno un amministratore');
        if (patch.name != null) { const n = patch.name.trim(); if (!n) throw new Error('Nome vuoto'); p.name = n; }
        if (patch.active != null) p.active = !!patch.active;
        if (patch.isAdmin != null) p.isAdmin = !!patch.isAdmin;
        if (patch.jerseyNumber !== undefined) p.jerseyNumber = patch.jerseyNumber == null ? null : Math.max(0, Math.min(99, Number(patch.jerseyNumber) || 0));
        save();
      },
      async setViceAdmin(playerId) { needAdmin(); db.players.forEach(p => { p.isViceAdmin = p.id === playerId; }); save(); },
      async setViceAdmin(playerId) { needAdmin(); db.players.forEach(p => { p.isViceAdmin = p.id === playerId; }); save(); },
      async updateMyRoles(roles) {
        const p = db.players.find(x => x.id === (db.session && db.session.playerId));
        if (!p) throw new Error('Profilo giocatore non collegato');
        if (!Array.isArray(roles) || roles.length > 2 || roles.some(r => !['Attaccante','Difensore','Centrocampista','Portiere'].includes(r))) throw new Error('Seleziona al massimo due ruoli validi');
        p.roles = [...new Set(roles)]; save();
      },
      async getInvites() { return {}; },
      async regenInvite() { return null; },
      async unlinkPlayer() { },

      async getGazettaAuthors() { return Array.isArray(db.gazzettaAuthors) ? db.gazzettaAuthors : []; },
      async setGazettaAuthor(id, enabled) { needAdmin(); const list=db.gazzettaAuthors||[]; db.gazzettaAuthors=enabled?[...new Set([...list,id])]:list.filter(x=>x!==id); save(); },
      async getGazettaEditions() { return clone(Array.isArray(db.gazzettanamen) ? db.gazzettanamen : []); },
      async saveGazettaEdition(item) {
        needAdmin();
        const list=Array.isArray(db.gazzettanamen)?db.gazzettanamen:[];
        const saved={...item,id:item.id||uid(),date:new Date().toISOString().slice(0,10)};
        const idx=list.findIndex(x=>x.id===saved.id); if(idx>=0) list[idx]=saved; else list.unshift(saved);
        db.gazzettanamen=list; save(); return saved;
      },
      async deleteGazettaEdition(id) { needAdmin(); db.gazzettanamen=(db.gazzettanamen||[]).filter(x=>x.id!==id); save(); },
      async uploadGazettaImage(file) { needAdmin(); return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(new Error('Impossibile leggere la foto'));reader.readAsDataURL(file);}); },
      async getThursdayMode() { return !!(db.thursdayMode); },
      async setThursdayMode(enabled) { needAdmin(); db.thursdayMode = !!enabled; save(); return db.thursdayMode; },
      async getTraditori() { return Array.isArray(db.traditori) ? db.traditori : []; },
      async setTraditore(id, add) { needAdmin(); const list = db.traditori || []; db.traditori = add ? [...new Set([...list, id])] : list.filter(x => x !== id); save(); return db.traditori; },
      async getThursdayStandings() {
        const ids = Array.isArray(db.thursdayStandings) ? db.thursdayStandings : [];
        return ids.filter(id => db.players.some(p => p.id === id));
      },
      async setThursdayStandings(order) {
        needAdmin();
        const valid = [...new Set((order || []).filter(id => db.players.some(p => p.id === id)))];
        db.thursdayStandings = valid; save(); return valid;
      },
      async resetDemo() { db = seedDemo(); save(); return user(); },
      async clearMatches() { needAdmin(); db.matches = []; db.votes = []; db.ballots = []; save(); },
    };
  })();

  /* ======================================================================
     SUPABASE
     ====================================================================== */
  const tr = msg => {
    const m = String(msg || '');
    if (/invalid login/i.test(m)) return 'Email o password non corretti';
    if (/already registered|already been registered/i.test(m)) return 'Questa email è già registrata: accedi';
    if (/email not confirmed/i.test(m)) return 'Conferma prima la tua email (controlla la posta)';
    if (/password should be at least/i.test(m)) return 'La password deve avere almeno 6 caratteri';
    if (/rate limit/i.test(m)) return 'Troppi tentativi: riprova tra qualche minuto';
    if (/failed to fetch|networkerror/i.test(m)) return 'Connessione assente o server non raggiungibile';
    return m;
  };

  function loadLib() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      s.onload = resolve;
      s.onerror = () => reject(new Error('Impossibile caricare la libreria Supabase (controlla la connessione)'));
      document.head.appendChild(s);
    });
  }

  const Supa = {
    mode: 'supabase', sb: null,
    async init() {
      await loadLib();
      this.sb = window.supabase.createClient(CONF.SUPABASE_URL, CONF.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
      const { data } = await this.sb.auth.getSession();
      return data.session ? this._me(data.session) : null;
    },
    async _me(session) {
      const { data, error } = await this.sb.rpc('me');
      if (error) throw new Error(tr(error.message));
      const r = Array.isArray(data) ? data[0] : data;
      return { id: session.user.id, email: session.user.email, playerId: r?.player_id || null, name: r?.name || null, isAdmin: !!r?.is_admin, isViceAdmin: !!r?.is_vice_admin, needsClaim: !r?.player_id };
    },
    async signIn(email, password) {
      const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(tr(error.message));
      return this._me(data.session);
    },
    async signUp(email, password) {
      const { data, error } = await this.sb.auth.signUp({ email, password });
      if (error) throw new Error(tr(error.message));
      if (!data.session) return { confirmEmail: true };
      return this._me(data.session);
    },
    async signOut() { await this.sb.auth.signOut(); },
    async getAccessToken() { const {data}=await this.sb.auth.getSession(); return data.session?.access_token || null; },
    async claimPlayer(code) {
      const { error } = await this.sb.rpc('claim_player', { p_code: code });
      if (error) throw new Error(tr(error.message));
      const { data } = await this.sb.auth.getSession();
      return this._me(data.session);
    },

    async getGazettaAuthors() { const {data,error}=await this.sb.rpc('get_gazzettanamen_authors'); if(error) throw new Error(tr(error.message)); return (data||[]).map(r=>r.player_id); },
    async setGazettaAuthor(id,enabled) { const {error}=await this.sb.rpc('admin_set_gazzettanamen_author',{p_player:id,p_enabled:!!enabled}); if(error) throw new Error(tr(error.message)); },
    async getGazettaEditions() {
      const {data,error}=await this.sb.from('gazzettanamen_editions').select('id,title,kicker,body,player_id,image_url,published_at').order('published_at',{ascending:false});
      if(error) throw new Error(tr(error.message));
      return (data||[]).map(x=>({id:x.id,title:x.title,kicker:x.kicker,body:x.body,playerId:x.player_id||'',imageUrl:x.image_url||'',date:x.published_at?x.published_at.slice(0,10):''}));
    },
    async saveGazettaEdition(item) {
      const {data:userData}=await this.sb.auth.getUser(); const user=userData?.user;
      if(!user) throw new Error('Devi accedere');
      const row={title:item.title,kicker:item.kicker||'ULTIMA EDIZIONE',body:item.body,player_id:item.playerId||null,image_url:item.imageUrl||null,published_at:new Date().toISOString(),created_by:user.id};
      const q=item.id?this.sb.from('gazzettanamen_editions').update(row).eq('id',item.id).select('id').single():this.sb.from('gazzettanamen_editions').insert(row).select('id').single();
      const {data,error}=await q; if(error) throw new Error(tr(error.message)); return data.id;
    },
    async deleteGazettaEdition(id) {
      const {error}=await this.sb.from('gazzettanamen_editions').delete().eq('id',id); if(error) throw new Error(tr(error.message));
    },
    async uploadGazettaImage(file) {
      if(!file || !file.type.startsWith('image/')) throw new Error('Seleziona un file immagine');
      if(file.size>8*1024*1024) throw new Error('La foto deve essere inferiore a 8 MB');
      const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif' })[file.type];
      if(!ext) throw new Error('Formato non supportato: usa JPG, PNG, WEBP o GIF');
      const path=crypto.randomUUID()+'.'+ext;
      const {error}=await this.sb.storage.from('gazzettanamen').upload(path,file,{contentType:file.type,upsert:false});
      if(error) throw new Error(tr(error.message));
      return this.sb.storage.from('gazzettanamen').getPublicUrl(path).data.publicUrl;
    },
    async getThursdayMode() {
      const { data, error } = await this.sb.rpc('get_thursday_mode');
      if (error) throw new Error(tr(error.message));
      return !!data;
    },
    async setThursdayMode(enabled) {
      const { data, error } = await this.sb.rpc('admin_set_thursday_mode', { p_enabled: !!enabled });
      if (error) throw new Error(tr(error.message));
      return !!data;
    },
    async getTraditori() { const { data, error } = await this.sb.rpc('get_traditori'); if (error) throw new Error(tr(error.message)); return (data || []).map(r => r.player_id); },
    async setTraditore(id, add) { const { error } = await this.sb.rpc('admin_set_traditore', { p_player: id, p_add: add }); if (error) throw new Error(tr(error.message)); },
    async getThursdayStandings() {
      const { data, error } = await this.sb.rpc('get_thursday_standings');
      if (error) throw new Error(tr(error.message));
      return (data || []).map(row => row.player_id);
    },
    async setThursdayStandings(order) {
      const { data, error } = await this.sb.rpc('admin_set_thursday_standings', { p_order: order });
      if (error) throw new Error(tr(error.message));
      return data || order;
    },

    async loadAll() {
      const q = (t, cols = '*') => this.sb.from(t).select(cols);
      const [p, m, mp, b] = await Promise.all([q('players', 'id,name,active,is_admin,is_vice_admin,claimed,avatar_url,jersey_number,roles'), q('matches', '*').order('match_date'), q('match_players'), q('vote_ballots')]);
      for (const r of [p, m, mp, b]) if (r.error) throw new Error(tr(r.error.message));
      const players = p.data.map(x => ({ id: x.id, name: x.name, active: x.active, isAdmin: x.is_admin, isViceAdmin: !!x.is_vice_admin, claimed: !!x.claimed, avatar_url: x.avatar_url || null, jerseyNumber: x.jersey_number ?? null, roles: Array.isArray(x.roles) ? x.roles : [] }));
      const matches = m.data.map(x => ({
        id: x.id, date: x.match_date, place: x.place || '', teamA: x.team_a, teamB: x.team_b,
        scoreA: x.score_a, scoreB: x.score_b, notes: x.notes || '', status: x.status, closedAt: x.closed_at, thursdayModeAtCreation: !!x.thursday_mode_at_creation,
        participants: [], ballots: [],
      }));
      const byId = Object.fromEntries(matches.map(x => [x.id, x]));
      mp.data.forEach(x => byId[x.match_id]?.participants.push({
        playerId: x.player_id, team: x.team, goals: x.goals, assists: x.assists, cleanSheet: !!x.clean_sheet,
        voteAvg: x.vote_avg == null ? null : Number(x.vote_avg), voteCount: x.vote_count || 0,
      }));
      b.data.forEach(x => byId[x.match_id]?.ballots.push(x.voter_id));
      return { players, matches };
    },

    async _rpc(fn, args) {
      const { data, error } = await this.sb.rpc(fn, args);
      if (error) throw new Error(tr(error.message));
      return data;
    },
    saveMatch(m) {
      return this._rpc('admin_save_match', {
        p: {
          id: m.id || null, match_date: m.date, place: m.place || '', team_a: m.teamA, team_b: m.teamB,
          score_a: m.scoreA === '' ? null : m.scoreA, score_b: m.scoreB === '' ? null : m.scoreB,
          notes: m.notes || '', status: m.status || 'bozza',
          participants: (m.participants || []).map(p => ({ player_id: p.playerId, team: p.team, goals: +p.goals || 0, assists: +p.assists || 0, clean_sheet: !!p.cleanSheet })),
        },
      });
    },
    setStatus(id, status) { return this._rpc('admin_set_status', { p_match: id, p_status: status }); },
    deleteMatch(id) { return this._rpc('admin_delete_match', { p_match: id }); },
    submitVotes(matchId, list) {
      return this._rpc('submit_votes', { p_match: matchId, p_votes: list.map(v => ({ player_id: v.playerId, score: v.score })) });
    },
    createPlayer(name) { return this._rpc('admin_create_player', { p_name: name }); },
    updatePlayer(id, patch) {
      return this._rpc('admin_update_player', { p_id: id, p_name: patch.name ?? null, p_active: patch.active ?? null, p_is_admin: patch.isAdmin ?? null, p_jersey_number: patch.jerseyNumber === undefined ? null : (patch.jerseyNumber === null ? -1 : patch.jerseyNumber) });
    },
    updateMyRoles(roles) { return this._rpc('set_my_roles', { p_roles: roles }); },
    setViceAdmin(playerId) { return this._rpc('admin_set_vice_admin', { p_player: playerId }); },
    setViceAdmin(playerId) { return this._rpc('admin_set_vice_admin', { p_player: playerId }); },
    async getInvites() {
      const rows = await this._rpc('admin_list_invites', {});
      return Object.fromEntries((rows || []).map(r => [r.player_id, r.code]));
    },
    regenInvite(playerId) { return this._rpc('admin_regen_invite', { p_player: playerId }); },
    unlinkPlayer(playerId) { return this._rpc('admin_unlink_player', { p_player: playerId }); },
  };

  window.TanamenStore = MODE === 'supabase' ? Supa : Demo;
})();
